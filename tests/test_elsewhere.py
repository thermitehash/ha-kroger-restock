"""Other stores for a barcode that isn't in the Kroger catalog."""

from __future__ import annotations

import asyncio
from typing import Any
from unittest.mock import patch

from homeassistant.core import HomeAssistant, ServiceCall
from homeassistant.helpers.aiohttp_client import async_get_clientsession
import pytest
from pytest_homeassistant_custom_component.common import (
    MockConfigEntry,
    async_mock_service,
)
from pytest_homeassistant_custom_component.test_util.aiohttp import (
    AiohttpClientMocker,
)

from custom_components.kroger_restock.const import DOMAIN
from custom_components.kroger_restock.elsewhere import (
    UPCITEMDB_URL,
    ProductInfo,
    async_lookup,
    barcode_for_lookup,
    carried_by,
    display_name,
    parse_open_facts,
    parse_upcitemdb,
    store_links,
    suggestions,
)

from .helpers import FakeBarcodeDatabases, FakeKrogerApi, make_product

SENSOR = "sensor.kroger_test_store_recently_scanned"
TARGET = "notify.mobile_app_pixel"
UPC = "049000028911"

# Trimmed from a real UPCitemdb trial response (2026-12-06).
UPCITEMDB_DIET_COKE = {
    "code": "OK",
    "total": 1,
    "items": [
        {
            "ean": "0049000028911",
            "title": "Diet Coke Soda Soft Drink, 12 fl oz, 12 Pack",
            "upc": UPC,
            "brand": "Diet Coke",
            "size": "",
            "offers": [
                {
                    "merchant": "Target",
                    "domain": "target.com",
                    "link": "https://www.upcitemdb.com/norob/alink/?id=x",
                },
                {"merchant": "Wal-Mart.com", "domain": "walmart.com", "link": "x"},
                {"merchant": "Staples", "domain": "staples.com", "link": "x"},
            ],
            "asin": "B00HZYDYYI",
        }
    ],
}

DIET_COKE = ProductInfo(
    name="Diet Coke Soda Soft Drink, 12 fl oz, 12 Pack",
    brand="Diet Coke",
    source="UPCitemdb",
    asin="B00HZYDYYI",
    carried=("target", "walmart", "amazon"),
)


def by_store(links: list[dict[str, str]]) -> dict[str, dict[str, str]]:
    return {link["store"]: link for link in links}


@pytest.mark.parametrize(
    ("digits", "expected"),
    [
        ("049000028911", "049000028911"),
        ("0049000028911", "049000028911"),
        ("00049000028911", "049000028911"),
        ("4006381333931", "4006381333931"),
        ("04963406", "049000006346"),  # UPC-E
    ],
)
def test_barcode_for_lookup(digits: str, expected: str) -> None:
    assert barcode_for_lookup(digits) == expected


def test_links_without_a_name_search_every_store_for_the_barcode() -> None:
    links = store_links(UPC, None)
    assert [link["label"] for link in links] == [
        "Target",
        "Walmart",
        "Amazon",
        "CVS",
        "Walgreens",
    ]
    assert all(link["kind"] == "search" for link in links)
    assert all(link["query"] == "barcode" for link in links)
    # No store data: nothing lit, nothing dimmed.
    assert all(link["carried"] is None for link in links)
    stores = by_store(links)
    assert stores["target"]["url"] == f"https://www.target.com/s?searchTerm={UPC}"
    assert stores["walmart"]["url"] == f"https://www.walmart.com/search?q={UPC}"
    assert stores["amazon"]["url"] == f"https://www.amazon.com/s?k={UPC}"
    assert stores["cvs"]["url"] == f"https://www.cvs.com/search?searchTerm={UPC}"
    assert (
        stores["walgreens"]["url"]
        == f"https://www.walgreens.com/search/results.jsp?Ntt={UPC}"
    )


def test_links_with_a_name() -> None:
    stores = by_store(store_links(UPC, DIET_COKE))
    # Amazon: the product page itself, from the ASIN.
    assert stores["amazon"] == {
        "store": "amazon",
        "label": "Amazon",
        "kind": "product",
        "url": "https://www.amazon.com/dp/B00HZYDYYI",
        "carried": True,
    }
    assert stores["walmart"]["carried"] is True
    assert stores["cvs"]["carried"] is False
    # Target and CVS find products by barcode; the rest search by name.
    assert stores["target"]["query"] == "barcode"
    assert stores["cvs"]["query"] == "barcode"
    assert stores["walmart"]["query"] == "name"
    assert stores["walmart"]["url"] == (
        "https://www.walmart.com/search?q="
        "Diet+Coke+Soda+Soft+Drink%2C+12+fl+oz%2C+12+Pack"
    )
    assert stores["walgreens"]["query"] == "name"


