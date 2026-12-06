"""Config and options flows for Kroger Restock."""

from __future__ import annotations

from collections.abc import Mapping
import logging
from typing import Any

from homeassistant.config_entries import (
    SOURCE_REAUTH,
    ConfigEntry,
    ConfigFlowResult,
    OptionsFlow,
    OptionsFlowWithReload,
)
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers import config_entry_oauth2_flow
from homeassistant.helpers.aiohttp_client import async_get_clientsession
from homeassistant.helpers.selector import (
    BooleanSelector,
    NumberSelector,
    NumberSelectorConfig,
    NumberSelectorMode,
    SelectOptionDict,
    SelectSelector,
    SelectSelectorConfig,
    SelectSelectorMode,
    TextSelector,
    TextSelectorConfig,
    TextSelectorType,
    TimeSelector,
)
import voluptuous as vol

from .api import KrogerApiClient, KrogerError, Location
from .application_credentials import KrogerOAuth2Implementation
from .connections import ConnectionProblem, GrocyClient, TandoorClient
from .const import (
    CONF_CART_CHECK,
    CONF_CART_CHECK_DAY,
    CONF_CART_CHECK_HOURS,
    CONF_CART_CHECK_TIME,
    CONF_DEBOUNCE_SECONDS,
    CONF_EXTRA_SENDER_DOMAINS,
    CONF_GIVE_UP_DAYS,
    CONF_GROCY_KEY,
    CONF_GROCY_URL,
    CONF_IMAP_ENTRY,
    CONF_IPP_URL,
    CONF_LEAD_TIME_DAYS,
    CONF_LOCATION_ADDRESS,
    CONF_LOCATION_ID,
    CONF_LOCATION_NAME,
    CONF_LOOKUP_ELSEWHERE,
    CONF_MODALITY,
    CONF_NOTIFY_ORDERS,
    CONF_NOTIFY_SCANS,
    CONF_NOTIFY_TARGETS,
    CONF_ORDER_DAYS,
    CONF_PANTRY_CHECK,
    CONF_PAPER_WIDTH,
    CONF_RECEIPT_HOST,
    CONF_RECEIPT_PORT,
    CONF_SAVE_PDF,
    CONF_STOCK_CHECK_HOURS,
    CONF_TANDOOR_CHECK_OFF,
    CONF_TANDOOR_POLL,
    CONF_TANDOOR_TOKEN,
    CONF_TANDOOR_URL,
    CONF_ZIP_CODE,
    DEFAULT_CART_CHECK_DAY,
    DEFAULT_CART_CHECK_HOURS,
    DEFAULT_CART_CHECK_TIME,
    DEFAULT_DEBOUNCE_SECONDS,
    DEFAULT_GIVE_UP_DAYS,
    DEFAULT_GROCY_URL,
    DEFAULT_LEAD_TIME_DAYS,
    DEFAULT_LOOKUP_ELSEWHERE,
    DEFAULT_MODALITY,
    DEFAULT_NOTIFY_ORDERS,
    DEFAULT_PAPER_WIDTH,
    DEFAULT_RECEIPT_PORT,
    DEFAULT_SAVE_PDF,
    DEFAULT_STOCK_CHECK_HOURS,
    DEFAULT_TANDOOR_POLL,
    DEFAULT_TANDOOR_URL,
    DOMAIN,
    MODALITIES,
    PANTRY_ASK,
    PANTRY_MODES,
    PAPER_WIDTHS,
    WEEKDAYS,
)

_LOGGER = logging.getLogger(__name__)

ZIP_SCHEMA = vol.Schema({vol.Required(CONF_ZIP_CODE): TextSelector()})

MODALITY_SELECTOR = SelectSelector(
    SelectSelectorConfig(
        options=list(MODALITIES),
        translation_key=CONF_MODALITY,
        mode=SelectSelectorMode.LIST,
    )
)


def _valid_zip(value: str) -> str | None:
    digits = value.strip()[:5]
    return digits if len(digits) == 5 and digits.isdigit() else None


