"""Tandoor import, pantry check (Grocy), Kroger matching, check-offs."""

from __future__ import annotations

from datetime import timedelta
from typing import Any
from unittest.mock import patch

from freezegun.api import FrozenDateTimeFactory
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import ServiceValidationError
from homeassistant.util import dt as dt_util
import pytest
from pytest_homeassistant_custom_component.common import (
    MockConfigEntry,
    async_capture_events,
)

from custom_components.kroger_restock.connections import ConnectionProblem
from custom_components.kroger_restock.const import DOMAIN, ItemSource, ItemStatus
from custom_components.kroger_restock.pantry import clean_food_name
from custom_components.kroger_restock.store import ListItem

from .helpers import FakeKrogerApi, make_product

DECISIONS = "sensor.kroger_test_store_waiting_on_a_decision"


class FakeTandoor:
    """Tandoor 2.7.8 API shapes (snake_case JSON)."""

    def __init__(self) -> None:
        self.entries: list[dict[str, Any]] = []
        self.foods: dict[int, dict[str, Any]] = {}
        self.conversions: dict[int, list[dict[str, Any]]] = {}
        self.checked: list[int] = []
        self.down = False
        self._next = 100

    def add(
        self,
        food_id: int,
        food: str,
        amount: float,
        unit: str = "",
        recipe: str | None = None,
        **extra: Any,
    ) -> int:
        self._next += 1
        self.foods.setdefault(
            food_id, {"id": food_id, "name": food, "ignore_shopping": False}
        )
        self.entries.append(
            {
                "id": self._next,
                "food": {"id": food_id, "name": food, "plural_name": None},
                "unit": {"id": 1, "name": unit} if unit else None,
                "amount": amount,
                "checked": False,
                "list_recipe_data": (
                    {
                        "id": 1,
                        "name": recipe,
                        "recipe_data": {"name": recipe},
                        "servings": 2,
                    }
                    if recipe
                    else None
                ),
                "delay_until": None,
                **extra,
            }
        )
        return self._next

    def _check(self) -> None:
        if self.down:
            raise ConnectionProblem("cannot_connect")

    async def async_entries(self) -> list[dict[str, Any]]:
        self._check()
        return [dict(e) for e in self.entries]

    async def async_food(self, food_id: int) -> dict[str, Any]:
        self._check()
        return self.foods[food_id]

    async def async_conversions(self, food_id: int) -> list[dict[str, Any]]:
        self._check()
        return self.conversions.get(food_id, [])

    async def async_check_off(self, entry_id: int) -> None:
        self._check()
        self.checked.append(entry_id)
        for e in self.entries:
            if e["id"] == entry_id:
                e["checked"] = True

    async def async_retry(self) -> None:  # pragma: no cover - not used
        return None


class FakeGrocy:
    """Grocy 4.7.1 read endpoints. Records every call; has no write methods."""

    def __init__(self) -> None:
        self.products: list[dict[str, Any]] = []
        self.units = {
            1: {"id": 1, "name": "Pound"},
            2: {"id": 2, "name": "Bag"},
            3: {"id": 3, "name": "Piece"},
        }
        self.details: dict[int, dict[str, Any]] = {}
        self.stock: dict[int, list[dict[str, Any]]] = {}
        self.conv: dict[int, list[dict[str, Any]]] = {}
        self.barcodes: dict[int, list[str]] = {}
        self.calls: list[str] = []
        self.down = False

    def product(
        self,
        pid: int,
        name: str,
        stock_qu: int = 1,
        purchase_qu: int | None = None,
        factor: float = 1.0,
        **extra: Any,
    ) -> None:
        self.products.append(
            {
                "id": pid,
                "name": name,
                "qu_id_stock": stock_qu,
                "qu_id_purchase": purchase_qu or stock_qu,
            }
        )
        self.details[pid] = {
            "product": {
                "id": pid,
                "name": name,
                "qu_id_stock": stock_qu,
                "qu_id_purchase": purchase_qu or stock_qu,
                **extra,
            },
            "quantity_unit_stock": self.units[stock_qu],
            "default_quantity_unit_purchase": self.units[purchase_qu or stock_qu],
            "qu_conversion_factor_purchase_to_stock": factor,
        }

    def _check(self, name: str) -> None:
        self.calls.append(name)
        if self.down:
            raise ConnectionProblem("cannot_connect")

    async def async_products(self) -> list[dict[str, Any]]:
        self._check("GET /objects/products")
        return list(self.products)

    async def async_quantity_units(self) -> dict[int, dict[str, Any]]:
        self._check("GET /objects/quantity_units")
        return self.units

    async def async_product(self, pid: int) -> dict[str, Any]:
        self._check(f"GET /stock/products/{pid}")
        return self.details[pid]

    async def async_entries(self, pid: int) -> list[dict[str, Any]]:
        self._check(f"GET /stock/products/{pid}/entries")
        return self.stock.get(pid, [])

    async def async_conversions(self, pid: int) -> list[dict[str, Any]]:
        self._check("GET /objects/quantity_unit_conversions_resolved")
        return self.conv.get(pid, [])

    async def async_barcodes(self, pid: int) -> list[str]:
        self._check("GET /objects/product_barcodes")
        return self.barcodes.get(pid, [])


@pytest.fixture
def tandoor() -> FakeTandoor:
    return FakeTandoor()


@pytest.fixture
def grocy() -> FakeGrocy:
    return FakeGrocy()


@pytest.fixture
async def connected(
    hass: HomeAssistant,
    setup_integration: MockConfigEntry,
    tandoor: FakeTandoor,
    grocy: FakeGrocy,
):  # type: ignore[no-untyped-def]
    with (
        patch(
            "custom_components.kroger_restock.tandoor_sync.TandoorClient",
            return_value=tandoor,
        ),
        patch(
            "custom_components.kroger_restock.tandoor_sync.GrocyClient",
            return_value=grocy,
        ),
    ):
        hass.config_entries.async_update_entry(
            setup_integration,
            options={
                **setup_integration.options,
                "tandoor_url": "http://tandoor.local",
                "tandoor_token": "tandoor-secret-token",
                "grocy_url": "http://grocy.local",
                "grocy_api_key": "grocy-secret-key",
                "pantry_check": "ask",
            },
        )
        yield setup_integration


def items(entry: MockConfigEntry) -> list:  # type: ignore[type-arg]
    return entry.runtime_data.coordinator.items


def by_name(entry: MockConfigEntry, name: str):  # type: ignore[no-untyped-def]
    return next(i for i in items(entry) if i.tandoor and i.tandoor["food_name"] == name)


async def run_import(hass: HomeAssistant) -> dict[str, int]:
    return await hass.services.async_call(
        DOMAIN, "import_tandoor", {}, blocking=True, return_response=True
    )


async def call(hass: HomeAssistant, service: str, **data: Any) -> dict[str, Any]:
    return await hass.services.async_call(
        DOMAIN, service, data, blocking=True, return_response=True
    )


def kroger_products(fake_api: FakeKrogerApi) -> None:
    flours = [
        make_product(
            "0000000000101", "Kroger All Purpose Flour", brand="Kroger", size="5 lb"
        ),
        make_product(
            "0000000000102",
            "Gold Medal All Purpose Flour",
            brand="Gold Medal",
            size="5 lb",
        ),
    ]
    for p in flours:
        fake_api.add(p)
    fake_api.search_results["flour"] = flours
    eggs = make_product("0000000000201", "Large Eggs", brand="Kroger", size="12 ct")
    fake_api.add(eggs)
    fake_api.search_results["eggs"] = [eggs]
    butter = make_product(
        "0000000000301", "Salted Butter", brand="Kroger", size="16 oz"
    )
    fake_api.add(butter)
    fake_api.search_results["butter"] = [butter]


# ---------------------------------------------------------------------------
# Import


async def test_import_combines_entries_per_food(
    hass: HomeAssistant,
    connected: MockConfigEntry,
    tandoor: FakeTandoor,
    grocy: FakeGrocy,
    fake_api: FakeKrogerApi,
) -> None:
    kroger_products(fake_api)
    hass.config_entries.async_update_entry(
        connected, options={**connected.options, "pantry_check": "off"}
    )
    tandoor.add(1, "Flour", 2, "cups", "Banana bread")
    tandoor.add(1, "Flour", 1, "cup", "Muffins")
    tandoor.add(2, "Eggs", 3)
    events = async_capture_events(hass, f"{DOMAIN}_tandoor_imported")
    counts = await run_import(hass)
    await hass.async_block_till_done()
    flour = by_name(connected, "Flour")
    assert len(flour.tandoor["entries"]) == 2
    assert flour.tandoor["note"] == "2 cups · Banana bread; 1 cup · Muffins"
    assert flour.status is ItemStatus.NEEDS_REVIEW  # 2 Kroger results, no history
    eggs = by_name(connected, "Eggs")
    assert eggs.status is ItemStatus.IN_CART  # one confident result
    assert eggs.source == "tandoor"
    assert counts == {"imported": 2, "in_pantry": 0, "ordered": 1, "waiting": 1}
    assert events[0].data["imported"] == 2
    assert grocy.calls == []  # pantry check off: Grocy not read


async def test_repoll_never_duplicates_and_removed_item_stays_removed(
    hass: HomeAssistant,
    connected: MockConfigEntry,
    tandoor: FakeTandoor,
    fake_api: FakeKrogerApi,
) -> None:
    kroger_products(fake_api)
    hass.config_entries.async_update_entry(
        connected, options={**connected.options, "pantry_check": "off"}
    )
    tandoor.add(2, "Eggs", 3)
    await run_import(hass)
    await run_import(hass)
    assert len([i for i in items(connected) if i.tandoor]) == 1
    eggs = by_name(connected, "Eggs")
    await connected.runtime_data.coordinator.async_delete([eggs.id])
    await run_import(hass)
    assert [i for i in items(connected) if i.tandoor] == []  # not re-added
    tandoor.add(2, "Eggs", 6)  # a new Tandoor entry for the same food
    await run_import(hass)
    assert [
        i.tandoor["entries"][0]["amount"] for i in items(connected) if i.tandoor
    ] == [6]


