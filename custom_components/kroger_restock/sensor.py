"""Count and timestamp sensors."""

from __future__ import annotations

from collections.abc import Callable
from dataclasses import dataclass
from datetime import datetime
from typing import Any

from homeassistant.components.sensor import (
    SensorDeviceClass,
    SensorEntity,
    SensorEntityDescription,
    SensorStateClass,
)
from homeassistant.core import HomeAssistant
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback
from homeassistant.util import dt as dt_util

from . import KrogerConfigEntry, elsewhere
from .const import DECISION_STATUSES, DOMAIN, ItemStatus
from .coordinator import KrogerRestockCoordinator
from .entity import KrogerRestockEntity
from .order_email import OrderStatus
from .orders import current_order
from .pantry import fmt_amount
from .store import ListItem
from .tandoor_sync import food_search, pantry_checked_label
from .todo import item_summary, status_line

PARALLEL_UPDATES = 0


@dataclass(frozen=True, kw_only=True)
class KrogerSensorDescription(SensorEntityDescription):
    """Describes a Kroger Restock sensor."""

    value_fn: Callable[[KrogerRestockCoordinator], int | datetime | None]


def _counter(status: ItemStatus) -> KrogerSensorDescription:
    return KrogerSensorDescription(
        key=str(status),
        translation_key=str(status),
        state_class=SensorStateClass.MEASUREMENT,
        value_fn=lambda c: c.count(status),
    )


SENSORS: tuple[KrogerSensorDescription, ...] = (
    _counter(ItemStatus.IN_CART),
    _counter(ItemStatus.WAITING),
    _counter(ItemStatus.HELD),
    _counter(ItemStatus.NEEDS_REVIEW),
    _counter(ItemStatus.UNMATCHED),
    KrogerSensorDescription(
        key="last_stock_check",
        translation_key="last_stock_check",
        device_class=SensorDeviceClass.TIMESTAMP,
        value_fn=lambda c: c.last_stock_check(),
    ),
)


async def async_setup_entry(
    hass: HomeAssistant,
    entry: KrogerConfigEntry,
    async_add_entities: AddConfigEntryEntitiesCallback,
) -> None:
    """Set up sensors."""
    coordinator = entry.runtime_data.coordinator
    async_add_entities(
        [
            *(KrogerSensor(coordinator, d) for d in SENSORS),
            KrogerOrderSensor(coordinator),
            KrogerRecentSensor(coordinator),
            KrogerUntrackedSensor(coordinator),
            KrogerDecisionSensor(coordinator),
        ]
    )


class KrogerSensor(KrogerRestockEntity, SensorEntity):
    """A Kroger Restock sensor."""

    entity_description: KrogerSensorDescription

    def __init__(
        self,
        coordinator: KrogerRestockCoordinator,
        description: KrogerSensorDescription,
    ) -> None:
        """Initialize."""
        super().__init__(coordinator, description.key)
        self.entity_description = description

    @property
    def native_value(self) -> int | datetime | None:
        """Return the value."""
        return self.entity_description.value_fn(self.coordinator)


class KrogerOrderSensor(KrogerRestockEntity, SensorEntity):
    """Status of the current Kroger order, from order emails."""

    _attr_translation_key = "order"
    _attr_device_class = SensorDeviceClass.ENUM
    _attr_options = [str(s) for s in OrderStatus]

    def __init__(self, coordinator: KrogerRestockCoordinator) -> None:
        """Initialize."""
        super().__init__(coordinator, "order")

    @property
    def native_value(self) -> str:
        """Return the order status, or "none"."""
        order = current_order(self.coordinator.data.orders, dt_util.utcnow())
        return str(order.status) if order else str(OrderStatus.NONE)

    @property
    def extra_state_attributes(self) -> dict[str, object]:
        """Order details."""
        orders = self.coordinator.data.orders
        order = current_order(orders, dt_util.utcnow())
        attrs: dict[str, object] = {
            "recent_orders": [
                {
                    "order_number": o.order_number,
                    "status": o.status,
                    "updated": o.updated_at.isoformat(),
                }
                for o in orders[:5]
            ]
        }
        if order is not None:
            attrs.update(
                {
                    "order_number": order.order_number,
                    "window": order.window,
                    "window_start": order.window_start.isoformat()
                    if order.window_start
                    else None,
                    "window_end": order.window_end.isoformat()
                    if order.window_end
                    else None,
                    "modality": order.modality,
                    "item_count": order.item_count,
                    "total": order.total,
                    "fee": order.fee,
                    "updated": order.updated_at.isoformat(),
                    "placed": order.placed_at.isoformat() if order.placed_at else None,
                    "completed": order.completed_at.isoformat()
                    if order.completed_at
                    else None,
                    "last_email": order.last_email,
                    "subtotal": order.subtotal,
                    "savings": order.savings,
                    "tax": order.tax,
                    "untracked_items": order.untracked_count,
                }
            )
            # Experimental and usually unknown: only present when an email
            # actually contained this information.
            if order.shorted is not None:
                attrs["shorted_items"] = order.shorted
            if order.substitutions is not None:
                attrs["substitutions"] = order.substitutions
        return attrs


