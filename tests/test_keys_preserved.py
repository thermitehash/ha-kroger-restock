"""Keys survive updates, settings migrations and reopening Configure.

The Tandoor token, the Grocy key and the Kroger sign-in are never cleared or
asked for again by an update. If the stored settings format ever changes,
async_migrate_entry must carry them over, and the v0.18.0 entry below must
still load with them in place.
"""

from __future__ import annotations

from typing import Any
from unittest.mock import patch

from homeassistant.config_entries import ConfigEntryState
from homeassistant.core import HomeAssistant
from pytest_homeassistant_custom_component.common import MockConfigEntry

from custom_components.kroger_restock import async_migrate_entry
from custom_components.kroger_restock.api import Location
from custom_components.kroger_restock.config_flow import KrogerRestockFlowHandler
from custom_components.kroger_restock.const import DOMAIN

from .conftest import token_data
from .helpers import LOCATION_ID, FakeKrogerApi
from .test_tandoor import FakeGrocy, FakeTandoor, _Validator, open_step

TANDOOR_TOKEN = "tandoor-token-v0180"
GROCY_KEY = "grocy-key-v0180"


def v0180_entry(hass: HomeAssistant) -> MockConfigEntry:
    """A config entry exactly as v0.18.0 stored it (version 1.1)."""
    entry = MockConfigEntry(
        domain=DOMAIN,
        title="Kroger Test Store",
        unique_id="profile-123",
        version=1,
        minor_version=1,
        data={
            "auth_implementation": DOMAIN,
            "token": token_data(),
            "location_id": LOCATION_ID,
            "location_name": "Kroger Test Store",
            "location_address": "1 Main St, Cincinnati, OH 45202",
            "modality": "pickup",
        },
        options={
            "debounce_seconds": 3.0,
            "tandoor_url": "http://tandoor.local",
            "tandoor_token": TANDOOR_TOKEN,
            "tandoor_poll_minutes": 15,
            "tandoor_check_off": True,
            "grocy_url": "http://grocy.local",
            "grocy_api_key": GROCY_KEY,
            "pantry_check": "off",
        },
    )
    entry.add_to_hass(hass)
    return entry


def assert_keys(entry: MockConfigEntry) -> None:
    assert entry.options["tandoor_token"] == TANDOOR_TOKEN
    assert entry.options["grocy_api_key"] == GROCY_KEY
    assert entry.data["token"]["refresh_token"] == token_data()["refresh_token"]
    assert entry.data["token"]["access_token"]


class Recorder:
    """Stands in for a client class; records the key each client got."""

    def __init__(self, fake: Any) -> None:
        self.fake = fake
        self.keys: list[str] = []

    def __call__(self, _session: Any, _url: str, key: str) -> Any:
        self.keys.append(key)
        return self.fake


async def test_v0_18_0_entry_upgrades_with_both_keys_kept_and_used(
    hass: HomeAssistant, setup_credentials: None, patch_api: FakeKrogerApi
) -> None:
    entry = v0180_entry(hass)
    tandoor = Recorder(FakeTandoor())
    grocy = Recorder(FakeGrocy())
    with (
        patch("custom_components.kroger_restock.tandoor_sync.TandoorClient", tandoor),
        patch("custom_components.kroger_restock.tandoor_sync.GrocyClient", grocy),
    ):
        assert await hass.config_entries.async_setup(entry.entry_id)
        await hass.async_block_till_done()
        assert entry.state is ConfigEntryState.LOADED
        assert (entry.version, entry.minor_version) == (
            KrogerRestockFlowHandler.VERSION,
            KrogerRestockFlowHandler.MINOR_VERSION,
        )
        assert_keys(entry)
        # Still used: Tandoor with the saved token, Grocy with the saved key.
        hass.config_entries.async_update_entry(
            entry, options={**entry.options, "pantry_check": "ask"}
        )
        tandoor.fake.add(1, "Flour", 1, "lb")
        await hass.services.async_call(
            DOMAIN, "import_tandoor", {}, blocking=True, return_response=True
        )
    assert tandoor.keys and set(tandoor.keys) == {TANDOOR_TOKEN}
    assert grocy.keys and set(grocy.keys) == {GROCY_KEY}
    # A reload (as after an update) changes nothing.
    assert await hass.config_entries.async_reload(entry.entry_id)
    await hass.async_block_till_done()
    assert_keys(entry)


