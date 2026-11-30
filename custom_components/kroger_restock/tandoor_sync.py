"""Import Tandoor's shopping list, check the pantry (Grocy), order what's missing.

One-way from Tandoor: unchecked entries are combined per food, checked
against Grocy stock (read-only), and the shortfall goes onto the grocery
list, matched to a Kroger product and pushed through the normal flow. Entries
are checked off in Tandoor when their item is received or when the user taps
"Have it". Tandoor or Grocy being down never blocks the Kroger side.
"""

from __future__ import annotations

from datetime import datetime, timedelta
import logging
from typing import TYPE_CHECKING, Any

from homeassistant.core import CALLBACK_TYPE, Event, HomeAssistant, callback
from homeassistant.exceptions import HomeAssistantError, ServiceValidationError
from homeassistant.helpers.aiohttp_client import async_get_clientsession
from homeassistant.helpers.event import async_track_time_interval
from homeassistant.util import dt as dt_util

from .barcode import BarcodeKind, normalize_barcode
from .connections import ConnectionProblem, GrocyClient, TandoorClient
from .const import (
    CART_STATUSES,
    CONF_GROCY_KEY,
    CONF_GROCY_URL,
    CONF_PANTRY_CHECK,
    CONF_TANDOOR_CHECK_OFF,
    CONF_TANDOOR_POLL,
    CONF_TANDOOR_TOKEN,
    CONF_TANDOOR_URL,
    DECISION_HAVE_IT,
    DECISION_ORDER,
    DECISION_SKIP,
    DEFAULT_TANDOOR_POLL,
    DOMAIN,
    EVENT_RECEIVED,
    EVENT_TANDOOR_IMPORTED,
    PANTRY_ASK,
    PANTRY_AUTO,
    PANTRY_OFF,
    ItemSource,
    ItemStatus,
)
from .coordinator import candidate, entry_option, plausible_matches
from .pantry import (
    CHECK,
    IN_PANTRY,
    ORDER,
    Conversion,
    Decision,
    Need,
    PantryState,
    decide,
    need_text,
    normalise_name,
    packages_for_kroger_size,
    usable_stock,
)
from .ranking import History, may_auto_use, rank, recommendation
from .store import ListItem

if TYPE_CHECKING:
    from .coordinator import KrogerRestockCoordinator

_LOGGER = logging.getLogger(__name__)

MAX_CANDIDATES = 5


def _now_iso() -> str:
    return dt_util.utcnow().isoformat()


def _clock(iso: str | None) -> str:
    """'Pantry checked 14:05' time, in Home Assistant's time zone."""
    when = dt_util.parse_datetime(str(iso)) if iso else None
    return f"{dt_util.as_local(when):%H:%M}" if when else ""


def recipe_label(entry: dict[str, Any]) -> str | None:
    """Return the recipe an entry came from (None for entries added by hand)."""
    data = entry.get("list_recipe_data") or {}
    recipe = (
        (data.get("recipe_data") or {}).get("name") if isinstance(data, dict) else None
    )
    return recipe or (data.get("name") if isinstance(data, dict) else None) or None


def tandoor_note(entries: list[dict[str, Any]]) -> str:
    """'2 cups · Banana bread; 1 cup · Muffins'."""
    from .pantry import fmt_amount  # noqa: PLC0415

    parts = []
    for e in entries:
        text = fmt_amount(float(e.get("amount") or 0), e.get("unit") or "")
        if e.get("recipe"):
            text += f" · {e['recipe']}"
        parts.append(text)
    return "; ".join(parts)