class KrogerRecentSensor(KrogerRestockEntity, SensorEntity):
    """Most recently scanned or added list items (feeds the scanner card)."""

    _attr_translation_key = "recent"
    _attr_icon = "mdi:barcode-scan"
    # The list changes with every scan; keep it out of the history database.
    _unrecorded_attributes = frozenset(
        {
            "items",
            "needs_fix",
            "needs_fix_count",
            "not_in_pantry_count",
            "config_entry_id",
            "todo_entity_id",
        }
    )

    def __init__(self, coordinator: KrogerRestockCoordinator) -> None:
        """Initialize."""
        super().__init__(coordinator, "recent")

    @property
    def native_value(self) -> str | None:
        """Return the newest item's summary."""
        recent = self.coordinator.recent_items()
        if not recent:
            return None
        return item_summary(recent[0][1])[:255]

    @property
    def extra_state_attributes(self) -> dict[str, object]:
        """The recent items, newest first, plus everything that needs a fix."""
        coordinator = self.coordinator
        push_date = coordinator.next_push_date()
        items = []
        for entry, item in coordinator.recent_items():
            if item.group:
                continue  # shown under its ingredient's row
            row = _card_row(item, push_date, coordinator)
            added = int(entry.get("added") or 0)
            row.update(
                {
                    "result": entry.get("result"),
                    "source": entry.get("source"),
                    "at": entry.get("at"),
                    "added": added,
                    # "Undo +N" is offered while the quantity is unchanged
                    # since the duplicate scan.
                    "can_undo": bool(
                        added
                        and entry.get("result") == "duplicate"
                        and item.quantity == entry.get("quantity")
                        and item.quantity - added >= 1
                    ),
                }
            )
            items.append(row)
        # Every item waiting for the user to pick a product, oldest first,
        # not only recent ones: the card's Fix button counts and walks these.
        needs_fix = [
            {**_card_row(item, push_date, coordinator), "at": item.added_at.isoformat()}
            for item in coordinator.items
            if item.status in FIX_STATUSES or item.cart_duplicate
        ]
        todo = er.async_get(self.hass).async_get_entity_id(
            "todo", DOMAIN, f"{coordinator.config_entry.entry_id}_todo"
        )
        sync = coordinator.tandoor
        return {
            "items": items,
            "connections": sync.status() if sync else None,
            "needs_fix": needs_fix,
            "needs_fix_count": len(needs_fix),
            # Items waiting for "Link to pantry item" (bulk "Order all").
            "not_in_pantry_count": sum(
                1
                for i in coordinator.items
                if i.tandoor and i.status == ItemStatus.LINK_PANTRY
            ),
            "config_entry_id": coordinator.config_entry.entry_id,
            "todo_entity_id": todo,
        }


FIX_STATUSES = (
    ItemStatus.NEEDS_REVIEW,
    ItemStatus.UNMATCHED,
    ItemStatus.CHECK_PANTRY,
    ItemStatus.LINK_PANTRY,
    ItemStatus.CONFIRM_QUANTITY,
)


def _card_row(
    item: ListItem, push_date: Any, coordinator: KrogerRestockCoordinator
) -> dict[str, object]:
    """One list item as the scanner card shows it."""
    return {
        "item_id": item.id,
        "name": item.name,
        "brand": item.brand,
        "size": item.size,
        "quantity": item.quantity,
        "status": str(item.status),
        "status_text": status_line(item, push_date),
        "aisle": item.aisle_label,
        "image_url": item.image_url,
        # Possible matches for the card's Fix pop-up.
        "candidates": coordinator.with_package(item, list(item.candidates))
        if item.status in FIX_STATUSES
        else [],
        "tandoor": _tandoor_row(item, coordinator),
        # Several products picked for one ingredient: one cart line each,
        # listed under the ingredient's row (this row's product first).
        "lines": _lines(item, coordinator),
        "already_in_cart": _already_in_cart_row(item, coordinator),
        # Not in the Kroger catalog: the product's name from outside barcode
        # databases, and links to other stores.
        "elsewhere": _elsewhere_row(item),
    }


def _elsewhere_row(item: ListItem) -> dict[str, Any] | None:
    """Other-store links for an unmatched barcode (barcode searches at least)."""
    if item.status != ItemStatus.UNMATCHED:
        return None
    if item.elsewhere:
        return item.elsewhere
    code = item.raw_code or (item.name if item.name.isdigit() else None)
    if not code:
        return None
    return elsewhere.suggestions(elsewhere.barcode_for_lookup(code), None)


def _already_in_cart_row(
    item: ListItem, coordinator: KrogerRestockCoordinator
) -> dict[str, object] | None:
    """Describe a Tandoor need waiting on Add more / Skip (already in the cart)."""
    pending = item.cart_duplicate
    if not pending:
        return None
    return {
        "text": coordinator.cart_duplicate_text(item),
        "quantity": max(1, int(pending.get("quantity") or 1)),
        "food": pending.get("food_name"),
        "note": pending.get("note"),
    }