async def test_ignored_checked_and_snoozed_entries_are_skipped(
    hass: HomeAssistant,
    connected: MockConfigEntry,
    tandoor: FakeTandoor,
    fake_api: FakeKrogerApi,
) -> None:
    kroger_products(fake_api)
    tandoor.add(9, "Salt", 1, "tsp")
    tandoor.foods[9]["ignore_shopping"] = True
    tandoor.add(2, "Eggs", 3, checked=True)
    later = (dt_util.utcnow() + timedelta(days=2)).isoformat()
    tandoor.add(3, "Butter", 1, delay_until=later)
    counts = await run_import(hass)
    assert counts["imported"] == 0
    assert [i for i in items(connected) if i.tandoor] == []


# ---------------------------------------------------------------------------
# Pantry check


def flour_in_grocy(
    grocy: FakeGrocy,
    have: float,
    *,
    factor: float = 2.0,
    best_before: str = "2999-12-31",
) -> None:
    grocy.product(
        10, "Flour", stock_qu=1, purchase_qu=2, factor=factor
    )  # stock in lb, bag = 2 lb
    grocy.stock[10] = (
        [{"amount": have, "best_before_date": best_before, "open": 0}] if have else []
    )
    grocy.conv[10] = [
        {"product_id": 10, "from_qu_id": 4, "to_qu_id": 1, "factor": 0.25}
    ]
    grocy.units[4] = {"id": 4, "name": "Cup"}


async def test_pantry_has_enough_orders_nothing(
    hass: HomeAssistant,
    connected: MockConfigEntry,
    tandoor: FakeTandoor,
    grocy: FakeGrocy,
    fake_api: FakeKrogerApi,
) -> None:
    kroger_products(fake_api)
    flour_in_grocy(grocy, have=3)
    tandoor.add(1, "Flour", 1, "lb", "Bread")
    counts = await run_import(hass)
    flour = by_name(connected, "Flour")
    assert flour.status is ItemStatus.IN_PANTRY
    assert flour.tandoor["pantry"]["text"] == "In pantry (have 3 lb, need 1 lb)"
    assert counts["in_pantry"] == 1
    assert fake_api.cart_calls == []
    assert tandoor.checked == []  # left unchecked in Tandoor
    assert all(c.startswith("GET ") for c in grocy.calls)  # Grocy is only read


async def test_shortfall_with_conversion_orders_the_right_number_of_packages(
    hass: HomeAssistant,
    connected: MockConfigEntry,
    tandoor: FakeTandoor,
    grocy: FakeGrocy,
    fake_api: FakeKrogerApi,
) -> None:
    kroger_products(fake_api)
    flour_in_grocy(grocy, have=0.5)  # 0.5 lb in stock
    grocy.barcodes[10] = []
    # Need 12 cups = 3 lb (Grocy: 1 cup = 0.25 lb) -> short 2.5 lb -> 2 bags of 2 lb
    tandoor.add(1, "Flour", 12, "cups", "Bread")
    connected.runtime_data.coordinator.data.tandoor["food_matches"] = {
        "1": "0000000000101"
    }
    await run_import(hass)
    flour = by_name(connected, "Flour")
    assert flour.tandoor["pantry"]["text"] == "Short 2.5 lb → 2 Bags"
    assert flour.status is ItemStatus.IN_CART
    assert flour.quantity == 2
    assert fake_api.cart_lines == [("0000000000101", 2)]


async def test_no_conversion_and_empty_pantry_orders_one_package(
    hass: HomeAssistant,
    connected: MockConfigEntry,
    tandoor: FakeTandoor,
    grocy: FakeGrocy,
    fake_api: FakeKrogerApi,
) -> None:
    kroger_products(fake_api)
    grocy.product(20, "Butter", stock_qu=3)  # stock in pieces, no conversion for sticks
    tandoor.add(3, "Butter", 2, "sticks")
    await run_import(hass)
    butter = by_name(connected, "Butter")
    # A butter stick is 4 oz: 2 sticks fit in one 16 oz package.
    assert butter.status is ItemStatus.IN_CART
    assert butter.quantity == 1
    assert butter.tandoor["order"]["line"] == (
        "Need 2 sticks · Kroger: 16 oz = 4 sticks → order 1"
    )
    assert fake_api.cart_lines == [("0000000000301", 1)]


async def test_no_conversion_and_some_stock_waits_then_order_or_skip(
    hass: HomeAssistant,
    connected: MockConfigEntry,
    tandoor: FakeTandoor,
    grocy: FakeGrocy,
    fake_api: FakeKrogerApi,
) -> None:
    kroger_products(fake_api)
    grocy.product(20, "Butter", stock_qu=3)
    grocy.stock[20] = [{"amount": 1, "best_before_date": "2999-12-31", "open": 0}]
    tandoor.add(3, "Butter", 2, "sticks", "Cookies")
    await run_import(hass)
    butter = by_name(connected, "Butter")
    assert butter.status is ItemStatus.CHECK_PANTRY
    assert (
        butter.tandoor["pantry"]["text"]
        == "Check pantry: have 1 Butter, recipe needs 2 sticks"
    )
    assert butter.tandoor["pantry"]["checked_at"]
    assert fake_api.cart_calls == []
    await hass.async_block_till_done()
    assert hass.states.get(DECISIONS).state == "1"
    result = await call(hass, "pantry_decision", item_id=butter.id, decision="order")
    assert result["result"] == "ordered"
    assert fake_api.cart_lines == [("0000000000301", 1)]


async def test_skip_removes_and_is_not_reimported(
    hass: HomeAssistant,
    connected: MockConfigEntry,
    tandoor: FakeTandoor,
    grocy: FakeGrocy,
    fake_api: FakeKrogerApi,
) -> None:
    kroger_products(fake_api)
    grocy.product(20, "Butter", stock_qu=3)
    grocy.stock[20] = [{"amount": 1, "best_before_date": "2999-12-31", "open": 0}]
    tandoor.add(3, "Butter", 2, "sticks")
    await run_import(hass)
    butter = by_name(connected, "Butter")
    await call(hass, "pantry_decision", item_id=butter.id, decision="skip")
    await run_import(hass)
    assert [i for i in items(connected) if i.tandoor] == []
    assert tandoor.checked == []


async def test_expired_stock_is_not_counted(
    hass: HomeAssistant,
    connected: MockConfigEntry,
    tandoor: FakeTandoor,
    grocy: FakeGrocy,
    fake_api: FakeKrogerApi,
) -> None:
    kroger_products(fake_api)
    flour_in_grocy(grocy, have=5, best_before="2020-01-01")  # all past its date
    connected.runtime_data.coordinator.data.tandoor["food_matches"] = {
        "1": "0000000000101"
    }
    tandoor.add(1, "Flour", 1, "lb")
    await run_import(hass)
    flour = by_name(connected, "Flour")
    assert flour.status is ItemStatus.IN_CART
    assert flour.tandoor["pantry"]["text"].startswith("Short 1 lb")


async def test_grocy_down_waits_and_never_orders_silently(
    hass: HomeAssistant,
    connected: MockConfigEntry,
    tandoor: FakeTandoor,
    grocy: FakeGrocy,
    fake_api: FakeKrogerApi,
) -> None:
    kroger_products(fake_api)
    flour_in_grocy(grocy, have=3)
    grocy.down = True
    tandoor.add(1, "Flour", 1, "lb")
    await run_import(hass)
    flour = by_name(connected, "Flour")
    assert flour.status is ItemStatus.CHECK_PANTRY
    assert flour.tandoor["pantry"]["text"].startswith("Pantry unavailable")
    assert fake_api.cart_calls == []
    grocy.down = False  # next poll checks again
    await run_import(hass)
    assert by_name(connected, "Flour").status is ItemStatus.IN_PANTRY


async def test_unlinked_food_waits_and_link_is_remembered(
    hass: HomeAssistant,
    connected: MockConfigEntry,
    tandoor: FakeTandoor,
    grocy: FakeGrocy,
    fake_api: FakeKrogerApi,
) -> None:
    kroger_products(fake_api)
    flour_in_grocy(grocy, have=3)
    grocy.products[0]["name"] = "Bread Flour"  # two plausible products
    grocy.details[10]["product"]["name"] = "Bread Flour"
    grocy.product(11, "Cake Flour")
    tandoor.add(1, "Flour", 1, "lb")
    await run_import(hass)
    flour = by_name(connected, "Flour")
    assert flour.status is ItemStatus.LINK_PANTRY
    found = await call(hass, "search_pantry", query="flour")
    assert found["products"][0]["id"] == 10
    await call(hass, "link_pantry", item_id=flour.id, grocy_product_id=10)
    assert by_name(connected, "Flour").status is ItemStatus.IN_PANTRY
    assert connected.runtime_data.coordinator.data.tandoor["food_links"] == {"1": 10}


async def test_name_match_links_automatically(
    hass: HomeAssistant,
    connected: MockConfigEntry,
    tandoor: FakeTandoor,
    grocy: FakeGrocy,
    fake_api: FakeKrogerApi,
) -> None:
    kroger_products(fake_api)
    grocy.product(30, "Large Eggs", stock_qu=3)
    grocy.stock[30] = [{"amount": 12, "best_before_date": "2999-12-31", "open": 0}]
    tandoor.add(2, "large egg", 3)  # normalised match: "egg large"
    await run_import(hass)
    assert by_name(connected, "large egg").status is ItemStatus.IN_PANTRY