class TandoorSync:
    """Owns the Tandoor import, the pantry check and the check-offs."""

    def __init__(
        self, hass: HomeAssistant, coordinator: KrogerRestockCoordinator
    ) -> None:
        """Initialize."""
        self.hass = hass
        self.coordinator = coordinator
        self._unsubs: list[CALLBACK_TYPE] = []
        self._grocy_products: list[dict[str, Any]] | None = None

    # ------------------------------------------------------------------
    # Settings and state

    def _opt(self, key: str, default: Any = None) -> Any:
        return entry_option(self.coordinator.config_entry, key, default)

    @property
    def state(self) -> dict[str, Any]:
        """Persistent Tandoor state (in RestockData)."""
        return self.coordinator.data.tandoor

    @property
    def tandoor_enabled(self) -> bool:
        """Tandoor URL and token are set."""
        return bool(self._opt(CONF_TANDOOR_URL) and self._opt(CONF_TANDOOR_TOKEN))

    @property
    def grocy_enabled(self) -> bool:
        """Grocy URL and key are set and the pantry check isn't off."""
        return bool(
            self._opt(CONF_GROCY_URL)
            and self._opt(CONF_GROCY_KEY)
            and self.pantry_mode != PANTRY_OFF
        )

    @property
    def pantry_mode(self) -> str:
        """Off / ask (default) / auto."""
        return str(self._opt(CONF_PANTRY_CHECK, PANTRY_ASK))

    def _tandoor(self) -> TandoorClient:
        return TandoorClient(
            async_get_clientsession(self.hass),
            str(self._opt(CONF_TANDOOR_URL)),
            str(self._opt(CONF_TANDOOR_TOKEN)),
        )

    def _grocy(self) -> GrocyClient:
        return GrocyClient(
            async_get_clientsession(self.hass),
            str(self._opt(CONF_GROCY_URL)),
            str(self._opt(CONF_GROCY_KEY)),
        )

    # ------------------------------------------------------------------
    # Lifecycle

    @callback
    def async_start(self) -> None:
        """Poll Tandoor (if set up) and listen for received items."""
        self._unsubs.append(
            self.hass.bus.async_listen(
                EVENT_RECEIVED, self._on_received, event_filter=self._own_event
            )
        )
        if not self.tandoor_enabled:
            return
        minutes = int(self._opt(CONF_TANDOOR_POLL, DEFAULT_TANDOOR_POLL))
        self._unsubs.append(
            async_track_time_interval(
                self.hass,
                self._scheduled,
                timedelta(minutes=max(1, minutes)),
                name="kroger_restock tandoor",
            )
        )
        self.coordinator.config_entry.async_create_background_task(
            self.hass, self._safe_import(), "kroger_restock tandoor first import"
        )

    @callback
    def async_stop(self) -> None:
        """Stop polling."""
        for unsub in self._unsubs:
            unsub()
        self._unsubs.clear()

    @callback
    def _own_event(self, event_data: dict[str, Any]) -> bool:
        return (
            event_data.get("config_entry_id") == self.coordinator.config_entry.entry_id
        )

    async def _scheduled(self, _now: datetime) -> None:
        await self._safe_import()

    async def _safe_import(self) -> None:
        try:
            await self.async_import()
        except Exception:  # never let a background import crash the loop
            _LOGGER.exception("Tandoor import failed")

    # ------------------------------------------------------------------
    # Import

    async def async_import(self) -> dict[str, int]:
        """Import new Tandoor entries; returns the counts (also as an event)."""
        if not self.tandoor_enabled:
            raise ServiceValidationError(
                translation_domain=DOMAIN, translation_key="tandoor_not_set_up"
            )
        coordinator = self.coordinator
        state = self.state
        client = self._tandoor()
        await self._retry_checkoffs(client)
        try:
            raw = await client.async_entries()
        except ConnectionProblem as err:
            state["last_error"] = err.kind
            state["last_error_at"] = _now_iso()
            coordinator.mark_changed()
            _LOGGER.warning("Couldn't read the Tandoor shopping list (%s)", err.kind)
            return {"imported": 0, "in_pantry": 0, "ordered": 0, "waiting": 0}
        state.pop("last_error", None)
        known: dict[str, Any] = state.setdefault("entries", {})
        now = dt_util.utcnow()
        fresh: dict[int, list[dict[str, Any]]] = {}
        names: dict[int, str] = {}
        for entry in raw:
            entry_id = entry.get("id")
            food = entry.get("food") or {}
            if entry_id is None or entry.get("checked") or not food.get("id"):
                continue
            delay = dt_util.parse_datetime(str(entry.get("delay_until") or ""))
            if delay and delay > now:
                continue  # snoozed in Tandoor
            if str(entry_id) in known:
                continue  # already imported (or its item was removed)
            food_id = int(food["id"])
            names[food_id] = str(food.get("name") or f"Food {food_id}")
            fresh.setdefault(food_id, []).append(
                {
                    "id": int(entry_id),
                    "amount": float(entry.get("amount") or 0),
                    "unit": ((entry.get("unit") or {}).get("name") or "").strip(),
                    "recipe": recipe_label(entry),
                }
            )
        self._grocy_products = None  # re-read once per import
        changed: list[ListItem] = []
        ignored_foods = state.setdefault("ignored_foods", {})
        for food_id, entries in fresh.items():
            if await self._ignored(client, food_id, ignored_foods):
                for e in entries:
                    known[str(e["id"])] = "ignored"
                continue
            item = self._active_item_for(food_id)
            if item is None:
                item = ListItem(
                    name=names[food_id],
                    status=ItemStatus.NEEDS_REVIEW,
                    source=ItemSource.TANDOOR,
                    tandoor={
                        "food_id": food_id,
                        "food_name": names[food_id],
                        "entries": [],
                    },
                )
                coordinator.data.items.append(item)
            item.tandoor["entries"] = [*item.tandoor.get("entries", []), *entries]
            for e in entries:
                known[str(e["id"])] = item.id
            changed.append(item)
        # Items still waiting because Grocy didn't answer get another try.
        for item in coordinator.items:
            if (
                item.tandoor
                and item.status == ItemStatus.CHECK_PANTRY
                and (item.tandoor.get("pantry") or {}).get("state")
                == "grocy_unavailable"
                and item not in changed
            ):
                changed.append(item)
        counts = {"imported": 0, "in_pantry": 0, "ordered": 0, "waiting": 0}
        for item in changed:
            counts["imported"] += 1
            outcome = await self.async_evaluate(item)
            counts[outcome] += 1
            if item in coordinator.data.items:
                coordinator.remember_item(item, outcome, ItemSource.TANDOOR)
        state["last_import"] = _now_iso()
        state["last_counts"] = counts
        coordinator.mark_changed()
        self.hass.bus.async_fire(
            EVENT_TANDOOR_IMPORTED,
            {**counts, "config_entry_id": coordinator.config_entry.entry_id},
        )
        return counts

    async def _ignored(
        self, client: TandoorClient, food_id: int, cache: dict[str, Any]
    ) -> bool:
        key = str(food_id)
        if key not in cache:
            try:
                food = await client.async_food(food_id)
            except ConnectionProblem:
                return False  # unknown: import it rather than drop it
            cache[key] = bool((food or {}).get("ignore_shopping"))
        return bool(cache[key])

    def _active_item_for(self, food_id: int) -> ListItem | None:
        """Return the food's item that hasn't gone to the cart (entries join it).

        Once an item is in the cart, new entries for the food become an item of
        their own, checked against the cart record before anything is added.
        """
        for item in self.coordinator.items:
            if (
                item.active
                and item.status not in CART_STATUSES
                and item.tandoor
                and item.tandoor.get("food_id") == food_id
            ):
                return item
        return None

    # ------------------------------------------------------------------
    # Pantry check

    async def _products(self, grocy: GrocyClient) -> list[dict[str, Any]]:
        if self._grocy_products is None:
            self._grocy_products = await grocy.async_products()
        return self._grocy_products

    async def _link(self, grocy: GrocyClient, item: ListItem) -> int | None:
        """Remembered link, else an exact / normalised name match."""
        food_id = str(item.tandoor["food_id"])
        if (pid := self.state.get("food_links", {}).get(food_id)) is not None:
            return int(pid)
        target = normalise_name(item.tandoor.get("food_name") or item.name)
        exact = (item.tandoor.get("food_name") or item.name).strip().lower()
        products = await self._products(grocy)
        for product in products:
            if str(product.get("name", "")).strip().lower() == exact:
                return int(product["id"])
        matches = [
            p for p in products if normalise_name(str(p.get("name", ""))) == target
        ]
        return int(matches[0]["id"]) if len(matches) == 1 else None

    async def _pantry_state(self, grocy: GrocyClient, product_id: int) -> PantryState:
        details = await grocy.async_product(product_id)
        units = await grocy.async_quantity_units()
        product = details.get("product") or {}
        stock_qu = int(product.get("qu_id_stock") or 0)
        purchase_qu = int(product.get("qu_id_purchase") or stock_qu)
        stock_unit = (
            details.get("quantity_unit_stock") or units.get(stock_qu) or {}
        ).get("name", "")
        purchase_unit = (
            details.get("default_quantity_unit_purchase")
            or units.get(purchase_qu)
            or {}
        ).get("name")
        factor = details.get("qu_conversion_factor_purchase_to_stock")
        entries = await grocy.async_entries(product_id)
        opened_counts = not int(product.get("treat_opened_as_out_of_stock") or 0)
        have = usable_stock(entries, dt_util.now().date(), opened_counts=opened_counts)
        conversions = []
        for row in await grocy.async_conversions(product_id):
            from_u = units.get(int(row.get("from_qu_id") or 0), {}).get(
                "name"
            ) or row.get("from_qu_name")
            to_u = units.get(int(row.get("to_qu_id") or 0), {}).get("name") or row.get(
                "to_qu_name"
            )
            if from_u and to_u and row.get("factor"):
                conversions.append(
                    Conversion(str(from_u), str(to_u), float(row["factor"]))
                )
        return PantryState(
            product_name=str(product.get("name") or ""),
            stock_unit=str(stock_unit),
            have=have,
            purchase_factor=float(factor) if factor else None,
            purchase_unit=str(purchase_unit) if purchase_unit else None,
            conversions=conversions,
        )

    async def _tandoor_conversions(self, food_id: int) -> list[Conversion]:
        try:
            rows = await self._tandoor().async_conversions(food_id)
        except ConnectionProblem:
            return []
        result = []
        for row in rows:
            base = (row.get("base_unit") or {}).get("name")
            conv = (row.get("converted_unit") or {}).get("name")
            amount = float(row.get("base_amount") or 0)
            converted = float(row.get("converted_amount") or 0)
            if base and conv and amount:
                result.append(Conversion(str(base), str(conv), converted / amount))
        return result

    async def async_evaluate(self, item: ListItem, *, force_order: bool = False) -> str:
        """Pantry check + Kroger match for one Tandoor item.

        Returns "in_pantry", "ordered" or "waiting".
        """
        parts = [
            (float(e["amount"]), e.get("unit") or "") for e in item.tandoor["entries"]
        ]
        item.tandoor["note"] = tandoor_note(item.tandoor["entries"])
        food_id = int(item.tandoor["food_id"])
        tandoor_conv = (
            await self._tandoor_conversions(food_id) if self.tandoor_enabled else []
        )
        checked_at = _now_iso()
        decision: Decision
        if force_order or not self.grocy_enabled:
            decision = Decision(ORDER, packages=0, text="", recipe_need=parts)
        else:
            grocy = self._grocy()
            try:
                product_id = await self._link(grocy, item)
                state = (
                    await self._pantry_state(grocy, product_id)
                    if product_id is not None
                    else None
                )
            except ConnectionProblem as err:
                self.state["pantry_error"] = err.kind
                self._set_pantry(
                    item,
                    "grocy_unavailable",
                    f"Pantry unavailable (Grocy didn't answer) · need {need_text(parts)}",
                    checked_at,
                )
                await self._set_status(item, ItemStatus.CHECK_PANTRY)
                return "waiting"
            self.state.pop("pantry_error", None)
            self.state["last_pantry_check"] = checked_at
            item.tandoor["grocy_product_id"] = product_id
            decision = decide(Need(parts), state, tandoor_conversions=tandoor_conv)
            if state is None:
                self._set_pantry(item, "unlinked", decision.text, checked_at)
                await self._set_status(item, ItemStatus.LINK_PANTRY)
                return "waiting"
            if decision.action == IN_PANTRY:
                self._set_pantry(item, "in_pantry", decision.text, checked_at)
                await self._set_status(item, ItemStatus.IN_PANTRY)
                return "in_pantry"
            if decision.action == CHECK:
                self._set_pantry(item, "check", decision.text, checked_at)
                await self._set_status(item, ItemStatus.CHECK_PANTRY)
                return "waiting"
            self._set_pantry(item, "short", decision.text, checked_at)
        item.tandoor["order"] = {
            "packages": decision.packages,
            "shortfall": decision.shortfall,
            "stock_unit": decision.stock_unit,
            "recipe_need": decision.recipe_need,
        }
        item.quantity = max(1, decision.packages or 1)
        return await self._match(item, decision)

    def _set_pantry(
        self, item: ListItem, state: str, text: str, checked_at: str
    ) -> None:
        item.tandoor["pantry"] = {
            "state": state,
            "text": text,
            "checked_at": checked_at,
        }

    async def _set_status(self, item: ListItem, status: ItemStatus) -> None:
        async with self.coordinator._lock:
            item.status = status
            item.candidates = []
            self.coordinator.mark_changed()

    # ------------------------------------------------------------------
    # Kroger matching

    def _history(self, pantry_ids: set[str]) -> History:
        data = self.coordinator.data
        return History(
            purchases=data.purchase_tally,
            cart=data.cart_tally,
            scanned=set(data.barcode_cache.values()),
            pantry=pantry_ids,
        )

    async def _pantry_product_ids(self, item: ListItem) -> tuple[set[str], Any]:
        """Kroger product IDs from the linked Grocy product's barcodes."""
        product_id = item.tandoor.get("grocy_product_id")
        if product_id is None or not self.grocy_enabled:
            return set(), None
        try:
            barcodes = await self._grocy().async_barcodes(int(product_id))
        except ConnectionProblem:
            return set(), None
        coordinator = self.coordinator
        ids: set[str] = set()
        found = None
        for code in barcodes:
            normalized = normalize_barcode(code)
            if normalized.kind in (BarcodeKind.INVALID, BarcodeKind.PLU):
                continue
            try:
                product = await coordinator._lookup_barcode(
                    normalized.digits, normalized.candidates
                )
            except HomeAssistantError:
                continue
            if product is not None:
                ids.add(product.product_id)
                found = found or product
        return ids, found

    async def _match(self, item: ListItem, decision: Decision) -> str:
        coordinator = self.coordinator
        food_id = str(item.tandoor["food_id"])
        async with coordinator._lock:
            in_cart = coordinator.cart_record_match(food_id=int(food_id), exclude=item)
            if in_cart is not None:
                # The food is already in this cart: ask instead of adding.
                quantity = (
                    decision.packages
                    or (packages_for_kroger_size(decision, in_cart.size)[0])
                )
                coordinator.park_cart_duplicate(item, in_cart, quantity)
                coordinator.mark_changed()
                return "waiting"
        product = None
        remembered = self.state.get("food_matches", {}).get(food_id)
        if remembered:
            try:
                product = await coordinator._get_product(remembered)
            except HomeAssistantError:
                product = None
        pantry_ids, barcode_product = (set(), None)
        if product is None:
            pantry_ids, barcode_product = await self._pantry_product_ids(item)
            product = barcode_product
        if product is None:
            term = item.tandoor.get("food_name") or item.name
            try:
                results = await coordinator._search(term)
            except HomeAssistantError as err:
                item.candidates = []
                await self._set_status(item, ItemStatus.UNMATCHED)
                _LOGGER.debug("Kroger search failed: %s", err)
                return "waiting"
            if not results:
                await self._set_status(item, ItemStatus.UNMATCHED)
                return "waiting"
            confident = plausible_matches(term, results)
            if len(results) == 1 or len(confident) == 1:
                product = (confident or results)[0]
            else:
                ranked = rank(term, confident or results, self._history(pantry_ids))
                pick = recommendation(ranked)
                if may_auto_use(pick, auto_mode=self.pantry_mode == PANTRY_AUTO):
                    product = pick.product  # type: ignore[union-attr]
                else:
                    async with coordinator._lock:
                        item.status = ItemStatus.NEEDS_REVIEW
                        item.candidates = [
                            {
                                **candidate(r.product),
                                "reason": r.reason,
                                "recommended": pick is not None and r is pick,
                            }
                            for r in ranked[:MAX_CANDIDATES]
                        ]
                        coordinator.mark_changed()
                    return "waiting"
        return await self.async_settle(item, product)

    async def async_settle(self, item: ListItem, product: Any) -> str:
        """Apply the matched product, size the order, and push as usual.

        Never adds what Kroger Restock already put in this cart (asks
        instead), and joins a row for the same product that's still waiting
        rather than adding a second row. Returns "ordered" or "waiting".
        """
        coordinator = self.coordinator
        async with coordinator._lock:
            coordinator.size_tandoor_item(item, product)
            in_cart = coordinator.cart_record_match(
                product_id=product.product_id, upc=product.upc, exclude=item
            )
            if in_cart is not None:
                coordinator.park_cart_duplicate(item, in_cart, item.quantity)
                coordinator.mark_changed()
                return "waiting"
            row = coordinator.unordered_row_for(product.product_id, exclude=item)
            if row is not None:
                await coordinator.merge_into_row(item, row)
                coordinator.mark_changed()
                return "ordered" if row.status == ItemStatus.IN_CART else "waiting"
            coordinator._apply_product(item, product)
            await coordinator._settle(item, product)
            coordinator.mark_changed()
        return "ordered"

    # ------------------------------------------------------------------
    # User decisions

    def _tandoor_item(self, item_id: str) -> ListItem:
        item = self.coordinator.get_item(item_id)
        if not item.tandoor:
            raise ServiceValidationError(
                translation_domain=DOMAIN, translation_key="not_a_tandoor_item"
            )
        return item

    async def async_decide(self, item_id: str, decision: str) -> dict[str, Any]:
        """Order / Skip / Have it for a pantry decision."""
        item = self._tandoor_item(item_id)
        coordinator = self.coordinator
        if decision == DECISION_SKIP:
            async with coordinator._lock:
                coordinator.data.items = [
                    i for i in coordinator.data.items if i.id != item.id
                ]
                coordinator.mark_changed()
            return {"result": "skipped", "item_id": item.id, "name": item.name}
        if decision == DECISION_HAVE_IT:
            async with coordinator._lock:
                coordinator.data.items = [
                    i for i in coordinator.data.items if i.id != item.id
                ]
                coordinator.mark_changed()
            await self.async_queue_checkoff([e["id"] for e in item.tandoor["entries"]])
            return {"result": "have_it", "item_id": item.id, "name": item.name}
        if decision == DECISION_ORDER:
            outcome = await self.async_evaluate(item, force_order=True)
            return {
                "result": outcome,
                "item_id": item.id,
                "name": item.name,
                "status": str(item.status),
            }
        raise ServiceValidationError(
            translation_domain=DOMAIN, translation_key="invalid_decision"
        )

    async def async_link(self, item_id: str, grocy_product_id: int) -> dict[str, Any]:
        """Remember the Grocy product for this food, then check again."""
        item = self._tandoor_item(item_id)
        self.state.setdefault("food_links", {})[str(item.tandoor["food_id"])] = int(
            grocy_product_id
        )
        self._grocy_products = None
        outcome = await self.async_evaluate(item)
        return {"result": outcome, "item_id": item.id, "status": str(item.status)}

    async def async_search_pantry(self, query: str) -> dict[str, Any]:
        """Grocy products whose name contains the words (for "Link to pantry item")."""
        if not (self._opt(CONF_GROCY_URL) and self._opt(CONF_GROCY_KEY)):
            raise ServiceValidationError(
                translation_domain=DOMAIN, translation_key="grocy_not_set_up"
            )
        grocy = self._grocy()
        try:
            products = await grocy.async_products()
            units = await grocy.async_quantity_units()
        except ConnectionProblem as err:
            raise HomeAssistantError(
                translation_domain=DOMAIN,
                translation_key="grocy_unavailable",
                translation_placeholders={"error": err.kind},
            ) from err
        words = set(normalise_name(query).split())
        found = []
        for p in products:
            have = set(normalise_name(str(p.get("name", ""))).split())
            if not words or words <= have or (words & have):
                score = len(words & have)
                unit = units.get(int(p.get("qu_id_stock") or 0), {}).get("name", "")
                found.append(
                    (
                        score,
                        str(p.get("name", "")),
                        {"id": int(p["id"]), "name": p.get("name"), "stock_unit": unit},
                    )
                )
        found.sort(key=lambda t: (-t[0], t[1].lower()))
        return {"query": query, "products": [f[2] for f in found[:10]]}

    # ------------------------------------------------------------------
    # Check-offs back to Tandoor

    async def _on_received(self, event: Event) -> None:
        item_id = event.data.get("item_id")
        item = next((i for i in self.coordinator.data.items if i.id == item_id), None)
        if item is None or not item.tandoor:
            return
        await self.async_queue_checkoff(
            [e["id"] for e in item.tandoor.get("entries", [])]
        )

    async def async_queue_checkoff(self, entry_ids: list[int]) -> None:
        """Check entries off in Tandoor now, or later if it's unreachable."""
        if not self.tandoor_enabled or not self._opt(CONF_TANDOOR_CHECK_OFF, True):
            return
        pending = self.state.setdefault("pending_checkoffs", [])
        for entry_id in entry_ids:
            if entry_id not in pending:
                pending.append(entry_id)
        self.coordinator.mark_changed()
        await self._retry_checkoffs(self._tandoor())

    async def _retry_checkoffs(self, client: TandoorClient) -> None:
        pending = list(self.state.get("pending_checkoffs", []))
        if not pending or not self._opt(CONF_TANDOOR_CHECK_OFF, True):
            return
        left = []
        for entry_id in pending:
            try:
                await client.async_check_off(int(entry_id))
            except ConnectionProblem as err:
                if err.kind == "invalid_url":  # entry gone in Tandoor: nothing to do
                    continue
                left.append(entry_id)
        self.state["pending_checkoffs"] = left
        if len(left) != len(pending):
            self.state["last_checkoff"] = _now_iso()
        self.coordinator.mark_changed()

    # ------------------------------------------------------------------
    # Status for the sensor / card

    def status(self) -> dict[str, Any]:
        """Return connection status lines (no URLs, no keys)."""
        state = self.state
        return {
            "tandoor": {
                "configured": self.tandoor_enabled,
                "last_import": state.get("last_import"),
                "last_counts": state.get("last_counts"),
                "error": state.get("last_error"),
                "pending_checkoffs": len(state.get("pending_checkoffs", [])),
            },
            "grocy": {
                "configured": bool(
                    self._opt(CONF_GROCY_URL) and self._opt(CONF_GROCY_KEY)
                ),
                "pantry_check": self.pantry_mode,
                "last_check": state.get("last_pantry_check"),
                "error": state.get("pantry_error"),
            },
        }


def pantry_checked_label(item: ListItem) -> str:
    """'Pantry checked 14:05' for an item's last pantry decision."""
    pantry = (item.tandoor or {}).get("pantry") or {}
    clock = _clock(pantry.get("checked_at"))
    return f"Pantry checked {clock}" if clock else ""