def _lines(
    item: ListItem, coordinator: KrogerRestockCoordinator
) -> list[dict[str, object]] | None:
    others = coordinator.group_lines(item)
    if not others:
        return None
    return [
        {
            "item_id": i.id,
            "name": i.name,
            "size": i.size,
            "quantity": i.quantity,
            "status": str(i.status),
        }
        for i in (item, *others)
    ]


def _tandoor_row(
    item: ListItem, coordinator: KrogerRestockCoordinator
) -> dict[str, object] | None:
    """Describe an item imported from Tandoor, for the card."""
    if not item.tandoor:
        return None
    pantry = item.tandoor.get("pantry") or {}
    order = item.tandoor.get("order") or {}
    return {
        "note": item.tandoor.get("note"),
        "pantry": pantry.get("text"),
        "pantry_state": pantry.get("state"),
        "checked": pantry_checked_label(item),
        "food": item.tandoor.get("food_name"),
        # Cleaned words for the pickers' search boxes (editable there).
        "search": food_search(item),
        # How the pantry product was found: remembered, name, auto, linked.
        "pantry_link": pantry.get("link"),
        # For a row waiting on a pantry decision: the Kroger product it would
        # use (or the recommended one), {product_id, name, reason}.
        "kroger": item.tandoor.get("kroger"),
        # How much to order and why ("Need 6 cups (Soup) · Kroger: Half
        # gallon = 8 cups → order 1"); comparable False: 1 is a suggestion.
        "order": order.get("line") if item.pushed_quantity == 0 else None,
        "order_comparable": order.get("comparable", True),
        # What the picker's running total compares against.
        "need": _need(item, coordinator),
        # The remembered combination of products, scaled to today's need.
        "usual": coordinator.usual_picks(item)
        if item.status in (ItemStatus.NEEDS_REVIEW, ItemStatus.CONFIRM_QUANTITY)
        else None,
    }


def _need(
    item: ListItem, coordinator: KrogerRestockCoordinator
) -> dict[str, object] | None:
    need = coordinator.item_need(item)
    if need is None:
        return None
    return {"amount": need[0], "unit": need[1], "text": fmt_amount(*need)}


class KrogerUntrackedSensor(KrogerRestockEntity, SensorEntity):
    """Items in the last confirmed order that weren't added through HA."""

    _attr_translation_key = "untracked_items"
    _attr_icon = "mdi:cart-plus"
    _attr_state_class = SensorStateClass.MEASUREMENT

    def __init__(self, coordinator: KrogerRestockCoordinator) -> None:
        """Initialize."""
        super().__init__(coordinator, "untracked_items")

    def _order(self) -> Any:
        return next(
            (o for o in self.coordinator.data.orders if o.untracked_count is not None),
            None,
        )

    @property
    def native_value(self) -> int | None:
        """Return the last confirmed order's untracked item count."""
        order = self._order()
        return order.untracked_count if order else None

    @property
    def extra_state_attributes(self) -> dict[str, object]:
        """Which order, and how the count was worked out."""
        order = self._order()
        if order is None:
            return {}
        return {
            "order_ref": order.order_number,
            "item_count": order.item_count,
            "tracked_units": order.tracked_units,
            "pickup_window": order.window,
            "status": str(order.status),
            "received_at": order.completed_at.isoformat()
            if order.completed_at
            else None,
        }


class KrogerDecisionSensor(KrogerRestockEntity, SensorEntity):
    """Items waiting on a decision.

    Product choice, pantry link, check pantry, and Tandoor items already in
    the cart (Add more / Skip).
    """

    _attr_translation_key = "waiting_on_decision"
    _attr_icon = "mdi:help-circle-outline"
    _attr_state_class = SensorStateClass.MEASUREMENT
    _unrecorded_attributes = frozenset({"tandoor", "grocy"})

    def __init__(self, coordinator: KrogerRestockCoordinator) -> None:
        """Initialize."""
        super().__init__(coordinator, "waiting_on_decision")

    @property
    def native_value(self) -> int:
        """Return how many items wait on a decision."""
        return sum(
            1
            for i in self.coordinator.items
            if i.status in DECISION_STATUSES or i.cart_duplicate
        )

    @property
    def extra_state_attributes(self) -> dict[str, object]:
        """Breakdown, plus Tandoor and Grocy status lines."""
        items = self.coordinator.items
        attrs: dict[str, object] = {
            "product_choice": sum(
                1 for i in items if i.status == ItemStatus.NEEDS_REVIEW
            ),
            "pantry_link": sum(1 for i in items if i.status == ItemStatus.LINK_PANTRY),
            "check_pantry": sum(
                1 for i in items if i.status == ItemStatus.CHECK_PANTRY
            ),
            "in_pantry": sum(1 for i in items if i.status == ItemStatus.IN_PANTRY),
            "confirm_quantity": sum(
                1 for i in items if i.status == ItemStatus.CONFIRM_QUANTITY
            ),
            "already_in_cart": sum(1 for i in items if i.cart_duplicate),
        }
        if self.coordinator.tandoor:
            attrs.update(self.coordinator.tandoor.status())
        return attrs