def _location_selector(locations: list[Location]) -> SelectSelector:
    return SelectSelector(
        SelectSelectorConfig(
            options=[
                SelectOptionDict(value=loc.location_id, label=loc.label)
                for loc in locations
            ],
            mode=SelectSelectorMode.LIST,
        )
    )


async def _async_find_locations(
    api: KrogerApiClient, zip_code: str
) -> tuple[list[Location], str | None]:
    """Return (locations, error_key)."""
    try:
        locations = await api.async_get_locations(zip_code)
    except KrogerError:
        _LOGGER.exception("Store lookup failed")
        return [], "cannot_connect"
    if not locations:
        return [], "no_stores"
    return locations, None


class KrogerRestockFlowHandler(
    config_entry_oauth2_flow.AbstractOAuth2FlowHandler, domain=DOMAIN
):
    """Handle the Kroger sign-in, store and modality steps."""

    DOMAIN = DOMAIN
    VERSION = 1
    MINOR_VERSION = 1

    def __init__(self) -> None:
        """Initialize."""
        super().__init__()
        self._oauth_data: dict[str, Any] = {}
        self._locations: dict[str, Location] = {}
        self._location: Location | None = None
        self._api: KrogerApiClient | None = None

    @property
    def logger(self) -> logging.Logger:
        """Return logger."""
        return _LOGGER

    @staticmethod
    @callback
    def async_get_options_flow(config_entry: ConfigEntry) -> OptionsFlow:
        """Return the options flow."""
        return KrogerRestockOptionsFlow()

    def _make_api(self, token: Mapping[str, Any]) -> KrogerApiClient:
        access_token = str(token["access_token"])

        async def user_token() -> str:
            return access_token

        impl = self.flow_impl
        app_token = (
            impl.async_get_app_token
            if isinstance(impl, KrogerOAuth2Implementation)
            else None
        )
        return KrogerApiClient(
            async_get_clientsession(self.hass), user_token, app_token
        )

    async def async_oauth_create_entry(self, data: dict[str, Any]) -> ConfigFlowResult:
        """Finish sign-in: identify the account, then pick a store."""
        api = self._make_api(data["token"])
        try:
            profile_id = await api.async_get_profile_id()
        except KrogerError:
            _LOGGER.exception("Could not read Kroger profile")
            return self.async_abort(reason="cannot_connect")

        await self.async_set_unique_id(profile_id)
        if self.source == SOURCE_REAUTH:
            self._abort_if_unique_id_mismatch(reason="wrong_account")
            return self.async_update_reload_and_abort(
                self._get_reauth_entry(), data_updates=data
            )
        self._abort_if_unique_id_configured()
        self._oauth_data = data
        self._api = api
        return await self.async_step_store()

    async def async_step_store(
        self, user_input: dict[str, Any] | None = None
    ) -> ConfigFlowResult:
        """Ask for a ZIP code to find nearby stores."""
        errors: dict[str, str] = {}
        if user_input is not None:
            if (zip_code := _valid_zip(user_input[CONF_ZIP_CODE])) is None:
                errors[CONF_ZIP_CODE] = "invalid_zip"
            else:
                assert self._api is not None
                locations, error = await _async_find_locations(self._api, zip_code)
                if error:
                    errors["base"] = error
                else:
                    self._locations = {loc.location_id: loc for loc in locations}
                    return await self.async_step_pick_store()
        return self.async_show_form(
            step_id="store", data_schema=ZIP_SCHEMA, errors=errors
        )

    async def async_step_pick_store(
        self, user_input: dict[str, Any] | None = None
    ) -> ConfigFlowResult:
        """Pick one store from the results."""
        if user_input is not None:
            self._location = self._locations[user_input[CONF_LOCATION_ID]]
            return await self.async_step_modality()
        return self.async_show_form(
            step_id="pick_store",
            data_schema=vol.Schema(
                {
                    vol.Required(CONF_LOCATION_ID): _location_selector(
                        list(self._locations.values())
                    )
                }
            ),
        )

    async def async_step_modality(
        self, user_input: dict[str, Any] | None = None
    ) -> ConfigFlowResult:
        """Choose pickup or delivery."""
        if user_input is not None:
            assert self._location is not None
            return self.async_create_entry(
                title=self._location.name,
                data={
                    **self._oauth_data,
                    CONF_LOCATION_ID: self._location.location_id,
                    CONF_LOCATION_NAME: self._location.name,
                    CONF_LOCATION_ADDRESS: self._location.address or "",
                    CONF_MODALITY: user_input[CONF_MODALITY],
                },
            )
        return self.async_show_form(
            step_id="modality",
            data_schema=vol.Schema(
                {
                    vol.Required(
                        CONF_MODALITY, default=DEFAULT_MODALITY
                    ): MODALITY_SELECTOR
                }
            ),
        )

    async def async_step_reauth(
        self, entry_data: Mapping[str, Any]
    ) -> ConfigFlowResult:
        """Start re-auth when the refresh token stops working."""
        return await self.async_step_reauth_confirm()

    async def async_step_user(
        self, user_input: dict[str, Any] | None = None
    ) -> ConfigFlowResult:
        """Explain the sign-in before starting it.

        On phones, the Companion app and the browser hand off during Kroger's
        sign-in and the flow often gets lost, so we recommend a computer.
        """
        if user_input is None:
            return self.async_show_form(step_id="user")
        return await self.async_step_pick_implementation()

    async def async_step_reauth_confirm(
        self, user_input: dict[str, Any] | None = None
    ) -> ConfigFlowResult:
        """Confirm re-auth."""
        if user_input is None:
            return self.async_show_form(step_id="reauth_confirm")
        return await self.async_step_pick_implementation()