# ---------------------------------------------------------------------------
# Matching and history


async def test_choice_is_remembered_for_the_food(
    hass: HomeAssistant,
    connected: MockConfigEntry,
    tandoor: FakeTandoor,
    grocy: FakeGrocy,
    fake_api: FakeKrogerApi,
) -> None:
    kroger_products(fake_api)
    hass.config_entries.async_update_entry(
        connected, options={**connected.options, "pantry_check": "off"}
    )
    tandoor.add(1, "Flour", 1, "lb")
    await run_import(hass)
    flour = by_name(connected, "Flour")
    assert flour.status is ItemStatus.NEEDS_REVIEW
    assert not any(
        c["recommended"] for c in flour.candidates
    )  # no history: nothing preselected
    await call(hass, "resolve_item", item_id=flour.id, product_id="0000000000102")
    coordinator = connected.runtime_data.coordinator
    assert coordinator.data.tandoor["food_matches"] == {"1": "0000000000102"}
    await coordinator.async_set_received(flour.id)
    tandoor.add(1, "Flour", 2, "lb")
    await run_import(hass)
    again = [
        i for i in items(connected) if i.tandoor and i.status is ItemStatus.IN_CART
    ]
    assert [i.product_id for i in again] == ["0000000000102"]  # no review this time


async def test_history_recommendation_and_auto_use(
    hass: HomeAssistant,
    connected: MockConfigEntry,
    tandoor: FakeTandoor,
    grocy: FakeGrocy,
    fake_api: FakeKrogerApi,
) -> None:
    kroger_products(fake_api)
    coordinator = connected.runtime_data.coordinator
    coordinator.data.purchase_tally = {
        "0000000000102": {"count": 3, "first": "2026-06-01", "last": "2026-10-12"}
    }
    hass.config_entries.async_update_entry(
        connected, options={**connected.options, "pantry_check": "off"}
    )
    tandoor.add(1, "Flour", 1, "lb")
    await run_import(hass)
    flour = by_name(connected, "Flour")
    assert flour.status is ItemStatus.NEEDS_REVIEW  # "off" mode: waits for the tap
    first = flour.candidates[0]
    assert first["product_id"] == "0000000000102"  # beats Kroger's first result
    assert first["recommended"] is True
    assert first["reason"] == "Bought 3× · last Oct 12"
    # Automatic mode + bought 3 times + in stock -> used without a tap.
    await coordinator.async_delete([flour.id])
    hass.config_entries.async_update_entry(
        connected, options={**connected.options, "pantry_check": "auto"}
    )
    grocy.product(10, "Flour", stock_qu=1)  # empty pantry
    tandoor.add(1, "Flour", 2, "lb")
    await run_import(hass)
    auto = [i for i in items(connected) if i.tandoor and i.status is ItemStatus.IN_CART]
    assert [i.product_id for i in auto] == ["0000000000102"]


async def test_grocy_barcode_is_a_match_key(
    hass: HomeAssistant,
    connected: MockConfigEntry,
    tandoor: FakeTandoor,
    grocy: FakeGrocy,
    fake_api: FakeKrogerApi,
) -> None:
    kroger_products(fake_api)
    flour_in_grocy(grocy, have=0)
    grocy.barcodes[10] = ["000000001029"]  # UPC-A of 0000000000102
    tandoor.add(1, "Flour", 1, "lb")
    await run_import(hass)
    flour = by_name(connected, "Flour")
    assert flour.status is ItemStatus.IN_CART
    assert flour.product_id == "0000000000102"


# ---------------------------------------------------------------------------
# Back to Tandoor


async def test_check_off_on_received_and_have_it(
    hass: HomeAssistant,
    connected: MockConfigEntry,
    tandoor: FakeTandoor,
    grocy: FakeGrocy,
    fake_api: FakeKrogerApi,
) -> None:
    kroger_products(fake_api)
    hass.config_entries.async_update_entry(
        connected, options={**connected.options, "pantry_check": "off"}
    )
    eggs_entry = tandoor.add(2, "Eggs", 3)
    await run_import(hass)
    eggs = by_name(connected, "Eggs")
    assert tandoor.checked == []  # in the cart alone doesn't check it off
    await connected.runtime_data.coordinator.async_mark_cart_received()
    await hass.async_block_till_done()
    assert tandoor.checked == [eggs_entry]
    # "Have it" (pantry has enough) checks off and removes.
    hass.config_entries.async_update_entry(
        connected, options={**connected.options, "pantry_check": "ask"}
    )
    flour_in_grocy(grocy, have=3)
    flour_entry = tandoor.add(1, "Flour", 1, "lb")
    await run_import(hass)
    flour = by_name(connected, "Flour")
    await call(hass, "pantry_decision", item_id=flour.id, decision="have_it")
    assert flour_entry in tandoor.checked
    assert all(i.id != flour.id for i in items(connected))
    assert eggs.id  # unused


async def test_tandoor_down_is_retried_and_never_blocks_kroger(
    hass: HomeAssistant,
    connected: MockConfigEntry,
    tandoor: FakeTandoor,
    grocy: FakeGrocy,
    fake_api: FakeKrogerApi,
) -> None:
    kroger_products(fake_api)
    hass.config_entries.async_update_entry(
        connected, options={**connected.options, "pantry_check": "off"}
    )
    entry = tandoor.add(2, "Eggs", 3)
    await run_import(hass)
    tandoor.down = True
    coordinator = connected.runtime_data.coordinator
    await coordinator.async_mark_cart_received()  # Kroger side still works
    await hass.async_block_till_done()
    assert by_name(connected, "Eggs").status is ItemStatus.RECEIVED
    assert coordinator.data.tandoor["pending_checkoffs"] == [entry]
    counts = await run_import(hass)
    assert counts["imported"] == 0
    assert coordinator.data.tandoor["last_error"] == "cannot_connect"
    tandoor.down = False
    await run_import(hass)
    assert tandoor.checked == [entry]
    assert coordinator.data.tandoor["pending_checkoffs"] == []


async def test_check_off_can_be_turned_off(
    hass: HomeAssistant,
    connected: MockConfigEntry,
    tandoor: FakeTandoor,
    fake_api: FakeKrogerApi,
) -> None:
    kroger_products(fake_api)
    hass.config_entries.async_update_entry(
        connected,
        options={
            **connected.options,
            "pantry_check": "off",
            "tandoor_check_off": False,
        },
    )
    tandoor.add(2, "Eggs", 3)
    await run_import(hass)
    await connected.runtime_data.coordinator.async_mark_cart_received()
    await hass.async_block_till_done()
    assert tandoor.checked == []


# ---------------------------------------------------------------------------
# Purchase tally


async def test_tally_survives_the_received_log_purge_and_forget_clears_it(
    hass: HomeAssistant,
    connected: MockConfigEntry,
    fake_api: FakeKrogerApi,
    freezer: FrozenDateTimeFactory,
) -> None:
    kroger_products(fake_api)
    coordinator = connected.runtime_data.coordinator
    eggs = await call(hass, "scan_upc", product_id="0000000000201")
    await coordinator.async_set_received(eggs["item_id"])
    tally = coordinator.data.purchase_tally["0000000000201"]
    assert tally["count"] == 1 and tally["first"] == tally["last"]
    assert set(tally) <= {
        "count",
        "first",
        "last",
        "brand",
    }  # no prices or order numbers
    assert coordinator.data.cart_tally["0000000000201"] == 1
    # Kept across a restart...
    await hass.config_entries.async_reload(connected.entry_id)
    await hass.async_block_till_done()
    coordinator = connected.runtime_data.coordinator
    assert coordinator.data.purchase_tally["0000000000201"]["count"] == 1
    # ...and after the 14-day received log has forgotten the item.
    freezer.tick(timedelta(days=20))
    assert (await call(hass, "recent_received"))["items"] == []
    assert coordinator.data.purchase_tally["0000000000201"]["count"] == 1
    await call(hass, "forget_purchase_history")
    assert coordinator.data.purchase_tally == {}
    assert coordinator.data.cart_tally == {}


async def test_tally_backfilled_once_from_existing_history(
    hass: HomeAssistant, setup_integration: MockConfigEntry, fake_api: FakeKrogerApi
) -> None:
    kroger_products(fake_api)
    coordinator = setup_integration.runtime_data.coordinator
    eggs = await call(hass, "scan_upc", product_id="0000000000201")
    await coordinator.async_set_received(eggs["item_id"])
    # Pretend this predates the tally (an older install).
    coordinator.data.purchase_tally = {}
    coordinator.data.cart_tally = {}
    coordinator.data.tally_backfilled = False
    await coordinator.async_flush()
    await coordinator._store.async_save(coordinator.data)
    await hass.config_entries.async_reload(setup_integration.entry_id)
    await hass.async_block_till_done()
    coordinator = setup_integration.runtime_data.coordinator
    assert coordinator.data.purchase_tally["0000000000201"]["count"] == 1
    assert coordinator.data.cart_tally["0000000000201"] == 1
    assert coordinator.data.tally_backfilled is True


# ---------------------------------------------------------------------------
# Sensor and diagnostics


async def test_decision_sensor_and_status_lines(
    hass: HomeAssistant,
    connected: MockConfigEntry,
    tandoor: FakeTandoor,
    grocy: FakeGrocy,
    fake_api: FakeKrogerApi,
) -> None:
    kroger_products(fake_api)
    flour_in_grocy(grocy, have=3)
    grocy.products[0]["name"] = "Bread Flour"
    grocy.product(11, "Cake Flour")
    tandoor.add(1, "Flour", 1, "lb")
    await run_import(hass)
    await hass.async_block_till_done()
    state = hass.states.get(DECISIONS)
    assert state.state == "1"
    assert state.attributes["pantry_link"] == 1
    assert state.attributes["tandoor"]["last_counts"]["waiting"] == 1
    assert state.attributes["grocy"]["pantry_check"] == "ask"
    text = str(dict(state.attributes))
    for secret in (
        "tandoor.local",
        "grocy.local",
        "tandoor-secret-token",
        "grocy-secret-key",
    ):
        assert secret not in text