def test_carried_stores_come_first() -> None:
    info = ProductInfo(name="Tylenol", carried=("walgreens", "cvs"))
    links = store_links(UPC, info)
    assert [(link["label"], link["carried"]) for link in links] == [
        ("CVS", True),
        ("Walgreens", True),
        ("Target", False),
        ("Walmart", False),
        ("Amazon", False),
    ]
    assert suggestions(UPC, info)["carried"] == ["walgreens", "cvs"]
    assert suggestions(UPC, None)["carried"] is None


def test_carried_by_reads_offer_domains() -> None:
    offers = [
        {"domain": "www.Target.com"},
        {"domain": "cvs.com"},
        {"domain": "groupon"},
        "junk",
        {"merchant": "no domain"},
    ]
    assert carried_by(offers, None) == ("target", "cvs")
    assert carried_by(None, "B00HZYDYYI") == ("amazon",)
    assert carried_by([], None) == ()


def test_name_and_size_in_searches() -> None:
    info = ProductInfo(name="Cheerios", brand="General Mills", size="8.9 oz")
    assert display_name(info) == "General Mills Cheerios"
    stores = by_store(store_links(UPC, info))
    assert stores["walmart"]["url"].endswith("q=General+Mills+Cheerios+8.9+oz")
    # No ASIN: Amazon is a search too.
    assert stores["amazon"]["kind"] == "search"
    assert suggestions(UPC, info)["name"] == "General Mills Cheerios"


def test_parse_open_facts() -> None:
    data = {
        "status": 1,
        "product": {
            "product_name": "Honey Nut Cheerios",
            "brands": "Cheerios, General Mills",
            "quantity": " 10.8 oz ",
        },
    }
    assert parse_open_facts(data, "Open Food Facts") == ProductInfo(
        name="Honey Nut Cheerios",
        brand="Cheerios",
        size="10.8 oz",
        source="Open Food Facts",
    )
    assert parse_open_facts({"status": 0}, "x") is None
    assert parse_open_facts({"status": 1, "product": {"product_name": ""}}, "x") is None
    assert parse_open_facts(None, "x") is None


def test_parse_upcitemdb() -> None:
    assert parse_upcitemdb(UPCITEMDB_DIET_COKE) == DIET_COKE
    assert parse_upcitemdb({"code": "OK", "items": []}) is None
    assert parse_upcitemdb({"code": "TOO_FAST"}) is None
    bad_asin = {"code": "OK", "items": [{"title": "X", "asin": "not an asin"}]}
    assert parse_upcitemdb(bad_asin).asin is None
    # UPCitemdb knew the product but listed none of our stores.
    assert parse_upcitemdb(bad_asin).carried == ()


async def test_lookup_merges_open_facts_and_upcitemdb(
    hass: HomeAssistant, aioclient_mock: AiohttpClientMocker
) -> None:
    aioclient_mock.get(
        f"https://world.openfoodfacts.org/api/v2/product/{UPC}.json",
        json={
            "status": 1,
            "product": {"product_name": "Diet Coke", "brands": "Coca-Cola"},
        },
    )
    aioclient_mock.get(UPCITEMDB_URL, json=UPCITEMDB_DIET_COKE)
    info = await async_lookup(async_get_clientsession(hass), "0" + UPC, "UA")
    assert info == ProductInfo(
        name="Diet Coke",
        brand="Coca-Cola",
        source="Open Food Facts",
        asin="B00HZYDYYI",
        carried=("target", "walmart", "amazon"),
    )


async def test_lookup_falls_through_the_open_databases(
    hass: HomeAssistant, aioclient_mock: AiohttpClientMocker
) -> None:
    aioclient_mock.get(
        f"https://world.openfoodfacts.org/api/v2/product/{UPC}.json",
        json={"status": 0},
    )
    aioclient_mock.get(
        f"https://world.openbeautyfacts.org/api/v2/product/{UPC}.json",
        json={"status": 1, "product": {"product_name": "Shampoo"}},
    )
    aioclient_mock.get(UPCITEMDB_URL, status=429)
    info = await async_lookup(async_get_clientsession(hass), UPC, "UA")
    assert info == ProductInfo(name="Shampoo", source="Open Beauty Facts")


async def test_lookup_nobody_knows_it(
    hass: HomeAssistant, aioclient_mock: AiohttpClientMocker
) -> None:
    for host in ("openfoodfacts", "openbeautyfacts", "openproductsfacts"):
        aioclient_mock.get(
            f"https://world.{host}.org/api/v2/product/{UPC}.json", status=404
        )
    aioclient_mock.get(UPCITEMDB_URL, json={"code": "OK", "total": 0, "items": []})
    assert await async_lookup(async_get_clientsession(hass), UPC, "UA") is None


