"""Actions for Kroger Restock."""

from __future__ import annotations

from typing import TYPE_CHECKING, Any

from homeassistant.config_entries import ConfigEntryState
from homeassistant.core import (
    HomeAssistant,
    ServiceCall,
    ServiceResponse,
    SupportsResponse,
    callback,
)
from homeassistant.exceptions import ServiceValidationError
import homeassistant.helpers.config_validation as cv
import voluptuous as vol

from .const import (
    ALREADY_IN_CART_DECISIONS,
    ATTR_ACTION,
    ATTR_ALREADY_IN_CART,
    ATTR_CONFIG_ENTRY_ID,
    ATTR_DAYS,
    ATTR_DECISION,
    ATTR_GROCY_PRODUCT_ID,
    ATTR_ITEM_ID,
    ATTR_LIMIT,
    ATTR_MISSING,
    ATTR_NAME,
    ATTR_PICKS,
    ATTR_PRODUCT_ID,
    ATTR_QUANTITY,
    ATTR_QUERY,
    ATTR_SOURCE,
    ATTR_TARGET,
    ATTR_UPC,
    ATTR_URL,
    CHECK_CART_ACTIONS,
    DOMAIN,
    PANTRY_DECISIONS,
    PRINT_BOTH,
    PRINT_TARGETS,
    RECEIVED_LOG_DAYS,
    SERVICE_ADD_ITEM,
    SERVICE_ALREADY_IN_CART,
    SERVICE_CART_CHECK,
    SERVICE_CHECK_CART_ITEM,
    SERVICE_CHECK_STOCK,
    SERVICE_CHOOSE_PRODUCTS,
    SERVICE_CONFIRM_QUANTITY,
    SERVICE_FORGET_HISTORY,
    SERVICE_IMPORT_TANDOOR,
    SERVICE_LINK_PANTRY,
    SERVICE_LOOKUP_PRODUCT,
    SERVICE_MARK_CART_RECEIVED,
    SERVICE_ORDER_UNLINKED,
    SERVICE_PANTRY_DECISION,
    SERVICE_PRINT_LIST,
    SERVICE_READD_ITEM,
    SERVICE_RECENT_RECEIVED,
    SERVICE_RESOLVE_ITEM,
    SERVICE_SCAN_UPC,
    SERVICE_SEARCH_PANTRY,
    SERVICE_SEARCH_PRODUCTS,
    SERVICE_SET_QUANTITY,
    SERVICE_SYNC,
    ItemSource,
)
from .matching import split_names
from .printer import async_print

if TYPE_CHECKING:
    from .coordinator import KrogerRestockCoordinator

_ENTRY = {vol.Optional(ATTR_CONFIG_ENTRY_ID): cv.string}
_QTY = vol.All(vol.Coerce(int), vol.Range(min=1, max=99))

_ALREADY = {vol.Optional(ATTR_ALREADY_IN_CART, default=False): cv.boolean}