async def test_diagnostics_hide_connection_settings(
    hass: HomeAssistant, connected: MockConfigEntry, hass_client
) -> None:
    from pytest_homeassistant_custom_component.components.diagnostics import (
        get_diagnostics_for_config_entry,
    )

    diagnostics = await get_diagnostics_for_config_entry(hass, hass_client, connected)
    text = str(diagnostics)
    for secret in (
        "tandoor.local",
        "grocy.local",
        "tandoor-secret-token",
        "grocy-secret-key",
    ):
        assert secret not in text
    assert diagnostics["entry"]["options"]["tandoor_token"] == "**REDACTED**"


# ---------------------------------------------------------------------------
# Settings steps


async def open_step(
    hass: HomeAssistant, entry: MockConfigEntry, step: str
) -> dict[str, Any]:
    result = await hass.config_entries.options.async_init(entry.entry_id)
    return await hass.config_entries.options.async_configure(
        result["flow_id"], {"next_step_id": step}
    )


class _Validator:
    def __init__(
        self, problem: ConnectionProblem | None = None, version: str = "4.7.1"
    ) -> None:
        self.problem = problem
        self.version = version
        self.args: tuple = ()

    def __call__(self, *args: Any) -> _Validator:
        self.args = args
        return self

    async def async_validate(self) -> str:
        if self.problem:
            raise self.problem
        return self.version


@pytest.mark.parametrize(
    ("problem", "error"),
    [
        (ConnectionProblem("invalid_auth"), "invalid_auth"),
        (ConnectionProblem("invalid_url"), "invalid_url"),
        (ConnectionProblem("cannot_connect"), "cannot_connect"),
    ],
)
async def test_tandoor_step_shows_clear_errors(
    hass: HomeAssistant,
    setup_integration: MockConfigEntry,
    problem: ConnectionProblem,
    error: str,
) -> None:
    result = await open_step(hass, setup_integration, "tandoor")
    assert result["step_id"] == "tandoor"
    with patch(
        "custom_components.kroger_restock.config_flow.TandoorClient",
        _Validator(problem),
    ):
        result = await hass.config_entries.options.async_configure(
            result["flow_id"],
            {
                "tandoor_url": "http://db21ed7f-tandoor-recipes",
                "tandoor_token": "tok",
                "tandoor_poll_minutes": 15,
                "tandoor_check_off": True,
            },
        )
    assert result["errors"] == {"base": error}


async def test_tandoor_step_saves_and_keeps_the_token(
    hass: HomeAssistant, setup_integration: MockConfigEntry
) -> None:
    validator = _Validator()
    with patch("custom_components.kroger_restock.config_flow.TandoorClient", validator):
        result = await open_step(hass, setup_integration, "tandoor")
        result = await hass.config_entries.options.async_configure(
            result["flow_id"],
            {
                "tandoor_url": " http://db21ed7f-tandoor-recipes ",
                "tandoor_token": "tok",
                "tandoor_poll_minutes": 30,
                "tandoor_check_off": False,
            },
        )
        assert result["type"] == "create_entry"
        await hass.async_block_till_done()
        assert (
            setup_integration.options["tandoor_url"]
            == "http://db21ed7f-tandoor-recipes"
        )
        assert setup_integration.options["tandoor_token"] == "tok"
        # Editing again with the token field empty keeps the saved token.
        result = await open_step(hass, setup_integration, "tandoor")
        result = await hass.config_entries.options.async_configure(
            result["flow_id"],
            {
                "tandoor_url": "http://db21ed7f-tandoor-recipes",
                "tandoor_poll_minutes": 15,
                "tandoor_check_off": True,
            },
        )
        await hass.async_block_till_done()
    assert setup_integration.options["tandoor_token"] == "tok"
    assert validator.args[2] == "tok"


async def test_tandoor_step_needs_a_token_and_can_disconnect(
    hass: HomeAssistant, setup_integration: MockConfigEntry
) -> None:
    result = await open_step(hass, setup_integration, "tandoor")
    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        {
            "tandoor_url": "http://t",
            "tandoor_poll_minutes": 15,
            "tandoor_check_off": True,
        },
    )
    assert result["errors"] == {"tandoor_token": "token_required"}
    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        {"tandoor_url": "", "tandoor_poll_minutes": 15, "tandoor_check_off": True},
    )
    assert result["type"] == "create_entry"
    await hass.async_block_till_done()
    assert setup_integration.options["tandoor_url"] == ""


async def test_pantry_step(
    hass: HomeAssistant, setup_integration: MockConfigEntry
) -> None:
    result = await open_step(hass, setup_integration, "pantry")
    assert result["step_id"] == "pantry"
    with patch(
        "custom_components.kroger_restock.config_flow.GrocyClient",
        _Validator(ConnectionProblem("invalid_auth")),
    ):
        result = await hass.config_entries.options.async_configure(
            result["flow_id"],
            {
                "grocy_url": "http://a0d7b954-grocy",
                "grocy_api_key": "bad",
                "pantry_check": "ask",
            },
        )
    assert result["errors"] == {"base": "invalid_auth"}
    with patch(
        "custom_components.kroger_restock.config_flow.GrocyClient", _Validator()
    ):
        result = await hass.config_entries.options.async_configure(
            result["flow_id"],
            {
                "grocy_url": "http://a0d7b954-grocy",
                "grocy_api_key": "good",
                "pantry_check": "auto",
            },
        )
    assert result["type"] == "create_entry"
    await hass.async_block_till_done()
    assert setup_integration.options["pantry_check"] == "auto"
    assert setup_integration.options["grocy_api_key"] == "good"


async def test_clients_reject_a_bad_address() -> None:
    from custom_components.kroger_restock.connections import GrocyClient, TandoorClient

    with pytest.raises(ConnectionProblem) as err:
        TandoorClient(None, "db21ed7f-tandoor-recipes", "t")  # type: ignore[arg-type]
    assert err.value.kind == "invalid_url"
    with pytest.raises(ConnectionProblem):
        GrocyClient(None, "ftp://grocy", "k")  # type: ignore[arg-type]


# ---------------------------------------------------------------------------
# The HTTP clients themselves (paths, headers, paging, errors)


async def test_tandoor_client_requests(hass: HomeAssistant, aioclient_mock) -> None:
    from homeassistant.helpers.aiohttp_client import async_get_clientsession

    from custom_components.kroger_restock.connections import TandoorClient

    base = "http://db21ed7f-tandoor-recipes"
    aioclient_mock.get(
        f"{base}/api/shopping-list-entry/?page=1&page_size=100",
        json={
            "count": 2,
            "next": f"{base}/api/shopping-list-entry/?page=2",
            "results": [{"id": 1}],
        },
    )
    aioclient_mock.get(
        f"{base}/api/shopping-list-entry/?page=2&page_size=100",
        json={"count": 2, "next": None, "results": [{"id": 2}]},
    )
    aioclient_mock.patch(
        f"{base}/api/shopping-list-entry/7/", json={"id": 7, "checked": True}
    )
    aioclient_mock.get(f"{base}/api/food/5/", json={"id": 5, "ignore_shopping": True})
    client = TandoorClient(async_get_clientsession(hass), base + "/", "tok")
    assert [e["id"] for e in await client.async_entries()] == [1, 2]
    await client.async_check_off(7)
    assert (await client.async_food(5))["ignore_shopping"] is True
    method, _url, data, headers = aioclient_mock.mock_calls[2]
    assert method == "PATCH"
    assert data == {"checked": True}
    assert headers["Authorization"] == "Bearer tok"


async def test_grocy_client_requests_and_errors(
    hass: HomeAssistant, aioclient_mock
) -> None:
    from homeassistant.helpers.aiohttp_client import async_get_clientsession

    from custom_components.kroger_restock.connections import GrocyClient

    base = "http://a0d7b954-grocy"
    aioclient_mock.get(
        f"{base}/api/system/info",
        json={"grocy_version": {"Version": "4.7.1", "ReleaseDate": "2026-09-04"}},
    )
    aioclient_mock.get(f"{base}/api/stock/products/3/entries", json=[{"amount": 2}])
    client = GrocyClient(async_get_clientsession(hass), base, "key")
    assert await client.async_validate() == "4.7.1"
    assert await client.async_entries(3) == [{"amount": 2}]
    assert aioclient_mock.mock_calls[0][3]["GROCY-API-KEY"] == "key"
    assert all(call[0] == "GET" for call in aioclient_mock.mock_calls)  # read-only

    aioclient_mock.clear_requests()
    aioclient_mock.get(f"{base}/api/system/info", status=401)
    with pytest.raises(ConnectionProblem) as err:
        await client.async_validate()
    assert err.value.kind == "invalid_auth"
    aioclient_mock.clear_requests()
    aioclient_mock.get(f"{base}/api/system/info", text="<html>Not Grocy</html>")
    with pytest.raises(ConnectionProblem) as err:
        await client.async_validate()
    assert err.value.kind == "invalid_url"


# ---------------------------------------------------------------------------
# Already in the cart (v0.18.1)

RECENT = "sensor.kroger_test_store_recently_scanned"
EGGS_ID = "0000000000201"


def pantry_off(hass: HomeAssistant, entry: MockConfigEntry) -> None:
    hass.config_entries.async_update_entry(
        entry, options={**entry.options, "pantry_check": "off"}
    )


async def scan(hass: HomeAssistant, product_id: str) -> dict[str, Any]:
    return await call(hass, "scan_upc", product_id=product_id)