def _notify_options(hass: HomeAssistant) -> list[str]:
    services = hass.services.async_services_for_domain("notify")
    return sorted(
        f"notify.{name}" for name in services if name.startswith("mobile_app_")
    )


def imap_entry_label(entry: ConfigEntry) -> str:
    """'<title> — folder: <folder> · search: <search>'.

    HA titles IMAP entries with the account username, so two connections to
    one mailbox look identical; folder and search tell them apart.
    """
    folder = entry.data.get("folder", "INBOX")
    search = entry.data.get("search", "UnSeen UnDeleted")
    return f"{entry.title} — folder: {folder} · search: {search}"


def imap_entry_options(hass: HomeAssistant) -> list[SelectOptionDict]:
    """IMAP entries to choose from, labelled with folder and search."""
    return [
        SelectOptionDict(value=entry.entry_id, label=imap_entry_label(entry))
        for entry in hass.config_entries.async_entries("imap")
    ]


def imap_entry_warnings(hass: HomeAssistant, entry_id: str) -> list[str]:
    """Problems with an IMAP entry that would make it miss order emails."""
    if not entry_id or (entry := hass.config_entries.async_get_entry(entry_id)) is None:
        return []
    warnings = []
    search = str(entry.data.get("search", "UnSeen UnDeleted"))
    folder = str(entry.data.get("folder", "INBOX"))
    if "unseen" in search.lower():
        warnings.append(
            f'Its search ("{search}") includes UnSeen: once you open a Kroger email '
            "on your phone, Home Assistant never sees it. Use a search like "
            'FROM "e.krogermail.com" instead.'
        )
    if folder.upper() == "INBOX":
        warnings.append(
            "It watches INBOX: archived emails (and Gmail receipts filed away by a "
            "filter) are missed. Use a label such as Kroger or [Gmail]/All Mail."
        )
    return warnings