SCAN_SCHEMA = vol.All(
    vol.Schema(
        {
            **_ENTRY,
            **_ALREADY,
            vol.Optional(ATTR_UPC): vol.All(vol.Coerce(str), cv.string),
            vol.Optional(ATTR_PRODUCT_ID): vol.All(vol.Coerce(str), cv.string),
            vol.Optional(ATTR_URL): cv.string,
            vol.Optional(ATTR_QUANTITY, default=1): _QTY,
            vol.Optional(ATTR_SOURCE, default=ItemSource.SCAN.value): vol.In(
                [s.value for s in ItemSource]
            ),
        }
    ),
    cv.has_at_least_one_key(ATTR_UPC, ATTR_PRODUCT_ID, ATTR_URL),
)
ADD_SCHEMA = vol.All(
    vol.Schema(
        {
            **_ENTRY,
            **_ALREADY,
            vol.Optional(ATTR_NAME): cv.string,
            vol.Optional(ATTR_URL): cv.string,
            vol.Optional(ATTR_QUANTITY, default=1): _QTY,
            vol.Optional(ATTR_SOURCE, default=ItemSource.MANUAL.value): vol.In(
                [s.value for s in ItemSource]
            ),
        }
    ),
    cv.has_at_least_one_key(ATTR_NAME, ATTR_URL),
)
RESOLVE_SCHEMA = vol.Schema(
    {
        **_ENTRY,
        **_ALREADY,
        vol.Required(ATTR_ITEM_ID): cv.string,
        vol.Required(ATTR_PRODUCT_ID): vol.All(vol.Coerce(str), cv.string),
        vol.Optional(ATTR_QUANTITY): vol.All(vol.Coerce(int), vol.Range(min=1, max=99)),
    }
)
CHOOSE_SCHEMA = vol.Schema(
    {
        **_ENTRY,
        vol.Required(ATTR_ITEM_ID): cv.string,
        vol.Required(ATTR_PICKS): vol.All(
            cv.ensure_list,
            [
                vol.Schema(
                    {
                        vol.Required(ATTR_PRODUCT_ID): vol.All(
                            vol.Coerce(str), cv.string
                        ),
                        vol.Required(ATTR_QUANTITY): vol.All(
                            vol.Coerce(int), vol.Range(min=0, max=99)
                        ),
                    }
                )
            ],
            vol.Length(min=1, max=10),
        ),
    }
)
CONFIRM_QUANTITY_SCHEMA = vol.Schema(
    {
        **_ENTRY,
        vol.Required(ATTR_ITEM_ID): cv.string,
        vol.Optional(ATTR_QUANTITY): vol.All(vol.Coerce(int), vol.Range(min=1, max=99)),
    }
)
SYNC_SCHEMA = vol.Schema(_ENTRY)
PRINT_SCHEMA = vol.Schema(
    {**_ENTRY, vol.Optional(ATTR_TARGET, default=PRINT_BOTH): vol.In(PRINT_TARGETS)}
)
MARK_RECEIVED_SCHEMA = vol.Schema(
    {
        **_ENTRY,
        vol.Optional(ATTR_MISSING): vol.Any(
            cv.string, vol.All(cv.ensure_list, [cv.string])
        ),
    }
)
CHECK_CART_SCHEMA = vol.Schema(
    {
        **_ENTRY,
        vol.Required(ATTR_ITEM_ID): cv.string,
        vol.Required(ATTR_ACTION): vol.In(CHECK_CART_ACTIONS),
    }
)
READD_SCHEMA = vol.Schema({**_ENTRY, vol.Required(ATTR_ITEM_ID): cv.string})
LINK_PANTRY_SCHEMA = vol.Schema(
    {
        **_ENTRY,
        vol.Required(ATTR_ITEM_ID): cv.string,
        vol.Required(ATTR_GROCY_PRODUCT_ID): vol.Coerce(int),
    }
)
PANTRY_DECISION_SCHEMA = vol.Schema(
    {
        **_ENTRY,
        vol.Required(ATTR_ITEM_ID): cv.string,
        vol.Required(ATTR_DECISION): vol.In(PANTRY_DECISIONS),
    }
)
ALREADY_IN_CART_SCHEMA = vol.Schema(
    {
        **_ENTRY,
        vol.Required(ATTR_ITEM_ID): cv.string,
        vol.Required(ATTR_DECISION): vol.In(ALREADY_IN_CART_DECISIONS),
    }
)
SEARCH_PANTRY_SCHEMA = vol.Schema({**_ENTRY, vol.Required(ATTR_QUERY): cv.string})
LOOKUP_SCHEMA = vol.All(
    vol.Schema(
        {
            **_ENTRY,
            vol.Exclusive(ATTR_UPC, "code"): vol.All(vol.Coerce(str), cv.string),
            vol.Exclusive(ATTR_PRODUCT_ID, "code"): vol.All(vol.Coerce(str), cv.string),
        }
    ),
    cv.has_at_least_one_key(ATTR_UPC, ATTR_PRODUCT_ID),
)
RECENT_RECEIVED_SCHEMA = vol.Schema(
    {
        **_ENTRY,
        vol.Optional(ATTR_DAYS, default=RECEIVED_LOG_DAYS): vol.All(
            vol.Coerce(int), vol.Range(min=1, max=RECEIVED_LOG_DAYS)
        ),
    }
)
SEARCH_SCHEMA = vol.Schema(
    {
        **_ENTRY,
        vol.Required(ATTR_QUERY): cv.string,
        vol.Optional(ATTR_LIMIT, default=5): vol.All(
            vol.Coerce(int), vol.Range(min=1, max=10)
        ),
        vol.Optional(ATTR_ITEM_ID): cv.string,
    }
)
SET_QUANTITY_SCHEMA = vol.All(
    vol.Schema(
        {
            **_ENTRY,
            vol.Exclusive(ATTR_ITEM_ID, "item"): cv.string,
            vol.Exclusive(ATTR_NAME, "item"): cv.string,
            vol.Required(ATTR_QUANTITY): vol.All(
                vol.Coerce(int), vol.Range(min=0, max=99)
            ),
        }
    ),
    cv.has_at_least_one_key(ATTR_ITEM_ID, ATTR_NAME),
)