async def order_placed(entry: MockConfigEntry) -> None:
    from .test_order_email import CONFIRMED_TEXT, SUBJECTS

    with patch(
        "custom_components.kroger_restock.orders.OrderWatcher.async_check_order_stock"
    ):
        await entry.runtime_data.orders.async_process_email(
            subject=SUBJECTS["confirmed"],
            text=CONFIRMED_TEXT,
            received=dt_util.utcnow(),
            keys=["placed-1"],
        )


async def test_scanned_product_in_cart_is_not_added_again_and_asks(
    hass: HomeAssistant,
    connected: MockConfigEntry,
    tandoor: FakeTandoor,
    fake_api: FakeKrogerApi,
) -> None:
    kroger_products(fake_api)
    pantry_off(hass, connected)
    await scan(hass, EGGS_ID)
    assert fake_api.cart_lines == [(EGGS_ID, 1)]
    tandoor.add(2, "Eggs", 3, recipe="Quiche")
    counts = await run_import(hass)
    await hass.async_block_till_done()
    assert fake_api.cart_lines == [(EGGS_ID, 1)]  # nothing added
    assert counts["waiting"] == 1 and counts["ordered"] == 0
    rows = [i for i in items(connected) if i.product_id == EGGS_ID]
    assert len(rows) == 1  # merged into the scanned row, no second row
    row = rows[0]
    assert row.quantity == 1
    assert row.tandoor is None  # entries wait with the question
    assert row.cart_duplicate["quantity"] == 1
    assert row.cart_duplicate["food_name"] == "Eggs"
    assert hass.states.get(DECISIONS).state == "1"
    assert hass.states.get(DECISIONS).attributes["already_in_cart"] == 1
    recent = hass.states.get(RECENT).attributes
    top = recent["items"][0]
    assert top["item_id"] == row.id
    assert top["result"] == "already_in_cart"
    assert top["already_in_cart"]["text"] == "Already in cart (added today by scan)"
    assert top["already_in_cart"]["note"] == "3 · Quiche"
    assert [r["item_id"] for r in recent["needs_fix"]] == [row.id]  # Fix walk
    # Re-polls never add it again.
    await run_import(hass)
    assert fake_api.cart_lines == [(EGGS_ID, 1)]
    assert row.cart_duplicate["quantity"] == 1


async def test_earlier_import_in_cart_is_not_added_again(
    hass: HomeAssistant,
    connected: MockConfigEntry,
    tandoor: FakeTandoor,
    fake_api: FakeKrogerApi,
) -> None:
    kroger_products(fake_api)
    pantry_off(hass, connected)
    tandoor.add(2, "Eggs", 3)
    await run_import(hass)
    assert fake_api.cart_lines == [(EGGS_ID, 1)]
    eggs = by_name(connected, "Eggs")
    tandoor.add(2, "Eggs", 6, recipe="Cake")  # a new entry for the same food
    await run_import(hass)
    await run_import(hass)
    assert fake_api.cart_lines == [(EGGS_ID, 1)]
    assert [i for i in items(connected) if i.tandoor] == [eggs]
    assert len(eggs.tandoor["entries"]) == 1  # the new entry only waits
    assert eggs.cart_duplicate["entries"][0]["amount"] == 6
    assert connected.runtime_data.coordinator.cart_duplicate_text(eggs) == (
        "Already in cart (added today by Tandoor)"
    )
    await hass.async_block_till_done()
    assert hass.states.get(DECISIONS).state == "1"
    await call(hass, "already_in_cart_decision", item_id=eggs.id, decision="add_more")
    assert fake_api.cart_lines == [(EGGS_ID, 1), (EGGS_ID, 1)]
    assert [e["amount"] for e in eggs.tandoor["entries"]] == [3, 6]
    assert eggs.tandoor["note"] == "3; 6 · Cake"


async def test_already_in_cart_text_names_the_day_and_how(
    hass: HomeAssistant, connected: MockConfigEntry, fake_api: FakeKrogerApi
) -> None:
    coordinator = connected.runtime_data.coordinator
    item = ListItem(
        name="Milk",
        status=ItemStatus.IN_CART,
        source=ItemSource.CARD,
        pushed_quantity=1,
    )
    now = dt_util.now()
    for days, label in (
        (0, "today"),
        (1, "yesterday"),
        (3, f"{now - timedelta(days=3):%a}"),
        (10, f"{now - timedelta(days=10):%b} {(now - timedelta(days=10)).day}"),
    ):
        item.cart_pushed_at = dt_util.utcnow() - timedelta(days=days)
        assert coordinator.cart_duplicate_text(item) == (
            f"Already in cart (added {label} by hand)"
        )
    # The same product by UPC counts too.
    item.upc = "0000000000999"
    coordinator.data.items.append(item)
    assert coordinator.cart_record_match(upc="0000000000999") is item


async def test_add_more_adds_the_shortfall_and_checks_off_on_receipt(
    hass: HomeAssistant,
    connected: MockConfigEntry,
    tandoor: FakeTandoor,
    grocy: FakeGrocy,
    fake_api: FakeKrogerApi,
) -> None:
    kroger_products(fake_api)
    flour_in_grocy(grocy, have=0.5)  # short 2.5 lb -> 2 bags
    connected.runtime_data.coordinator.data.tandoor["food_matches"] = {
        "1": "0000000000101"
    }
    await scan(hass, "0000000000101")
    entry_id = tandoor.add(1, "Flour", 12, "cups", "Bread")
    await run_import(hass)
    row = next(i for i in items(connected) if i.product_id == "0000000000101")
    assert row.cart_duplicate["quantity"] == 2
    assert fake_api.cart_lines == [("0000000000101", 1)]
    result = await call(
        hass, "already_in_cart_decision", item_id=row.id, decision="add_more"
    )
    assert result["result"] == "added" and result["added"] == 2
    assert fake_api.cart_lines == [("0000000000101", 1), ("0000000000101", 2)]
    assert row.quantity == 3 and row.cart_duplicate is None
    assert [e["id"] for e in row.tandoor["entries"]] == [entry_id]
    await hass.async_block_till_done()
    assert hass.states.get(DECISIONS).state == "0"
    await connected.runtime_data.coordinator.async_mark_cart_received()
    await hass.async_block_till_done()
    assert tandoor.checked == [entry_id]


async def test_add_more_with_unknown_shortfall_adds_one(
    hass: HomeAssistant,
    connected: MockConfigEntry,
    tandoor: FakeTandoor,
    fake_api: FakeKrogerApi,
) -> None:
    kroger_products(fake_api)
    pantry_off(hass, connected)
    await scan(hass, "0000000000301")
    tandoor.add(3, "Butter", 2, "sticks")  # sticks vs 16 oz: can't be compared
    await run_import(hass)
    row = next(i for i in items(connected) if i.product_id == "0000000000301")
    assert row.cart_duplicate["quantity"] == 1
    await call(hass, "already_in_cart_decision", item_id=row.id, decision="add_more")
    assert fake_api.cart_lines == [("0000000000301", 1), ("0000000000301", 1)]


async def test_skip_leaves_tandoor_unchecked(
    hass: HomeAssistant,
    connected: MockConfigEntry,
    tandoor: FakeTandoor,
    fake_api: FakeKrogerApi,
) -> None:
    kroger_products(fake_api)
    pantry_off(hass, connected)
    await scan(hass, EGGS_ID)
    tandoor.add(2, "Eggs", 3)
    await run_import(hass)
    row = next(i for i in items(connected) if i.product_id == EGGS_ID)
    result = await call(
        hass, "already_in_cart_decision", item_id=row.id, decision="skip"
    )
    assert result["result"] == "skipped"
    assert row.cart_duplicate is None and row.tandoor is None
    assert row.status is ItemStatus.IN_CART  # the scanned row is untouched
    await run_import(hass)  # handled: not imported again
    assert fake_api.cart_lines == [(EGGS_ID, 1)]
    await hass.async_block_till_done()
    assert hass.states.get(DECISIONS).state == "0"
    await connected.runtime_data.coordinator.async_mark_cart_received()
    await hass.async_block_till_done()
    assert tandoor.checked == []
    with pytest.raises(ServiceValidationError):
        await call(hass, "already_in_cart_decision", item_id=row.id, decision="skip")


async def test_order_placed_email_resets_the_cart_record(
    hass: HomeAssistant,
    connected: MockConfigEntry,
    tandoor: FakeTandoor,
    fake_api: FakeKrogerApi,
) -> None:
    kroger_products(fake_api)
    pantry_off(hass, connected)
    coordinator = connected.runtime_data.coordinator
    await scan(hass, EGGS_ID)
    scanned = next(i for i in items(connected) if i.product_id == EGGS_ID)
    assert coordinator.in_cart_record(scanned)
    await order_placed(connected)
    assert not coordinator.in_cart_record(scanned)  # that cart is an order now
    tandoor.add(2, "Eggs", 3)
    counts = await run_import(hass)
    assert counts["ordered"] == 1
    assert fake_api.cart_lines == [(EGGS_ID, 1), (EGGS_ID, 1)]
    eggs = by_name(connected, "Eggs")
    assert eggs is not scanned and eggs.cart_duplicate is None
    assert scanned.cart_duplicate is None
    # The new cart has its own record again.
    tandoor.add(2, "Eggs", 2)
    await run_import(hass)
    assert fake_api.cart_lines == [(EGGS_ID, 1), (EGGS_ID, 1)]
    assert eggs.cart_duplicate is not None