async def scan(hass: HomeAssistant, **data: Any) -> dict[str, Any]:
    return await hass.services.async_call(
        DOMAIN, "scan_upc", data, blocking=True, return_response=True
    )


def row(hass: HomeAssistant) -> dict[str, Any]:
    return hass.states.get(SENSOR).attributes["items"][0]


async def test_unmatched_scan_gets_a_name_and_other_stores(
    hass: HomeAssistant,
    setup_integration: MockConfigEntry,
    fake_api: FakeKrogerApi,
    elsewhere_db: FakeBarcodeDatabases,
) -> None:
    elsewhere_db.known[UPC] = DIET_COKE
    fake_api.search_results["diet coke soda soft drink, 12 fl oz, 12 pack"] = [
        make_product("0004900002891", "Diet Coke Soda Soft Drink 12 fl oz 12 Pack"),
    ]
    response = await scan(hass, upc=UPC)
    # The scan answers at once, with the barcode searches.
    assert response["result"] == "unmatched"
    assert response["elsewhere"]["name"] is None
    assert len(response["elsewhere"]["stores"]) == 5
    await hass.async_block_till_done()

    item = row(hass)
    assert item["status"] == "unmatched"
    assert item["name"] == "Diet Coke Soda Soft Drink, 12 fl oz, 12 Pack"
    assert item["elsewhere"]["name"] == item["name"]
    assert item["elsewhere"]["source"] == "UPCitemdb"
    amazon = by_store(item["elsewhere"]["stores"])["amazon"]
    assert amazon["url"] == "https://www.amazon.com/dp/B00HZYDYYI"
    # Kroger products with that name are offered in Fix.
    assert [c["product_id"] for c in item["candidates"]] == ["0004900002891"]
    assert "other stores" in item["status_text"]

    # A rescan of the same code doesn't look it up again.
    await scan(hass, upc="012345678905")
    await hass.async_block_till_done()
    assert elsewhere_db.calls == [UPC, "012345678905"]


async def test_unknown_everywhere_keeps_barcode_links(
    hass: HomeAssistant,
    setup_integration: MockConfigEntry,
    elsewhere_db: FakeBarcodeDatabases,
) -> None:
    await scan(hass, upc=UPC)
    await hass.async_block_till_done()
    item = row(hass)
    assert item["name"] == UPC
    assert item["elsewhere"]["name"] is None
    assert {s["query"] for s in item["elsewhere"]["stores"]} == {"barcode"}
    assert elsewhere_db.calls == [UPC]


async def test_lookup_can_be_turned_off(
    hass: HomeAssistant,
    setup_integration: MockConfigEntry,
    elsewhere_db: FakeBarcodeDatabases,
) -> None:
    hass.config_entries.async_update_entry(
        setup_integration,
        options={**setup_integration.options, "lookup_elsewhere": False},
    )
    await hass.async_block_till_done()
    elsewhere_db.known[UPC] = DIET_COKE
    await scan(hass, upc=UPC)
    await hass.async_block_till_done()
    assert elsewhere_db.calls == []
    item = row(hass)
    assert item["name"] == UPC
    assert len(item["elsewhere"]["stores"]) == 5


async def test_matched_items_have_no_other_stores(
    hass: HomeAssistant,
    setup_integration: MockConfigEntry,
    fake_api: FakeKrogerApi,
    elsewhere_db: FakeBarcodeDatabases,
) -> None:
    fake_api.add(make_product("0004900002891", "Diet Coke"))
    response = await scan(hass, upc=UPC)
    await hass.async_block_till_done()
    assert "elsewhere" not in response
    assert row(hass)["elsewhere"] is None
    assert elsewhere_db.calls == []


async def test_resolved_before_the_lookup_returns(
    hass: HomeAssistant,
    setup_integration: MockConfigEntry,
    fake_api: FakeKrogerApi,
    elsewhere_db: FakeBarcodeDatabases,
) -> None:
    """Picking a product first wins: the late lookup changes nothing."""
    fake_api.add(make_product("0001111041700", "Kroger Diet Cola"))
    elsewhere_db.known[UPC] = DIET_COKE
    elsewhere_db.gate = gate = asyncio.Event()
    response = await scan(hass, upc=UPC)
    await hass.services.async_call(
        DOMAIN,
        "resolve_item",
        {"item_id": response["item_id"], "product_id": "0001111041700"},
        blocking=True,
        return_response=True,
    )
    gate.set()
    await hass.async_block_till_done()
    item = row(hass)
    assert item["status"] != "unmatched"
    assert item["name"] == "Kroger Diet Cola"
    assert item["elsewhere"] is None