class KrogerRestockOptionsFlow(OptionsFlowWithReload):
    """Change the store, modality and behaviour settings."""

    def __init__(self) -> None:
        """Initialize."""
        self._locations: dict[str, Location] = {}
        self._pending_options: dict[str, Any] | None = None

    def _get(self, key: str, default: Any) -> Any:
        if key in self.config_entry.options:
            return self.config_entry.options[key]
        return self.config_entry.data.get(key, default)

    async def async_step_init(
        self, user_input: dict[str, Any] | None = None
    ) -> ConfigFlowResult:
        """Choose what to change."""
        return self.async_show_menu(
            step_id="init",
            menu_options=[
                "settings",
                "store",
                "printing",
                "orders",
                "cart_check",
                "tandoor",
                "pantry",
            ],
        )

    async def async_step_settings(
        self, user_input: dict[str, Any] | None = None
    ) -> ConfigFlowResult:
        """General settings."""
        if user_input is not None:
            return self.async_create_entry(
                data={**self.config_entry.options, **user_input}
            )
        notify_choices = sorted(
            set(_notify_options(self.hass)) | set(self._get(CONF_NOTIFY_TARGETS, []))
        )
        schema = vol.Schema(
            {
                vol.Required(
                    CONF_MODALITY, default=self._get(CONF_MODALITY, DEFAULT_MODALITY)
                ): MODALITY_SELECTOR,
                vol.Required(
                    CONF_ORDER_DAYS, default=self._get(CONF_ORDER_DAYS, [])
                ): SelectSelector(
                    SelectSelectorConfig(
                        options=list(WEEKDAYS),
                        multiple=True,
                        translation_key=CONF_ORDER_DAYS,
                        mode=SelectSelectorMode.LIST,
                    )
                ),
                vol.Required(
                    CONF_LEAD_TIME_DAYS,
                    default=self._get(CONF_LEAD_TIME_DAYS, DEFAULT_LEAD_TIME_DAYS),
                ): NumberSelector(
                    NumberSelectorConfig(
                        min=0, max=6, step=1, mode=NumberSelectorMode.BOX
                    )
                ),
                vol.Required(
                    CONF_STOCK_CHECK_HOURS,
                    default=self._get(
                        CONF_STOCK_CHECK_HOURS, DEFAULT_STOCK_CHECK_HOURS
                    ),
                ): NumberSelector(
                    NumberSelectorConfig(
                        min=1,
                        max=48,
                        step=0.5,
                        unit_of_measurement="h",
                        mode=NumberSelectorMode.BOX,
                    )
                ),
                vol.Required(
                    CONF_GIVE_UP_DAYS,
                    default=self._get(CONF_GIVE_UP_DAYS, DEFAULT_GIVE_UP_DAYS),
                ): NumberSelector(
                    NumberSelectorConfig(
                        min=1,
                        max=365,
                        step=1,
                        unit_of_measurement="d",
                        mode=NumberSelectorMode.BOX,
                    )
                ),
                vol.Required(
                    CONF_DEBOUNCE_SECONDS,
                    default=self._get(CONF_DEBOUNCE_SECONDS, DEFAULT_DEBOUNCE_SECONDS),
                ): NumberSelector(
                    NumberSelectorConfig(
                        min=0,
                        max=30,
                        step=0.5,
                        unit_of_measurement="s",
                        mode=NumberSelectorMode.BOX,
                    )
                ),
                vol.Required(
                    CONF_NOTIFY_TARGETS, default=self._get(CONF_NOTIFY_TARGETS, [])
                ): SelectSelector(
                    SelectSelectorConfig(
                        options=notify_choices,
                        multiple=True,
                        custom_value=True,
                        mode=SelectSelectorMode.DROPDOWN,
                    )
                ),
                vol.Required(
                    CONF_NOTIFY_SCANS, default=self._get(CONF_NOTIFY_SCANS, False)
                ): BooleanSelector(),
                vol.Required(
                    CONF_LOOKUP_ELSEWHERE,
                    default=self._get(CONF_LOOKUP_ELSEWHERE, DEFAULT_LOOKUP_ELSEWHERE),
                ): BooleanSelector(),
            }
        )
        return self.async_show_form(step_id="settings", data_schema=schema)

    async def async_step_store(
        self, user_input: dict[str, Any] | None = None
    ) -> ConfigFlowResult:
        """Find a different store by ZIP code."""
        errors: dict[str, str] = {}
        if user_input is not None:
            if (zip_code := _valid_zip(user_input[CONF_ZIP_CODE])) is None:
                errors[CONF_ZIP_CODE] = "invalid_zip"
            else:
                api = self.config_entry.runtime_data.api
                locations, error = await _async_find_locations(api, zip_code)
                if error:
                    errors["base"] = error
                else:
                    self._locations = {loc.location_id: loc for loc in locations}
                    return await self.async_step_pick_store()
        return self.async_show_form(
            step_id="store", data_schema=ZIP_SCHEMA, errors=errors
        )

    async def async_step_pick_store(
        self, user_input: dict[str, Any] | None = None
    ) -> ConfigFlowResult:
        """Pick one store from the results."""
        if user_input is not None:
            location = self._locations[user_input[CONF_LOCATION_ID]]
            # The entry title follows the store; entity IDs don't change.
            self.hass.config_entries.async_update_entry(
                self.config_entry, title=location.name
            )
            return self.async_create_entry(
                data={
                    **self.config_entry.options,
                    CONF_LOCATION_ID: location.location_id,
                    CONF_LOCATION_NAME: location.name,
                    CONF_LOCATION_ADDRESS: location.address or "",
                }
            )
        return self.async_show_form(
            step_id="pick_store",
            data_schema=vol.Schema(
                {
                    vol.Required(CONF_LOCATION_ID): _location_selector(
                        list(self._locations.values())
                    )
                }
            ),
        )

    async def async_step_printing(
        self, user_input: dict[str, Any] | None = None
    ) -> ConfigFlowResult:
        """Receipt and PDF printer settings."""
        errors: dict[str, str] = {}
        if user_input is not None:
            url = (user_input.get(CONF_IPP_URL) or "").strip()
            if url and not url.lower().startswith(
                ("ipp://", "ipps://", "http://", "https://")
            ):
                errors[CONF_IPP_URL] = "invalid_ipp_url"
            else:
                data = {**self.config_entry.options, **user_input}
                data[CONF_RECEIPT_HOST] = (
                    user_input.get(CONF_RECEIPT_HOST) or ""
                ).strip()
                data[CONF_IPP_URL] = url
                data[CONF_RECEIPT_PORT] = int(user_input[CONF_RECEIPT_PORT])
                return self.async_create_entry(data=data)
        schema = vol.Schema(
            {
                vol.Optional(
                    CONF_RECEIPT_HOST,
                    description={"suggested_value": self._get(CONF_RECEIPT_HOST, "")},
                ): TextSelector(),
                vol.Required(
                    CONF_RECEIPT_PORT,
                    default=self._get(CONF_RECEIPT_PORT, DEFAULT_RECEIPT_PORT),
                ): NumberSelector(
                    NumberSelectorConfig(
                        min=1, max=65535, step=1, mode=NumberSelectorMode.BOX
                    )
                ),
                vol.Required(
                    CONF_PAPER_WIDTH,
                    default=self._get(CONF_PAPER_WIDTH, DEFAULT_PAPER_WIDTH),
                ): SelectSelector(
                    SelectSelectorConfig(
                        options=list(PAPER_WIDTHS),
                        translation_key=CONF_PAPER_WIDTH,
                        mode=SelectSelectorMode.LIST,
                    )
                ),
                vol.Optional(
                    CONF_IPP_URL,
                    description={"suggested_value": self._get(CONF_IPP_URL, "")},
                ): TextSelector(TextSelectorConfig(type=TextSelectorType.URL)),
                vol.Required(
                    CONF_SAVE_PDF, default=self._get(CONF_SAVE_PDF, DEFAULT_SAVE_PDF)
                ): BooleanSelector(),
            }
        )
        return self.async_show_form(
            step_id="printing", data_schema=schema, errors=errors
        )

    async def async_step_orders(
        self, user_input: dict[str, Any] | None = None
    ) -> ConfigFlowResult:
        """Order tracking from Kroger's emails via the IMAP integration."""
        if user_input is not None:
            data = {**self.config_entry.options, **user_input}
            data[CONF_IMAP_ENTRY] = user_input.get(CONF_IMAP_ENTRY) or ""
            data[CONF_EXTRA_SENDER_DOMAINS] = (
                user_input.get(CONF_EXTRA_SENDER_DOMAINS) or ""
            ).strip()
            warnings = imap_entry_warnings(self.hass, data[CONF_IMAP_ENTRY])
            if warnings:
                self._pending_options = data
                return await self.async_step_orders_confirm()
            return self.async_create_entry(data=data)
        schema = vol.Schema(
            {
                vol.Optional(
                    CONF_IMAP_ENTRY,
                    description={"suggested_value": self._get(CONF_IMAP_ENTRY, None)},
                ): SelectSelector(
                    SelectSelectorConfig(
                        options=imap_entry_options(self.hass),
                        mode=SelectSelectorMode.LIST,
                    )
                ),
                vol.Required(
                    CONF_NOTIFY_ORDERS,
                    default=self._get(CONF_NOTIFY_ORDERS, DEFAULT_NOTIFY_ORDERS),
                ): BooleanSelector(),
                vol.Optional(
                    CONF_EXTRA_SENDER_DOMAINS,
                    description={
                        "suggested_value": self._get(CONF_EXTRA_SENDER_DOMAINS, "")
                    },
                ): TextSelector(),
            }
        )
        return self.async_show_form(step_id="orders", data_schema=schema)

    async def async_step_orders_confirm(
        self, user_input: dict[str, Any] | None = None
    ) -> ConfigFlowResult:
        """Warn about an IMAP entry that will miss order emails."""
        data = self._pending_options or {}
        if user_input is not None:
            return self.async_create_entry(data=data)
        warnings = imap_entry_warnings(self.hass, data.get(CONF_IMAP_ENTRY, ""))
        return self.async_show_form(
            step_id="orders_confirm",
            data_schema=vol.Schema({}),
            description_placeholders={
                "warnings": "\n".join(f"- {w}" for w in warnings)
            },
        )

    async def async_step_cart_check(
        self, user_input: dict[str, Any] | None = None
    ) -> ConfigFlowResult:
        """Weekly "does this match your Kroger cart?" prompt."""
        if user_input is not None:
            return self.async_create_entry(
                data={**self.config_entry.options, **user_input}
            )
        schema = vol.Schema(
            {
                vol.Required(
                    CONF_CART_CHECK, default=self._get(CONF_CART_CHECK, False)
                ): BooleanSelector(),
                vol.Required(
                    CONF_CART_CHECK_HOURS,
                    default=self._get(CONF_CART_CHECK_HOURS, DEFAULT_CART_CHECK_HOURS),
                ): NumberSelector(
                    NumberSelectorConfig(
                        min=1,
                        max=72,
                        step=1,
                        unit_of_measurement="h",
                        mode=NumberSelectorMode.BOX,
                    )
                ),
                vol.Required(
                    CONF_CART_CHECK_DAY,
                    default=self._get(CONF_CART_CHECK_DAY, DEFAULT_CART_CHECK_DAY),
                ): SelectSelector(
                    SelectSelectorConfig(
                        options=list(WEEKDAYS),
                        translation_key=CONF_ORDER_DAYS,
                        mode=SelectSelectorMode.DROPDOWN,
                    )
                ),
                vol.Required(
                    CONF_CART_CHECK_TIME,
                    default=self._get(CONF_CART_CHECK_TIME, DEFAULT_CART_CHECK_TIME),
                ): TimeSelector(),
            }
        )
        return self.async_show_form(step_id="cart_check", data_schema=schema)

    async def async_step_tandoor(
        self, user_input: dict[str, Any] | None = None
    ) -> ConfigFlowResult:
        """Tandoor Recipes connection (optional)."""
        errors: dict[str, str] = {}
        current_token = self._get(CONF_TANDOOR_TOKEN, "")
        if user_input is not None:
            url = str(user_input.get(CONF_TANDOOR_URL) or "").strip()
            token = (
                str(user_input.get(CONF_TANDOOR_TOKEN) or "").strip() or current_token
            )
            values = {
                CONF_TANDOOR_URL: url,
                CONF_TANDOOR_TOKEN: token if url else "",
                CONF_TANDOOR_POLL: int(user_input[CONF_TANDOOR_POLL]),
                CONF_TANDOOR_CHECK_OFF: bool(user_input[CONF_TANDOOR_CHECK_OFF]),
            }
            if url:
                if not token:
                    errors[CONF_TANDOOR_TOKEN] = "token_required"
                else:
                    try:
                        await TandoorClient(
                            async_get_clientsession(self.hass), url, token
                        ).async_validate()
                    except ConnectionProblem as err:
                        errors["base"] = err.kind
            if not errors:
                return self.async_create_entry(
                    data={**self.config_entry.options, **values}
                )
        schema = vol.Schema(
            {
                vol.Optional(
                    CONF_TANDOOR_URL,
                    description={"suggested_value": self._get(CONF_TANDOOR_URL, "")},
                ): TextSelector(TextSelectorConfig(type=TextSelectorType.URL)),
                vol.Optional(CONF_TANDOOR_TOKEN): TextSelector(
                    TextSelectorConfig(type=TextSelectorType.PASSWORD)
                ),
                vol.Required(
                    CONF_TANDOOR_POLL,
                    default=self._get(CONF_TANDOOR_POLL, DEFAULT_TANDOOR_POLL),
                ): NumberSelector(
                    NumberSelectorConfig(
                        min=5,
                        max=240,
                        step=5,
                        unit_of_measurement="min",
                        mode=NumberSelectorMode.BOX,
                    )
                ),
                vol.Required(
                    CONF_TANDOOR_CHECK_OFF,
                    default=self._get(CONF_TANDOOR_CHECK_OFF, True),
                ): BooleanSelector(),
            }
        )
        return self.async_show_form(
            step_id="tandoor",
            data_schema=schema,
            errors=errors,
            description_placeholders={
                "example": DEFAULT_TANDOOR_URL,
                "token_saved": "yes" if current_token else "no",
            },
        )

    async def async_step_pantry(
        self, user_input: dict[str, Any] | None = None
    ) -> ConfigFlowResult:
        """Grocy pantry connection (optional, read-only)."""
        errors: dict[str, str] = {}
        current_key = self._get(CONF_GROCY_KEY, "")
        if user_input is not None:
            url = str(user_input.get(CONF_GROCY_URL) or "").strip()
            key = str(user_input.get(CONF_GROCY_KEY) or "").strip() or current_key
            values = {
                CONF_GROCY_URL: url,
                CONF_GROCY_KEY: key if url else "",
                CONF_PANTRY_CHECK: user_input[CONF_PANTRY_CHECK],
            }
            if url:
                if not key:
                    errors[CONF_GROCY_KEY] = "key_required"
                else:
                    try:
                        await GrocyClient(
                            async_get_clientsession(self.hass), url, key
                        ).async_validate()
                    except ConnectionProblem as err:
                        errors["base"] = err.kind
            if not errors:
                return self.async_create_entry(
                    data={**self.config_entry.options, **values}
                )
        schema = vol.Schema(
            {
                vol.Optional(
                    CONF_GROCY_URL,
                    description={"suggested_value": self._get(CONF_GROCY_URL, "")},
                ): TextSelector(TextSelectorConfig(type=TextSelectorType.URL)),
                vol.Optional(CONF_GROCY_KEY): TextSelector(
                    TextSelectorConfig(type=TextSelectorType.PASSWORD)
                ),
                vol.Required(
                    CONF_PANTRY_CHECK,
                    default=self._get(CONF_PANTRY_CHECK, PANTRY_ASK),
                ): SelectSelector(
                    SelectSelectorConfig(
                        options=list(PANTRY_MODES),
                        translation_key=CONF_PANTRY_CHECK,
                        mode=SelectSelectorMode.LIST,
                    )
                ),
            }
        )
        return self.async_show_form(
            step_id="pantry",
            data_schema=schema,
            errors=errors,
            description_placeholders={
                "example": DEFAULT_GROCY_URL,
                "key_saved": "yes" if current_key else "no",
            },
        )