async def test_add_more_after_the_order_was_placed_starts_a_new_row(
    hass: HomeAssistant,
    connected: MockConfigEntry,
    tandoor: FakeTandoor,
    fake_api: FakeKrogerApi,
) -> None:
    kroger_products(fake_api)
    pantry_off(hass, connected)
    await scan(hass, EGGS_ID)
    tandoor.add(2, "Eggs", 3)
    await run_import(hass)
    row = next(i for i in items(connected) if i.product_id == EGGS_ID)
    await order_placed(connected)
    assert row.cart_duplicate is not None  # still waits for a decision
    assert connected.runtime_data.coordinator.cart_duplicate_text(row) == (
        "In your last order (added today by scan)"
    )
    result = await call(
        hass, "already_in_cart_decision", item_id=row.id, decision="add_more"
    )
    assert result["item_id"] != row.id
    new = by_name(connected, "Eggs")
    assert new.status is ItemStatus.IN_CART and new.quantity == 1
    assert row.quantity == 1 and row.tandoor is None
    assert fake_api.cart_lines == [(EGGS_ID, 1), (EGGS_ID, 1)]


async def test_automatic_mode_still_asks(
    hass: HomeAssistant,
    connected: MockConfigEntry,
    tandoor: FakeTandoor,
    grocy: FakeGrocy,
    fake_api: FakeKrogerApi,
) -> None:
    kroger_products(fake_api)
    coordinator = connected.runtime_data.coordinator
    coordinator.data.purchase_tally = {
        "0000000000102": {"count": 3, "first": "2026-06-01", "last": "2026-10-12"}
    }
    hass.config_entries.async_update_entry(
        connected, options={**connected.options, "pantry_check": "auto"}
    )
    grocy.product(10, "Flour", stock_qu=1)  # empty pantry
    await scan(hass, "0000000000102")
    tandoor.add(1, "Flour", 2, "lb")
    await run_import(hass)
    assert fake_api.cart_lines == [("0000000000102", 1)]
    row = next(i for i in items(connected) if i.product_id == "0000000000102")
    assert row.cart_duplicate is not None
    assert len([i for i in items(connected) if i.product_id == "0000000000102"]) == 1


async def test_tandoor_item_merges_into_a_waiting_scanned_row(
    hass: HomeAssistant,
    connected: MockConfigEntry,
    tandoor: FakeTandoor,
    fake_api: FakeKrogerApi,
) -> None:
    kroger_products(fake_api)
    pantry_off(hass, connected)
    fake_api.set_stock(EGGS_ID, "TEMPORARILY_OUT_OF_STOCK")
    await scan(hass, EGGS_ID)
    scanned = next(i for i in items(connected) if i.product_id == EGGS_ID)
    assert scanned.status is ItemStatus.WAITING
    entry_id = tandoor.add(2, "Eggs", 3)
    await run_import(hass)
    rows = [i for i in items(connected) if i.product_id == EGGS_ID]
    assert rows == [scanned]  # one row
    assert scanned.quantity == 2
    assert scanned.cart_duplicate is None  # not in the cart: no question
    assert [e["id"] for e in scanned.tandoor["entries"]] == [entry_id]
    assert fake_api.cart_lines == []


async def test_choosing_a_product_already_in_the_cart_asks(
    hass: HomeAssistant,
    connected: MockConfigEntry,
    tandoor: FakeTandoor,
    fake_api: FakeKrogerApi,
) -> None:
    kroger_products(fake_api)
    pantry_off(hass, connected)
    await scan(hass, "0000000000101")
    tandoor.add(1, "Flour", 1, "lb")
    await run_import(hass)
    flour = by_name(connected, "Flour")
    assert flour.status is ItemStatus.NEEDS_REVIEW
    result = await call(
        hass, "resolve_item", item_id=flour.id, product_id="0000000000101"
    )
    assert result["result"] == "already_in_cart"
    assert result["message"] == "Already in cart (added today by scan)"
    assert fake_api.cart_lines == [("0000000000101", 1)]
    assert all(i.id != flour.id for i in items(connected))
    row = next(i for i in items(connected) if i.product_id == "0000000000101")
    assert row.cart_duplicate["food_name"] == "Flour"


async def test_missed_confirmation_resets_on_the_receipt(
    hass: HomeAssistant, connected: MockConfigEntry, fake_api: FakeKrogerApi
) -> None:
    from custom_components.kroger_restock.store import KrogerOrder

    kroger_products(fake_api)
    coordinator = connected.runtime_data.coordinator
    await scan(hass, EGGS_ID)
    row = next(i for i in items(connected) if i.product_id == EGGS_ID)
    now = dt_util.utcnow()
    coordinator.data.orders = [
        KrogerOrder(
            order_number="1", status="completed", updated_at=now, completed_at=now
        )
    ]
    assert not coordinator.in_cart_record(row)


async def test_unconfirmed_push_counts_as_in_the_cart(
    hass: HomeAssistant,
    connected: MockConfigEntry,
    tandoor: FakeTandoor,
    fake_api: FakeKrogerApi,
) -> None:
    kroger_products(fake_api)
    pantry_off(hass, connected)
    coordinator = connected.runtime_data.coordinator
    await scan(hass, EGGS_ID)
    row = next(i for i in items(connected) if i.product_id == EGGS_ID)
    await order_placed(connected)
    # A new push after the order got no answer: pending, not yet confirmed.
    row.status, row.pending_push, row.pushed_quantity = ItemStatus.CHECK_CART, 1, 0
    row.cart_pushed_at = None
    assert coordinator.in_cart_record(row)
    tandoor.add(2, "Eggs", 3)
    await run_import(hass)
    assert fake_api.cart_lines == [(EGGS_ID, 1)]
    assert row.cart_duplicate is not None
    # Add more on a row whose push isn't confirmed: added, not in the cart yet.
    result = await call(
        hass, "already_in_cart_decision", item_id=row.id, decision="add_more"
    )
    assert result["result"] == "added" and result["pushed"] is False
    assert fake_api.cart_lines == [(EGGS_ID, 1)]


async def test_removing_a_row_with_a_question_lets_the_entries_come_back(
    hass: HomeAssistant,
    connected: MockConfigEntry,
    tandoor: FakeTandoor,
    fake_api: FakeKrogerApi,
) -> None:
    kroger_products(fake_api)
    pantry_off(hass, connected)
    await scan(hass, EGGS_ID)
    entry_id = tandoor.add(2, "Eggs", 3)
    await run_import(hass)
    row = next(i for i in items(connected) if i.product_id == EGGS_ID)
    assert row.cart_duplicate is not None
    await connected.runtime_data.coordinator.async_delete([row.id])
    await run_import(hass)  # imported again, and nothing in the cart now
    eggs = by_name(connected, "Eggs")
    assert [e["id"] for e in eggs.tandoor["entries"]] == [entry_id]
    assert eggs.status is ItemStatus.IN_CART


async def test_add_more_after_the_order_joins_the_new_cart_row(
    hass: HomeAssistant,
    connected: MockConfigEntry,
    tandoor: FakeTandoor,
    fake_api: FakeKrogerApi,
) -> None:
    kroger_products(fake_api)
    pantry_off(hass, connected)
    await scan(hass, EGGS_ID)
    tandoor.add(2, "Eggs", 3)
    await run_import(hass)
    old = next(i for i in items(connected) if i.product_id == EGGS_ID)
    await order_placed(connected)
    # Eggs scanned again into the new cart: a separate row (new cycle).
    new = ListItem(
        name="Large Eggs",
        status=ItemStatus.IN_CART,
        source=ItemSource.SCAN,
        product_id=EGGS_ID,
        upc=EGGS_ID,
        pushed_quantity=1,
        cart_pushed_at=dt_util.utcnow(),
    )
    connected.runtime_data.coordinator.data.items.append(new)
    result = await call(
        hass, "already_in_cart_decision", item_id=old.id, decision="add_more"
    )
    assert result["item_id"] == new.id
    assert new.quantity == 2
    assert len([i for i in items(connected) if i.product_id == EGGS_ID]) == 2


# ---------------------------------------------------------------------------
# v0.18.2: unlinked foods, cleaned names, previews, bulk order

NOT_IN_PANTRY = "Not in pantry (no pantry item)"


@pytest.mark.parametrize(
    ("raw", "clean"),
    [
        ("Velveeta cheese, cut in chunks", "Velveeta cheese"),
        ("2 large eggs, beaten", "eggs"),
        ("Butter, softened", "Butter"),
        ("1 1/2 cups all-purpose flour", "all-purpose flour"),
        ("fresh basil, chopped", "basil"),
        ("medium onion (diced)", "onion"),
        ("salt to taste", "salt"),
        ("Eggs", "Eggs"),
        ("finely minced", "finely minced"),  # nothing left: keep the original
    ],
)
def test_food_names_are_cleaned(raw: str, clean: str) -> None:
    assert clean_food_name(raw) == clean


async def test_empty_grocy_catalog_goes_straight_to_kroger(
    hass: HomeAssistant,
    connected: MockConfigEntry,
    tandoor: FakeTandoor,
    grocy: FakeGrocy,
    fake_api: FakeKrogerApi,
) -> None:
    kroger_products(fake_api)
    assert grocy.products == []  # Pantry Hub hasn't filled Grocy yet
    tandoor.add(2, "Eggs", 3)
    tandoor.add(3, "Butter, softened", 1, "lb")
    tandoor.add(1, "Flour", 2, "cups")
    counts = await run_import(hass)
    await hass.async_block_till_done()
    assert not [i for i in items(connected) if i.status is ItemStatus.LINK_PANTRY]
    eggs = by_name(connected, "Eggs")
    butter = by_name(connected, "Butter, softened")
    assert eggs.status is ItemStatus.IN_CART
    assert butter.status is ItemStatus.IN_CART
    assert butter.name == "Salted Butter"  # searched as "Butter"
    assert "Butter" in fake_api.search_calls
    for item in (eggs, butter):
        assert item.tandoor["pantry"]["text"] == NOT_IN_PANTRY
        assert item.tandoor["pantry"]["state"] == "not_in_pantry"
    # Flour has two Kroger results and no history: a product choice, not a
    # pantry wait.
    assert by_name(connected, "Flour").status is ItemStatus.NEEDS_REVIEW
    assert counts == {"imported": 3, "in_pantry": 0, "ordered": 2, "waiting": 1}
    row = next(
        r
        for r in hass.states.get(RECENT).attributes["items"]
        if r["item_id"] == butter.id
    )
    assert row["tandoor"]["pantry"] == NOT_IN_PANTRY
    assert row["tandoor"]["search"] == "Butter"
    assert row["tandoor"]["note"].startswith("Butter, softened · ")


