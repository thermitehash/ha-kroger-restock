"""Pantry check and history ranking (pure functions)."""

from __future__ import annotations

from datetime import date

import pytest

from custom_components.kroger_restock.pantry import (
    CHECK,
    IN_PANTRY,
    ORDER,
    Conversion,
    Need,
    PantryState,
    canonical_unit,
    convert,
    decide,
    normalise_name,
    packages_for_kroger_size,
    parse_size,
    standard_factor,
    usable_stock,
)
from custom_components.kroger_restock.ranking import (
    History,
    may_auto_use,
    rank,
    recommendation,
)

from .helpers import make_product


@pytest.mark.parametrize(
    ("raw", "unit"),
    [
        ("Cups", "cup"),
        ("lbs", "pound"),
        ("Tbsp.", "tablespoon"),
        ("", "piece"),
        ("Bags", "bag"),
        ("fl oz", "fluid ounce"),
    ],
)
def test_canonical_unit(raw: str, unit: str) -> None:
    assert canonical_unit(raw) == unit


def test_standard_factor_same_kind_only() -> None:
    assert standard_factor("lb", "oz") == pytest.approx(16)
    assert standard_factor("cup", "tbsp") == pytest.approx(16)
    assert standard_factor("cup", "lb") is None  # volume -> mass: never guessed
    assert standard_factor("bag", "cup") is None


def test_convert_prefers_grocy_then_tandoor_then_standard() -> None:
    grocy = [Conversion("cup", "Bag", 0.1)]  # Grocy: 10 cups per bag (product-specific)
    tandoor = [Conversion("cup", "gram", 125.0)]
    assert convert(2, "cups", "Bag", grocy, tandoor) == (pytest.approx(0.2), "Grocy")
    # Tandoor cup->gram, then standard gram->kg
    amount, how = convert(4, "cup", "kg", [], tandoor)
    assert amount == pytest.approx(0.5)
    assert how == "Tandoor + standard"
    assert convert(32, "oz", "lb") == (pytest.approx(2), "standard")
    assert convert(2, "cup", "Bag") is None


def test_parse_size() -> None:
    assert parse_size("16 oz") == (16.0, "ounce")
    assert parse_size("2 lb") == (2.0, "pound")
    assert parse_size("12 pk / 12 fl oz") == (144.0, "fluid ounce")
    assert parse_size("1/2 gal") == (0.5, "gallon")
    assert parse_size("1 1/2 lb") == (1.5, "pound")
    assert parse_size(None) is None
    assert parse_size("Large") is None


def state(
    have: float, unit: str = "pound", factor: float | None = None, conv=()
) -> PantryState:  # type: ignore[no-untyped-def]
    return PantryState(
        product_name="Flour",
        stock_unit=unit,
        have=have,
        purchase_factor=factor,
        purchase_unit="bag" if factor else None,
        conversions=list(conv),
    )


def test_pantry_has_enough() -> None:
    d = decide(Need([(1, "lb")]), state(3))
    assert d.action == IN_PANTRY
    assert d.text == "In pantry (have 3 lb, need 1 lb)"


def test_shortfall_with_conversion_gives_package_count() -> None:
    # Need 6 cups; Grocy: 1 cup = 0.25 lb (product conversion); have 0.5 lb;
    # one bag = 2 lb -> short 1 lb -> 1 bag.
    d = decide(
        Need([(4, "cups"), (2, "cup")]),
        state(0.5, factor=2.0, conv=[Conversion("cup", "pound", 0.25)]),
    )
    assert d.action == ORDER
    assert d.packages == 1
    assert d.shortfall == pytest.approx(1.0)
    d = decide(Need([(10, "lb")]), state(0.5, factor=2.0))
    assert d.packages == 5  # short 9.5 lb, 2 lb bags


def test_no_conversion_and_stock_zero_orders_one_package() -> None:
    d = decide(Need([(2, "cups")]), state(0, unit="bag"))
    assert d.action == ORDER
    assert d.packages == 1


def test_no_conversion_and_some_stock_waits() -> None:
    d = decide(Need([(2, "cups")]), state(1, unit="bag"))
    assert d.action == CHECK
    assert d.text == "Check pantry: have 1 bag Flour, recipe needs 2 cups"


def test_unlinked_waits() -> None:
    assert decide(Need([(2, "cups")]), None).action == CHECK


def test_usable_stock_skips_expired_and_opened() -> None:
    today = date(2026, 11, 29)
    entries = [
        {"amount": 1, "best_before_date": "2026-11-28", "open": 0},  # expired
        {"amount": 2, "best_before_date": "2026-12-05", "open": 0},
        {"amount": 1, "best_before_date": "2999-12-31", "open": 1},  # opened
    ]
    assert usable_stock(entries, today) == 3
    assert usable_stock(entries, today, opened_counts=False) == 2