def _coordinator(call: ServiceCall) -> KrogerRestockCoordinator:
    """Return the coordinator for the targeted (or only) loaded entry."""
    hass = call.hass
    entry_id: str | None = call.data.get(ATTR_CONFIG_ENTRY_ID)
    if entry_id:
        entry = hass.config_entries.async_get_entry(entry_id)
        if entry is None or entry.domain != DOMAIN:
            raise ServiceValidationError(
                translation_domain=DOMAIN,
                translation_key="entry_not_found",
                translation_placeholders={"entry_id": entry_id},
            )
        entries = [entry]
    else:
        entries = hass.config_entries.async_entries(DOMAIN)
    loaded = [e for e in entries if e.state is ConfigEntryState.LOADED]
    if not loaded:
        raise ServiceValidationError(
            translation_domain=DOMAIN, translation_key="not_loaded"
        )
    if len(loaded) > 1:
        raise ServiceValidationError(
            translation_domain=DOMAIN, translation_key="multiple_entries"
        )
    return loaded[0].runtime_data.coordinator


def _maybe(call: ServiceCall, response: dict[str, Any]) -> ServiceResponse:
    return response if call.return_response else None


async def _scan_upc(call: ServiceCall) -> ServiceResponse:
    response = await _coordinator(call).async_scan(
        call.data.get(ATTR_UPC),
        call.data[ATTR_QUANTITY],
        ItemSource(call.data[ATTR_SOURCE]),
        already_in_cart=call.data[ATTR_ALREADY_IN_CART],
        product_id=call.data.get(ATTR_PRODUCT_ID),
        url=call.data.get(ATTR_URL),
    )
    return _maybe(call, response)


async def _add_item(call: ServiceCall) -> ServiceResponse:
    if ATTR_URL in call.data:
        # A shared kroger.com product link: look the product up directly.
        response = await _coordinator(call).async_scan(
            None,
            call.data[ATTR_QUANTITY],
            ItemSource(call.data[ATTR_SOURCE]),
            already_in_cart=call.data[ATTR_ALREADY_IN_CART],
            url=call.data[ATTR_URL],
        )
        return _maybe(call, response)
    response = await _coordinator(call).async_add_text(
        call.data[ATTR_NAME],
        call.data[ATTR_QUANTITY],
        ItemSource(call.data[ATTR_SOURCE]),
        already_in_cart=call.data[ATTR_ALREADY_IN_CART],
    )
    return _maybe(call, response)