async def test_one_confident_candidate_links_for_this_import_only(
    hass: HomeAssistant,
    connected: MockConfigEntry,
    tandoor: FakeTandoor,
    grocy: FakeGrocy,
    fake_api: FakeKrogerApi,
) -> None:
    velveeta = make_product("0000000000401", "Velveeta Original Cheese", size="16 oz")
    fake_api.add(velveeta)
    fake_api.search_results["velveeta cheese"] = [velveeta]
    grocy.product(40, "Velveeta Cheese Loaf", stock_qu=3)  # stock 0
    tandoor.add(4, "Velveeta cheese, cut in chunks", 8, "oz")
    await run_import(hass)
    item = by_name(connected, "Velveeta cheese, cut in chunks")
    assert item.tandoor["pantry"]["text"].startswith("Pantry: Velveeta Cheese Loaf · ")
    assert item.tandoor["pantry"]["link"] == "auto"
    assert item.status is ItemStatus.IN_CART
    assert "food_links" not in connected.runtime_data.coordinator.data.tandoor


async def test_several_candidates_wait_with_a_kroger_recommendation(
    hass: HomeAssistant,
    connected: MockConfigEntry,
    tandoor: FakeTandoor,
    grocy: FakeGrocy,
    fake_api: FakeKrogerApi,
) -> None:
    kroger_products(fake_api)
    connected.runtime_data.coordinator.data.purchase_tally = {
        "0000000000102": {"count": 4, "first": "2026-06-01", "last": "2026-10-12"}
    }
    grocy.product(10, "Bread Flour")
    grocy.product(11, "Cake Flour")
    tandoor.add(1, "Flour", 2, "cups")
    await run_import(hass)
    await hass.async_block_till_done()
    flour = by_name(connected, "Flour")
    assert flour.status is ItemStatus.LINK_PANTRY
    assert flour.tandoor["kroger"] == {
        "product_id": "0000000000102",
        "name": "Gold Medal All Purpose Flour",
        "reason": "Bought 4× · last Oct 12",
    }
    attrs = hass.states.get(RECENT).attributes
    assert attrs["not_in_pantry_count"] == 1
    row = next(r for r in attrs["items"] if r["item_id"] == flour.id)
    assert row["tandoor"]["kroger"]["name"] == "Gold Medal All Purpose Flour"
    assert fake_api.cart_calls == []


async def test_bulk_order_of_not_in_pantry_items(
    hass: HomeAssistant,
    connected: MockConfigEntry,
    tandoor: FakeTandoor,
    grocy: FakeGrocy,
    fake_api: FakeKrogerApi,
) -> None:
    kroger_products(fake_api)
    grocy.product(10, "Bread Flour")
    grocy.product(11, "Cake Flour")
    grocy.product(30, "Duck Eggs")
    grocy.product(31, "Quail Eggs")
    tandoor.add(1, "Flour", 2, "cups")
    tandoor.add(2, "Eggs", 3)
    await run_import(hass)
    assert {i.status for i in items(connected) if i.tandoor} == {ItemStatus.LINK_PANTRY}
    result = await call(hass, "order_not_in_pantry")
    assert result["count"] == 2
    assert result["ordered"] == 1 and result["waiting"] == 1
    assert by_name(connected, "Eggs").status is ItemStatus.IN_CART
    assert by_name(connected, "Flour").status is ItemStatus.NEEDS_REVIEW
    assert (await call(hass, "order_not_in_pantry"))["count"] == 0


async def test_linking_a_not_in_pantry_item_later_is_remembered(
    hass: HomeAssistant,
    connected: MockConfigEntry,
    tandoor: FakeTandoor,
    grocy: FakeGrocy,
    fake_api: FakeKrogerApi,
) -> None:
    kroger_products(fake_api)
    tandoor.add(2, "Eggs", 3)
    await run_import(hass)
    eggs = by_name(connected, "Eggs")
    assert eggs.status is ItemStatus.IN_CART
    grocy.product(30, "Farm Fresh Eggs", stock_qu=3)
    result = await call(hass, "link_pantry", item_id=eggs.id, grocy_product_id=30)
    assert result["result"] == "linked"
    assert eggs.status is ItemStatus.IN_CART  # nothing else changes
    assert eggs.tandoor["pantry"]["text"] == "Pantry: Farm Fresh Eggs"
    data = connected.runtime_data.coordinator.data.tandoor
    assert data["food_links"] == {"2": 30}
    assert len(fake_api.cart_lines) == 1


# ---------------------------------------------------------------------------
# v0.18.2: how much to order


@pytest.mark.parametrize(
    ("need", "size", "count", "text", "comparable"),
    [
        (
            [(6, "cups")],
            "Half Gallon",
            1,
            "Need 6 cups (Broccoli Cheese Soup) · Kroger: Half Gallon = 8 cups → order 1",
            True,
        ),
        (
            [(3, "lb")],
            "16 oz",
            3,
            "Need 3 lb (Broccoli Cheese Soup) · Kroger: 16 oz = 1 lb → order 3",
            True,
        ),
        (
            [(2, "")],
            "12 ct",
            1,
            "Need 2 (Broccoli Cheese Soup) · Kroger: 12 ct = 12 → order 1",
            True,
        ),
        ([(2, "cups")], "1 lb", 1, "Can't compare 2 cups with 1 lb — suggest 1", False),
        (
            [(2, "sticks")],
            "16 oz",
            1,
            "Need 2 sticks (Broccoli Cheese Soup) · Kroger: 16 oz = 4 sticks → order 1",
            True,
        ),
        (
            [(6, "sticks")],
            "1 lb",
            2,
            "Need 6 sticks (Broccoli Cheese Soup) · Kroger: 1 lb = 4 sticks → order 2",
            True,
        ),
        (
            [(2, "cups")],
            None,
            1,
            "Can't compare 2 cups with the package size — suggest 1",
            False,
        ),
    ],
)
def test_order_line(
    need: list, size: str | None, count: int, text: str, comparable: bool
) -> None:
    from custom_components.kroger_restock.pantry import (
        Decision,
        food_conversions,
        order_line,
    )

    line = order_line(
        Decision("order", recipe_need=need),
        size,
        ["Broccoli Cheese Soup"],
        food_conversions("Butter"),  # sticks only mean something for butter
    )
    assert (line.count, line.text, line.comparable) == (count, text, comparable)


def test_sticks_only_for_butter() -> None:
    from custom_components.kroger_restock.pantry import (
        Decision,
        food_conversions,
        order_line,
    )

    need = Decision("order", recipe_need=[(2, "sticks")])
    assert food_conversions("Margarine") and food_conversions("unsalted butter")
    assert food_conversions("Peanut butter") == []
    assert not order_line(
        need, "16 oz", food=food_conversions("Peanut butter")
    ).comparable
    # A stick is weight: never compared with a volume.
    assert not order_line(need, "1 qt", food=food_conversions("Butter")).comparable


def test_order_line_with_pantry_stock() -> None:
    from custom_components.kroger_restock.pantry import (
        Decision,
        order_line,
    )

    decision = Decision("order", needed=6, shortfall=4, stock_unit="cup")
    line = order_line(decision, "Half Gallon")
    assert line.text == "Have 2 cups · need 6 cups · short 4 cups → order 1"
    factor = Decision(
        "order", packages=2, from_factor=True, needed=3, shortfall=2.5, stock_unit="lb"
    )
    assert order_line(factor, "16 oz").count == 2  # Grocy's purchase factor wins


def flour_sizes(fake_api: FakeKrogerApi) -> None:
    five = make_product("0000000000101", "Kroger All Purpose Flour", size="5 lb")
    two = make_product("0000000000102", "Gold Medal Flour", size="2 lb")
    fake_api.add(five)
    fake_api.add(two)
    fake_api.search_results["flour"] = [five, two]


async def test_row_shows_the_order_line_and_product_change_recomputes(
    hass: HomeAssistant,
    connected: MockConfigEntry,
    tandoor: FakeTandoor,
    fake_api: FakeKrogerApi,
) -> None:
    flour_sizes(fake_api)
    pantry_off(hass, connected)
    tandoor.add(1, "Flour", 6, "lb", "Bread")
    await run_import(hass)
    flour = by_name(connected, "Flour")
    assert flour.status is ItemStatus.NEEDS_REVIEW
    assert flour.tandoor["order"]["line"] == "Need 6 lb (Bread)"
    # Stepper set against the 5 lb bag, then another product is chosen:
    # the count is worked out again for the 2 lb bag.
    flour.tandoor["order"]["product_id"] = "0000000000101"
    await call(hass, "set_quantity", item_id=flour.id, quantity=7)
    await call(hass, "resolve_item", item_id=flour.id, product_id="0000000000102")
    assert flour.quantity == 3
    assert flour.tandoor["order"]["line"] == (
        "Need 6 lb (Bread) · Kroger: 2 lb = 2 lb → order 3"
    )
    assert fake_api.cart_lines == [("0000000000102", 3)]
    await hass.async_block_till_done()
    row = next(
        r
        for r in hass.states.get(RECENT).attributes["items"]
        if r["item_id"] == flour.id
    )
    assert row["tandoor"]["order"] is None  # in the cart: no longer editable