async def test_migration_keeps_settings_and_refuses_a_newer_format(
    hass: HomeAssistant,
) -> None:
    entry = v0180_entry(hass)
    before = (dict(entry.data), dict(entry.options))
    assert await async_migrate_entry(hass, entry)
    assert (dict(entry.data), dict(entry.options)) == before
    newer = MockConfigEntry(domain=DOMAIN, version=2, data={}, options={})
    assert not await async_migrate_entry(hass, newer)


async def test_reopening_every_configure_page_keeps_the_keys(
    hass: HomeAssistant, setup_credentials: None, patch_api: FakeKrogerApi
) -> None:
    entry = v0180_entry(hass)
    patch_api.locations = [
        Location(
            location_id=LOCATION_ID,
            name="Kroger Test Store",
            address_line="1 Main St",
            city="Cincinnati",
            state="OH",
            zip_code="45202",
        )
    ]
    with (
        patch(
            "custom_components.kroger_restock.tandoor_sync.TandoorClient",
            Recorder(FakeTandoor()),
        ),
        patch(
            "custom_components.kroger_restock.tandoor_sync.GrocyClient",
            Recorder(FakeGrocy()),
        ),
        patch(
            "custom_components.kroger_restock.config_flow.TandoorClient", _Validator()
        ),
        patch("custom_components.kroger_restock.config_flow.GrocyClient", _Validator()),
    ):
        assert await hass.config_entries.async_setup(entry.entry_id)
        await hass.async_block_till_done()
        pages: list[tuple[str, list[dict[str, Any]]]] = [
            (
                "settings",
                [
                    {
                        "modality": "pickup",
                        "order_days": [],
                        "lead_time_days": 1,
                        "stock_check_hours": 3,
                        "give_up_days": 30,
                        "debounce_seconds": 3,
                        "notify_targets": [],
                    }
                ],
            ),
            ("store", [{"zip_code": "45202"}, {"location_id": LOCATION_ID}]),
            (
                "printing",
                [{"receipt_port": 9100, "paper_width": "80", "save_pdf": True}],
            ),
            ("orders", [{"notify_orders": True}]),
            (
                "cart_check",
                [
                    {
                        "cart_check": False,
                        "cart_check_hours_before": 6,
                        "cart_check_day": "sat",
                        "cart_check_time": "18:00:00",
                    }
                ],
            ),
            # Token / key fields left empty: the saved ones stay.
            (
                "tandoor",
                [
                    {
                        "tandoor_url": "http://tandoor.local",
                        "tandoor_poll_minutes": 15,
                        "tandoor_check_off": True,
                    }
                ],
            ),
            ("pantry", [{"grocy_url": "http://grocy.local", "pantry_check": "ask"}]),
        ]
        for step, forms in pages:
            result = await open_step(hass, entry, step)
            for form in forms:
                result = await hass.config_entries.options.async_configure(
                    result["flow_id"], form
                )
            assert result["type"] == "create_entry", (step, result)
            await hass.async_block_till_done()
            assert_keys(entry)
            # Opening the page shows the key as saved, never asks again.
            if step in ("tandoor", "pantry"):
                shown = await open_step(hass, entry, step)
                placeholder = "token_saved" if step == "tandoor" else "key_saved"
                assert shown["description_placeholders"][placeholder] == "yes"
                await hass.config_entries.options.async_configure(
                    shown["flow_id"], forms[0]
                )
                await hass.async_block_till_done()
    assert_keys(entry)
    assert entry.options["pantry_check"] == "ask"