async def _choose_products(call: ServiceCall) -> ServiceResponse:
    response = await _coordinator(call).async_choose(
        call.data[ATTR_ITEM_ID], call.data[ATTR_PICKS]
    )
    return _maybe(call, response)


async def _confirm_quantity(call: ServiceCall) -> ServiceResponse:
    response = await _coordinator(call).async_confirm_quantity(
        call.data[ATTR_ITEM_ID], call.data.get(ATTR_QUANTITY)
    )
    return _maybe(call, response)


async def _resolve_item(call: ServiceCall) -> ServiceResponse:
    response = await _coordinator(call).async_resolve(
        call.data[ATTR_ITEM_ID],
        call.data[ATTR_PRODUCT_ID],
        already_in_cart=call.data[ATTR_ALREADY_IN_CART],
        quantity=call.data.get(ATTR_QUANTITY),
    )
    return _maybe(call, response)


async def _sync(call: ServiceCall) -> ServiceResponse:
    return _maybe(call, await _coordinator(call).async_sync())


async def _readd_item(call: ServiceCall) -> ServiceResponse:
    response = await _coordinator(call).async_readd(call.data[ATTR_ITEM_ID])
    return _maybe(call, response)


async def _check_stock(call: ServiceCall) -> ServiceResponse:
    coordinator = _coordinator(call)
    result = await coordinator.async_check_stock()
    held = await coordinator.async_push_held()
    result["held_pushed"] = held["pushed"]
    return _maybe(call, result)


async def _print_list(call: ServiceCall) -> ServiceResponse:
    result = await async_print(_coordinator(call), call.data[ATTR_TARGET])
    return _maybe(call, result)


async def _mark_cart_received(call: ServiceCall) -> ServiceResponse:
    missing = call.data.get(ATTR_MISSING) or []
    if isinstance(missing, str):
        missing = split_names(missing)
    result = await _coordinator(call).async_mark_cart_received(missing=list(missing))
    return _maybe(call, result)


async def _check_cart_item(call: ServiceCall) -> ServiceResponse:
    result = await _coordinator(call).async_resolve_check_cart(
        call.data[ATTR_ITEM_ID], call.data[ATTR_ACTION]
    )
    return _maybe(call, result)


async def _set_quantity(call: ServiceCall) -> ServiceResponse:
    coordinator = _coordinator(call)
    item_id = (
        call.data.get(ATTR_ITEM_ID) or coordinator.find_item(call.data[ATTR_NAME]).id
    )
    result = await coordinator.async_set_quantity(item_id, call.data[ATTR_QUANTITY])
    return _maybe(call, result)


async def _search_products(call: ServiceCall) -> ServiceResponse:
    result = await _coordinator(call).async_search_products(
        call.data[ATTR_QUERY], call.data[ATTR_LIMIT], call.data.get(ATTR_ITEM_ID)
    )
    return _maybe(call, result)


async def _lookup_product(call: ServiceCall) -> ServiceResponse:
    return await _coordinator(call).async_lookup_product(
        upc=call.data.get(ATTR_UPC), product_id=call.data.get(ATTR_PRODUCT_ID)
    )


async def _recent_received(call: ServiceCall) -> ServiceResponse:
    return _coordinator(call).recent_received(call.data[ATTR_DAYS])


def _tandoor(call: ServiceCall) -> Any:
    return _coordinator(call).config_entry.runtime_data.tandoor


async def _import_tandoor(call: ServiceCall) -> ServiceResponse:
    return _maybe(call, await _tandoor(call).async_import())


async def _link_pantry(call: ServiceCall) -> ServiceResponse:
    result = await _tandoor(call).async_link(
        call.data[ATTR_ITEM_ID], call.data[ATTR_GROCY_PRODUCT_ID]
    )
    return _maybe(call, result)


async def _pantry_decision(call: ServiceCall) -> ServiceResponse:
    result = await _tandoor(call).async_decide(
        call.data[ATTR_ITEM_ID], call.data[ATTR_DECISION]
    )
    return _maybe(call, result)