@pytest.fixture
async def notified(
    hass: HomeAssistant, setup_integration: MockConfigEntry
) -> list[ServiceCall]:
    calls = async_mock_service(hass, "notify", "mobile_app_pixel")
    hass.config_entries.async_update_entry(
        setup_integration,
        options={
            **setup_integration.options,
            "notify_targets": [TARGET],
            "notify_scans": True,
        },
    )
    await hass.async_block_till_done()
    return calls


async def test_scan_push_is_replaced_with_store_buttons(
    hass: HomeAssistant,
    notified: list[ServiceCall],
    elsewhere_db: FakeBarcodeDatabases,
) -> None:
    elsewhere_db.known[UPC] = DIET_COKE
    await scan(hass, upc=UPC)
    await hass.async_block_till_done()
    first, second = notified
    assert first.data["message"] == f"? Unknown code {UPC}"
    assert second.data["message"] == (
        "? Not at Kroger: Diet Coke Soda Soft Drink, 12 fl oz, 12 Pack"
        " · sold at Target, Walmart, Amazon"
    )
    # Same tag: the second replaces the first on the phone.
    assert second.data["data"]["tag"] == first.data["data"]["tag"]
    actions = second.data["data"]["actions"]
    # Only the stores known to sell it.
    assert [a["title"] for a in actions] == ["Target", "Walmart", "Amazon"]
    assert all(
        a["action"] == "URI" and a["uri"].startswith("https://") for a in actions
    )


async def test_push_offers_every_store_without_store_data(
    hass: HomeAssistant,
    notified: list[ServiceCall],
    elsewhere_db: FakeBarcodeDatabases,
) -> None:
    elsewhere_db.known[UPC] = ProductInfo(name="Diet Coke", source="Open Food Facts")
    await scan(hass, upc=UPC)
    await hass.async_block_till_done()
    second = notified[1]
    assert second.data["message"] == (
        "? Not at Kroger: Diet Coke · try Target, Walmart, Amazon, CVS, Walgreens"
    )
    assert len(second.data["data"]["actions"]) == 5


async def test_no_second_push_when_nobody_knows_it(
    hass: HomeAssistant,
    notified: list[ServiceCall],
    elsewhere_db: FakeBarcodeDatabases,
) -> None:
    await scan(hass, upc=UPC)
    await hass.async_block_till_done()
    assert [c.data["message"] for c in notified] == [f"? Unknown code {UPC}"]


async def test_items_from_before_get_links_and_names(
    hass: HomeAssistant,
    setup_integration: MockConfigEntry,
    elsewhere_db: FakeBarcodeDatabases,
) -> None:
    """Unmatched items scanned before v0.19.0 have no ``elsewhere`` stored."""
    hass.config_entries.async_update_entry(
        setup_integration,
        options={**setup_integration.options, "lookup_elsewhere": False},
    )
    await hass.async_block_till_done()
    await scan(hass, upc=UPC)
    await scan(hass, upc="3612623986202")
    coordinator = setup_integration.runtime_data.coordinator
    for item in coordinator.items:
        item.elsewhere = None
    coordinator.mark_changed()
    await hass.async_block_till_done()

    # The card gets barcode searches even before anything is backfilled.
    rows = {r["name"]: r for r in hass.states.get(SENSOR).attributes["items"]}
    assert len(rows[UPC]["elsewhere"]["stores"]) == 5
    assert rows["3612623986202"]["elsewhere"]["upc"] == "3612623986202"

    # At startup the lookups run for them, without pushes.
    hass.config_entries.async_update_entry(
        setup_integration,
        options={**setup_integration.options, "lookup_elsewhere": True},
    )
    await hass.async_block_till_done()
    coordinator = setup_integration.runtime_data.coordinator
    for item in coordinator.items:
        item.elsewhere = None
    elsewhere_db.known[UPC] = DIET_COKE
    with patch("custom_components.kroger_restock.coordinator.BACKFILL_SPACING", 0):
        coordinator._backfill_elsewhere()
        await hass.async_block_till_done()
    assert elsewhere_db.calls == [UPC, "3612623986202"]
    by_name = {i.name: i for i in coordinator.items}
    assert by_name[DIET_COKE.name].elsewhere["carried"] == [
        "target",
        "walmart",
        "amazon",
    ]
    assert by_name["3612623986202"].elsewhere["name"] is None
    assert len(by_name["3612623986202"].elsewhere["stores"]) == 5