async def test_stepper_overrides_the_computed_count(
    hass: HomeAssistant,
    connected: MockConfigEntry,
    tandoor: FakeTandoor,
    fake_api: FakeKrogerApi,
) -> None:
    flour_sizes(fake_api)
    pantry_off(hass, connected)
    tandoor.add(1, "Flour", 6, "lb")
    await run_import(hass)
    flour = by_name(connected, "Flour")
    # Row stepper before any product is chosen: kept for the first pick.
    await call(hass, "set_quantity", item_id=flour.id, quantity=1)
    await call(hass, "resolve_item", item_id=flour.id, product_id="0000000000101")
    assert fake_api.cart_lines == [("0000000000101", 1)]
    # The Choose sheet's stepper sends a quantity with the pick.
    tandoor.add(9, "Flour", 6, "lb")  # another food, same products
    tandoor.foods[9]["name"] = "Flour"
    await run_import(hass)
    other = next(i for i in items(connected) if i.tandoor and i.tandoor["food_id"] == 9)
    await call(
        hass, "resolve_item", item_id=other.id, product_id="0000000000102", quantity=5
    )
    assert fake_api.cart_lines[-1] == ("0000000000102", 5)


def broth(fake_api: FakeKrogerApi) -> None:
    carton = make_product("0000000000501", "Chicken Broth", size="32 oz")
    fake_api.add(carton)
    fake_api.search_results["chicken broth"] = [carton]


async def test_cant_compare_waits_in_ask_mode_and_stepper_sets_it(
    hass: HomeAssistant,
    connected: MockConfigEntry,
    tandoor: FakeTandoor,
    fake_api: FakeKrogerApi,
) -> None:
    broth(fake_api)
    tandoor.add(5, "Chicken broth", 2, "cups")  # cups vs a 32 oz (weight) carton
    await run_import(hass)
    item = by_name(connected, "Chicken broth")
    assert item.status is ItemStatus.CONFIRM_QUANTITY
    assert (
        item.tandoor["order"]["line"] == "Can't compare 2 cups with 32 oz — suggest 1"
    )
    await hass.async_block_till_done()
    assert hass.states.get(DECISIONS).attributes["confirm_quantity"] == 1
    await call(hass, "set_quantity", item_id=item.id, quantity=2)
    assert item.status is ItemStatus.CONFIRM_QUANTITY  # still waits
    await call(hass, "confirm_quantity", item_id=item.id)
    assert fake_api.cart_lines == [("0000000000501", 2)]


async def test_cant_compare_goes_through_in_automatic_mode(
    hass: HomeAssistant,
    connected: MockConfigEntry,
    tandoor: FakeTandoor,
    fake_api: FakeKrogerApi,
) -> None:
    broth(fake_api)
    hass.config_entries.async_update_entry(
        connected, options={**connected.options, "pantry_check": "auto"}
    )
    tandoor.add(5, "Chicken broth", 2, "cups")
    await run_import(hass)
    assert by_name(connected, "Chicken broth").status is ItemStatus.IN_CART
    assert fake_api.cart_lines == [("0000000000501", 1)]


# ---------------------------------------------------------------------------
# v0.18.2: picker with quantities and several products per ingredient

HALF_GALLON = "0000000000601"
QUART = "0000000000602"


def milk(fake_api: FakeKrogerApi) -> None:
    half = make_product(HALF_GALLON, "Kroger 2% Milk", size="Half Gallon")
    quart = make_product(QUART, "Kroger 2% Milk Quart", size="1 qt")
    fake_api.add(half)
    fake_api.add(quart)
    fake_api.search_results["milk"] = [half, quart]


async def milk_item(hass: HomeAssistant, entry: MockConfigEntry, tandoor, cups: float):  # type: ignore[no-untyped-def]
    tandoor.add(7, "Milk", cups, "cups", "Soup")
    await run_import(hass)
    return next(
        i
        for i in items(entry)
        if i.tandoor
        and i.tandoor["food_id"] == 7
        and i.status is ItemStatus.NEEDS_REVIEW
    )


async def test_pick_two_of_one_product_for_a_scanned_item(
    hass: HomeAssistant, connected: MockConfigEntry, fake_api: FakeKrogerApi
) -> None:
    milk(fake_api)
    result = await call(hass, "add_item", name="milk")
    assert result["result"] == "needs_review"
    await call(
        hass,
        "choose_products",
        item_id=result["item_id"],
        picks=[
            {"product_id": QUART, "quantity": 2},
            {"product_id": HALF_GALLON, "quantity": 0},
        ],
    )
    assert fake_api.cart_lines == [(QUART, 2)]


async def test_two_sizes_reach_the_cart_grouped_under_the_ingredient(
    hass: HomeAssistant,
    connected: MockConfigEntry,
    tandoor: FakeTandoor,
    fake_api: FakeKrogerApi,
) -> None:
    milk(fake_api)
    pantry_off(hass, connected)
    item = await milk_item(hass, connected, tandoor, 10)
    await hass.async_block_till_done()
    row = next(
        r
        for r in hass.states.get(RECENT).attributes["items"]
        if r["item_id"] == item.id
    )
    # The picker's running total: need and one package in the need's unit.
    assert row["tandoor"]["need"]["text"] == "10 cups"
    assert {c["product_id"]: c["per_package"] for c in row["candidates"]} == {
        HALF_GALLON: 8.0,
        QUART: 4.0,
    }
    result = await call(
        hass,
        "choose_products",
        item_id=item.id,
        picks=[
            {"product_id": HALF_GALLON, "quantity": 1},
            {"product_id": QUART, "quantity": 1},
        ],
    )
    assert result["result"] == "chosen" and len(result["lines"]) == 2
    assert sorted(fake_api.cart_lines) == [(HALF_GALLON, 1), (QUART, 1)]
    line = next(i for i in items(connected) if i.product_id == QUART)
    assert line.group == item.id
    await hass.async_block_till_done()
    attrs = hass.states.get(RECENT).attributes
    assert all(
        r["item_id"] != line.id for r in attrs["items"]
    )  # nested, not its own row
    row = next(r for r in attrs["items"] if r["item_id"] == item.id)
    assert [(ln["name"], ln["size"], ln["quantity"]) for ln in row["lines"]] == [
        ("Kroger 2% Milk", "Half Gallon", 1),
        ("Kroger 2% Milk Quart", "1 qt", 1),
    ]
    # Each line counts in the cart tally.
    tally = connected.runtime_data.coordinator.data.cart_tally
    assert tally[HALF_GALLON] == 1 and tally[QUART] == 1


async def test_remembered_combination_is_scaled_to_the_new_need(
    hass: HomeAssistant,
    connected: MockConfigEntry,
    tandoor: FakeTandoor,
    fake_api: FakeKrogerApi,
) -> None:
    milk(fake_api)
    pantry_off(hass, connected)
    item = await milk_item(hass, connected, tandoor, 10)
    await call(
        hass,
        "choose_products",
        item_id=item.id,
        picks=[
            {"product_id": HALF_GALLON, "quantity": 1},
            {"product_id": QUART, "quantity": 3},
        ],
    )
    await order_placed(connected)  # a new cart
    again = await milk_item(hass, connected, tandoor, 6)
    assert again.status is ItemStatus.NEEDS_REVIEW  # the picker opens prefilled
    assert len(fake_api.cart_lines) == 2  # nothing ordered by itself
    await hass.async_block_till_done()
    row = next(
        r
        for r in hass.states.get(RECENT).attributes["items"]
        if r["item_id"] == again.id
    )
    usual = row["tandoor"]["usual"]
    # 6 / 10 of 1 half gallon -> 1; of 3 quarts -> 1.8 -> 2 (rounded up).
    assert [(p["product_id"], p["quantity"]) for p in usual["picks"]] == [
        (HALF_GALLON, 1),
        (QUART, 2),
    ]
    assert usual["text"] == (
        "Your usual: 1 × Kroger 2% Milk (Half Gallon) + 2 × Kroger 2% Milk Quart (1 qt)"
    )


async def test_already_in_cart_is_checked_per_line(
    hass: HomeAssistant,
    connected: MockConfigEntry,
    tandoor: FakeTandoor,
    fake_api: FakeKrogerApi,
) -> None:
    milk(fake_api)
    pantry_off(hass, connected)
    await scan(hass, QUART)  # the quart is already in the cart
    item = await milk_item(hass, connected, tandoor, 10)
    result = await call(
        hass,
        "choose_products",
        item_id=item.id,
        picks=[
            {"product_id": HALF_GALLON, "quantity": 1},
            {"product_id": QUART, "quantity": 1},
        ],
    )
    assert fake_api.cart_lines == [(QUART, 1), (HALF_GALLON, 1)]  # quart not again
    assert [ln["result"] for ln in result["lines"]] == ["in_cart", "already_in_cart"]
    scanned = next(i for i in items(connected) if i.product_id == QUART)
    assert scanned.cart_duplicate["quantity"] == 1
    assert scanned.cart_duplicate["food_name"] == "Milk"


async def test_removing_the_ingredient_removes_its_lines(
    hass: HomeAssistant,
    connected: MockConfigEntry,
    tandoor: FakeTandoor,
    fake_api: FakeKrogerApi,
) -> None:
    milk(fake_api)
    pantry_off(hass, connected)
    item = await milk_item(hass, connected, tandoor, 10)
    await call(
        hass,
        "choose_products",
        item_id=item.id,
        picks=[
            {"product_id": HALF_GALLON, "quantity": 1},
            {"product_id": QUART, "quantity": 1},
        ],
    )
    result = await call(hass, "set_quantity", item_id=item.id, quantity=0)
    assert result["result"] == "removed" and result["removed_lines"] == 1
    assert "Still in your Kroger cart" in result["warning"]
    assert result["kroger_cart_remove"] == 2
    assert not [i for i in items(connected) if i.product_id in (HALF_GALLON, QUART)]