async def _order_unlinked(call: ServiceCall) -> ServiceResponse:
    return _maybe(call, await _tandoor(call).async_order_unlinked())


async def _already_in_cart(call: ServiceCall) -> ServiceResponse:
    result = await _coordinator(call).async_already_in_cart(
        call.data[ATTR_ITEM_ID], call.data[ATTR_DECISION]
    )
    return _maybe(call, result)


async def _search_pantry(call: ServiceCall) -> ServiceResponse:
    return await _tandoor(call).async_search_pantry(call.data[ATTR_QUERY])


async def _forget_history(call: ServiceCall) -> ServiceResponse:
    return _maybe(call, _coordinator(call).forget_purchase_history())


async def _cart_check(call: ServiceCall) -> ServiceResponse:
    entry = _coordinator(call).config_entry
    summary = await entry.runtime_data.cart_check.async_send()
    return _maybe(call, summary)


@callback
def async_setup_services(hass: HomeAssistant) -> None:
    """Register the integration's actions."""
    for name, handler, schema in (
        (SERVICE_SCAN_UPC, _scan_upc, SCAN_SCHEMA),
        (SERVICE_ADD_ITEM, _add_item, ADD_SCHEMA),
        (SERVICE_RESOLVE_ITEM, _resolve_item, RESOLVE_SCHEMA),
        (SERVICE_SYNC, _sync, SYNC_SCHEMA),
        (SERVICE_READD_ITEM, _readd_item, READD_SCHEMA),
        (SERVICE_CHECK_STOCK, _check_stock, SYNC_SCHEMA),
        (SERVICE_PRINT_LIST, _print_list, PRINT_SCHEMA),
        (SERVICE_CHECK_CART_ITEM, _check_cart_item, CHECK_CART_SCHEMA),
        (SERVICE_CART_CHECK, _cart_check, SYNC_SCHEMA),
        (SERVICE_SET_QUANTITY, _set_quantity, SET_QUANTITY_SCHEMA),
        (SERVICE_SEARCH_PRODUCTS, _search_products, SEARCH_SCHEMA),
        (SERVICE_IMPORT_TANDOOR, _import_tandoor, SYNC_SCHEMA),
        (SERVICE_LINK_PANTRY, _link_pantry, LINK_PANTRY_SCHEMA),
        (SERVICE_PANTRY_DECISION, _pantry_decision, PANTRY_DECISION_SCHEMA),
        (SERVICE_ALREADY_IN_CART, _already_in_cart, ALREADY_IN_CART_SCHEMA),
        (SERVICE_ORDER_UNLINKED, _order_unlinked, SYNC_SCHEMA),
        (SERVICE_CONFIRM_QUANTITY, _confirm_quantity, CONFIRM_QUANTITY_SCHEMA),
        (SERVICE_CHOOSE_PRODUCTS, _choose_products, CHOOSE_SCHEMA),
        (SERVICE_FORGET_HISTORY, _forget_history, SYNC_SCHEMA),
        (SERVICE_MARK_CART_RECEIVED, _mark_cart_received, MARK_RECEIVED_SCHEMA),
    ):
        hass.services.async_register(
            DOMAIN,
            name,
            handler,
            schema=schema,
            supports_response=SupportsResponse.OPTIONAL,
        )
    # Read-only actions that exist only for their answer.
    for name, handler, schema in (
        (SERVICE_LOOKUP_PRODUCT, _lookup_product, LOOKUP_SCHEMA),
        (SERVICE_RECENT_RECEIVED, _recent_received, RECENT_RECEIVED_SCHEMA),
        (SERVICE_SEARCH_PANTRY, _search_pantry, SEARCH_PANTRY_SCHEMA),
    ):
        hass.services.async_register(
            DOMAIN,
            name,
            handler,
            schema=schema,
            supports_response=SupportsResponse.ONLY,
        )