def test_kroger_size_sets_packages_when_grocy_has_none() -> None:
    d = decide(Need([(40, "oz")]), state(0.5, unit="pound"))  # short 2 lb
    assert d.action == ORDER and d.packages == 0
    assert packages_for_kroger_size(d, "16 oz")[0] == 2
    assert packages_for_kroger_size(d, "Large")[0] == 1  # size unknown -> 1


def test_normalise_name() -> None:
    assert normalise_name("Eggs, Large") == normalise_name("large egg")
    assert normalise_name("Tomatoes") == "tomato"
    assert normalise_name("Blueberries") == "blueberry"


# --- ranking -----------------------------------------------------------------


def products():  # type: ignore[no-untyped-def]
    return [
        make_product("0001", "Kroger All Purpose Flour", brand="Kroger", size="5 lb"),
        make_product(
            "0002", "Gold Medal All Purpose Flour", brand="Gold Medal", size="5 lb"
        ),
        make_product("0003", "King Arthur Flour", brand="King Arthur", size="5 lb"),
        make_product(
            "0004",
            "Bob's Red Mill Flour",
            brand="Bob's",
            size="5 lb",
            stock="TEMPORARILY_OUT_OF_STOCK",
        ),
    ]


def history(**kw) -> History:  # type: ignore[no-untyped-def]
    return History(
        purchases=kw.get("purchases", {}),
        cart=kw.get("cart", {}),
        scanned=kw.get("scanned", set()),
        pantry=kw.get("pantry", set()),
    )


def test_bought_before_beats_krogers_first_result() -> None:
    h = history(
        purchases={"0003": {"count": 4, "first": "2026-06-01", "last": "2026-10-12"}}
    )
    ranked = rank("flour", products(), h)
    assert [r.product.product_id for r in ranked][:1] == ["0003"]
    pick = recommendation(ranked)
    assert pick.product.product_id == "0003"
    assert pick.reason == "Bought 4× · last Oct 12"


def test_more_often_then_more_recent() -> None:
    h = history(
        purchases={
            "0002": {"count": 2, "last": "2026-11-01"},
            "0003": {"count": 2, "last": "2026-11-20"},
            "0001": {"count": 5, "last": "2026-01-01"},
        }
    )
    assert [r.product.product_id for r in rank("flour", products(), h)][:3] == [
        "0001",
        "0003",
        "0002",
    ]


def test_out_of_stock_history_pick_is_skipped() -> None:
    h = history(
        purchases={
            "0004": {"count": 6, "last": "2026-11-01"},
            "0002": {"count": 1, "last": "2026-10-01"},
        }
    )
    ranked = rank("flour", products(), h)
    assert ranked[0].product.product_id == "0004"  # shown first (greyed in the UI)
    assert recommendation(ranked).product.product_id == "0002"


def test_cart_scanned_pantry_and_brand_tiers() -> None:
    assert (
        rank("flour", products(), history(cart={"0002": 1}))[0].reason
        == "Added to your cart before"
    )
    assert (
        rank("flour", products(), history(scanned={"0003"}))[0].reason
        == "Scanned before"
    )
    assert (
        rank("flour", products(), history(pantry={"0003"}))[0].reason
        == "In your pantry"
    )
    brand = history(
        purchases={"9999": {"count": 1, "brand": "King Arthur", "name": "flour"}}
    )
    assert rank("flour", products(), brand)[0].product.product_id == "0003"


def test_no_history_nothing_recommended() -> None:
    ranked = rank("flour", products(), history())
    assert [r.product.product_id for r in ranked] == ["0001", "0002", "0003", "0004"]
    assert recommendation(ranked) is None


def test_auto_use_only_under_the_three_conditions() -> None:
    three = history(purchases={"0003": {"count": 3, "last": "2026-11-01"}})
    two = history(purchases={"0003": {"count": 2, "last": "2026-11-01"}})
    pick3 = recommendation(rank("flour", products(), three))
    pick2 = recommendation(rank("flour", products(), two))
    assert may_auto_use(pick3, auto_mode=True)
    assert not may_auto_use(pick3, auto_mode=False)  # not in automatic mode
    assert not may_auto_use(pick2, auto_mode=True)  # bought fewer than 3 times
    oos = history(purchases={"0004": {"count": 9, "last": "2026-11-01"}})
    ranked = rank("flour", products(), oos)
    assert not may_auto_use(ranked[0], auto_mode=True)  # out of stock
    assert not may_auto_use(None, auto_mode=True)
