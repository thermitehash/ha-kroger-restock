"""Constants for the Kroger Restock integration."""

from __future__ import annotations

from enum import StrEnum
from typing import Final

DOMAIN: Final = "kroger_restock"

API_BASE_URL: Final = "https://api.kroger.com/v1"
OAUTH2_AUTHORIZE: Final = f"{API_BASE_URL}/connect/oauth2/authorize"
OAUTH2_TOKEN: Final = f"{API_BASE_URL}/connect/oauth2/token"

SCOPE_PRODUCT: Final = "product.compact"
SCOPE_CART: Final = "cart.basic:write"
SCOPE_PROFILE: Final = "profile.compact"
OAUTH2_SCOPES: Final = (SCOPE_PRODUCT, SCOPE_CART, SCOPE_PROFILE)

# Config entry data / options keys
CONF_LOCATION_ID: Final = "location_id"
CONF_LOCATION_NAME: Final = "location_name"
CONF_LOCATION_ADDRESS: Final = "location_address"
CONF_ZIP_CODE: Final = "zip_code"
CONF_MODALITY: Final = "modality"
CONF_DEBOUNCE_SECONDS: Final = "debounce_seconds"
CONF_STOCK_CHECK_HOURS: Final = "stock_check_hours"
CONF_GIVE_UP_DAYS: Final = "give_up_days"
CONF_ORDER_DAYS: Final = "order_days"
CONF_LEAD_TIME_DAYS: Final = "lead_time_days"
CONF_NOTIFY_TARGETS: Final = "notify_targets"
CONF_NOTIFY_SCANS: Final = "notify_scans"
# Look up unmatched barcodes in free outside databases (name + store links).
CONF_LOOKUP_ELSEWHERE: Final = "lookup_elsewhere"
DEFAULT_LOOKUP_ELSEWHERE: Final = True
CONF_CART_CHECK: Final = "cart_check"
CONF_CART_CHECK_HOURS: Final = "cart_check_hours_before"
CONF_CART_CHECK_DAY: Final = "cart_check_day"
CONF_CART_CHECK_TIME: Final = "cart_check_time"
DEFAULT_CART_CHECK_HOURS: Final = 6
DEFAULT_CART_CHECK_DAY: Final = "sat"
DEFAULT_CART_CHECK_TIME: Final = "18:00:00"
CONF_RECEIPT_HOST: Final = "receipt_host"
CONF_RECEIPT_PORT: Final = "receipt_port"
CONF_PAPER_WIDTH: Final = "paper_width"
CONF_IPP_URL: Final = "ipp_url"
CONF_SAVE_PDF: Final = "save_pdf"
CONF_IMAP_ENTRY: Final = "imap_entry"
CONF_READD_SHORTED: Final = "readd_shorted"
CONF_NOTIFY_ORDERS: Final = "notify_orders"
CONF_EXTRA_SENDER_DOMAINS: Final = "extra_sender_domains"
DEFAULT_READD_SHORTED: Final = False
DEFAULT_NOTIFY_ORDERS: Final = True

DEFAULT_RECEIPT_PORT: Final = 9100
DEFAULT_PAPER_WIDTH: Final = "80"
PAPER_WIDTHS: Final = ("58", "80")
DEFAULT_SAVE_PDF: Final = True
PDF_SUBDIR: Final = "kroger_restock"

# Option values (lowercase for translations); the API wants them uppercased.
MODALITY_PICKUP: Final = "pickup"
MODALITY_DELIVERY: Final = "delivery"
MODALITIES: Final = (MODALITY_PICKUP, MODALITY_DELIVERY)

DEFAULT_MODALITY: Final = MODALITY_PICKUP
DEFAULT_DEBOUNCE_SECONDS: Final = 3.0
DEFAULT_STOCK_CHECK_HOURS: Final = 3.0
DEFAULT_GIVE_UP_DAYS: Final = 30
DEFAULT_LEAD_TIME_DAYS: Final = 1

WEEKDAYS: Final = ("mon", "tue", "wed", "thu", "fri", "sat", "sun")

STORAGE_VERSION: Final = 1
STORAGE_MINOR_VERSION: Final = 9

EVENT_SCANNED: Final = f"{DOMAIN}_scanned"
EVENT_BACK_IN_STOCK: Final = f"{DOMAIN}_back_in_stock"
EVENT_ORDER_UPDATE: Final = f"{DOMAIN}_order_update"
EVENT_RECEIVED: Final = f"{DOMAIN}_received"
EVENT_UNTRACKED: Final = f"{DOMAIN}_untracked_items"
EVENT_TANDOOR_IMPORTED: Final = f"{DOMAIN}_tandoor_imported"

# Services
SERVICE_SCAN_UPC: Final = "scan_upc"
SERVICE_ADD_ITEM: Final = "add_item"
SERVICE_RESOLVE_ITEM: Final = "resolve_item"
SERVICE_SYNC: Final = "sync"
SERVICE_READD_ITEM: Final = "readd_item"
SERVICE_CHECK_STOCK: Final = "check_stock"
SERVICE_PRINT_LIST: Final = "print_list"
SERVICE_MARK_CART_RECEIVED: Final = "mark_cart_received"
SERVICE_CHECK_CART_ITEM: Final = "check_cart_item"
SERVICE_CART_CHECK: Final = "cart_check"
SERVICE_SET_QUANTITY: Final = "set_quantity"
SERVICE_SEARCH_PRODUCTS: Final = "search_products"
SERVICE_LOOKUP_PRODUCT: Final = "lookup_product"
SERVICE_IMPORT_TANDOOR: Final = "import_tandoor"
SERVICE_LINK_PANTRY: Final = "link_pantry"
SERVICE_PANTRY_DECISION: Final = "pantry_decision"
SERVICE_SEARCH_PANTRY: Final = "search_pantry"
SERVICE_FORGET_HISTORY: Final = "forget_purchase_history"
ATTR_GROCY_PRODUCT_ID: Final = "grocy_product_id"
ATTR_DECISION: Final = "decision"
DECISION_ORDER: Final = "order"
DECISION_SKIP: Final = "skip"
DECISION_HAVE_IT: Final = "have_it"
PANTRY_DECISIONS: Final = (DECISION_ORDER, DECISION_SKIP, DECISION_HAVE_IT)
# Confirm the picker: one or more products, each with a quantity.
SERVICE_CHOOSE_PRODUCTS: Final = "choose_products"
ATTR_PICKS: Final = "picks"
# Confirm the quantity of an item whose package size couldn't be compared.
SERVICE_CONFIRM_QUANTITY: Final = "confirm_quantity"
# Order every Tandoor item still waiting for a pantry link.
SERVICE_ORDER_UNLINKED: Final = "order_not_in_pantry"
# A Tandoor item that's already in the cart: Add more / Skip.
SERVICE_ALREADY_IN_CART: Final = "already_in_cart_decision"
DECISION_ADD_MORE: Final = "add_more"
ALREADY_IN_CART_DECISIONS: Final = (DECISION_ADD_MORE, DECISION_SKIP)

# Tandoor Recipes / Grocy (options)
CONF_TANDOOR_URL: Final = "tandoor_url"
CONF_TANDOOR_TOKEN: Final = "tandoor_token"
CONF_TANDOOR_POLL: Final = "tandoor_poll_minutes"
CONF_TANDOOR_CHECK_OFF: Final = "tandoor_check_off"
CONF_GROCY_URL: Final = "grocy_url"
CONF_GROCY_KEY: Final = "grocy_api_key"
CONF_PANTRY_CHECK: Final = "pantry_check"
PANTRY_OFF: Final = "off"
PANTRY_ASK: Final = "ask"
PANTRY_AUTO: Final = "auto"
PANTRY_MODES: Final = (PANTRY_OFF, PANTRY_ASK, PANTRY_AUTO)
DEFAULT_TANDOOR_POLL: Final = 15
DEFAULT_TANDOOR_URL: Final = "http://db21ed7f-tandoor-recipes"
DEFAULT_GROCY_URL: Final = "http://a0d7b954-grocy"
SERVICE_RECENT_RECEIVED: Final = "recent_received"
ATTR_DAYS: Final = "days"
LOOKUP_CACHE_DAYS: Final = 7
RECEIVED_LOG_DAYS: Final = 14
ATTR_QUERY: Final = "query"
ATTR_LIMIT: Final = "limit"

PRINT_RECEIPT: Final = "receipt"
PRINT_PDF: Final = "pdf"
PRINT_BOTH: Final = "both"
PRINT_TARGETS: Final = (PRINT_RECEIPT, PRINT_PDF, PRINT_BOTH)

ATTR_CONFIG_ENTRY_ID: Final = "config_entry_id"
ATTR_UPC: Final = "upc"
ATTR_QUANTITY: Final = "quantity"
ATTR_SOURCE: Final = "source"
ATTR_NAME: Final = "name"
ATTR_ITEM_ID: Final = "item_id"
ATTR_PRODUCT_ID: Final = "product_id"
ATTR_TARGET: Final = "target"
ATTR_MISSING: Final = "missing"
ATTR_ALREADY_IN_CART: Final = "already_in_cart"
ATTR_ACTION: Final = "action"
ATTR_URL: Final = "url"

SEARCH_LIMIT: Final = 10
MAX_REVIEW_CANDIDATES: Final = 5
PRODUCT_CACHE_SECONDS: Final = 600
MISS_CACHE_SECONDS: Final = 86_400


class ItemStatus(StrEnum):
    """Lifecycle status of a list item."""

    UNMATCHED = "unmatched"
    NEEDS_REVIEW = "needs_review"
    WAITING = "waiting"
    HELD = "held"
    IN_CART = "in_cart"
    RECEIVED = "received"
    # Saved just before the cart call; becomes in_cart after Kroger's 204.
    PUSHING = "pushing"
    # A push was interrupted (restart, crash, timeout): it may or may not be
    # in the Kroger cart. The user confirms, pushes again, or removes it.
    CHECK_CART = "check_cart"
    # Imported from Tandoor, and the pantry (Grocy) has enough.
    IN_PANTRY = "in_pantry"
    # Imported from Tandoor; amounts can't be compared (or Grocy didn't
    # answer) and the pantry has some: Order / Skip / Have it.
    CHECK_PANTRY = "check_pantry"
    # Imported from Tandoor; no Grocy product linked yet.
    LINK_PANTRY = "link_pantry"
    # Matched, but the package size couldn't be compared with the need
    # ("suggest 1"): waits for the quantity to be confirmed (Ask when unsure).
    CONFIRM_QUANTITY = "confirm_quantity"


ACTIVE_STATUSES: Final = frozenset(
    {
        ItemStatus.UNMATCHED,
        ItemStatus.NEEDS_REVIEW,
        ItemStatus.WAITING,
        ItemStatus.HELD,
        ItemStatus.IN_CART,
        ItemStatus.PUSHING,
        ItemStatus.CHECK_CART,
        ItemStatus.IN_PANTRY,
        ItemStatus.CHECK_PANTRY,
        ItemStatus.LINK_PANTRY,
        ItemStatus.CONFIRM_QUANTITY,
    }
)

# Items waiting for the user to decide something.
DECISION_STATUSES: Final = frozenset(
    {
        ItemStatus.NEEDS_REVIEW,
        ItemStatus.CHECK_PANTRY,
        ItemStatus.LINK_PANTRY,
        ItemStatus.CONFIRM_QUANTITY,
    }
)

# Kroger Restock sent (or may have sent) these to the Kroger cart.
CART_STATUSES: Final = frozenset(
    {ItemStatus.IN_CART, ItemStatus.PUSHING, ItemStatus.CHECK_CART}
)

CHECK_CART_CONFIRM: Final = "confirm"
CHECK_CART_PUSH: Final = "push_again"
CHECK_CART_REMOVE: Final = "remove"
CHECK_CART_ACTIONS: Final = (CHECK_CART_CONFIRM, CHECK_CART_PUSH, CHECK_CART_REMOVE)


class ItemSource(StrEnum):
    """Where an item came from."""

    SCAN = "scan"
    SHORTCUT = "shortcut"
    ESPHOME = "esphome"
    MANUAL = "manual"
    ASSIST = "assist"
    CARD = "card"
    TANDOOR = "tandoor"


class ScanResult(StrEnum):
    """Result reported for a scan or add."""

    IN_CART = "in_cart"
    WAITING = "waiting"
    UNMATCHED = "unmatched"
    NEEDS_REVIEW = "needs_review"
    DUPLICATE = "duplicate"
    IGNORED = "ignored"


IGNORED_MESSAGE: Final = (
    "Ignored a QR or non-product code - aim at the barcode and cover any QR code"
)
IGNORED_NOTIFY_INTERVAL: Final = 30.0  # seconds between "ignored" notifications
LINK_IGNORED_MESSAGE: Final = "Ignored a link that isn't a Kroger product page"
SCAN_NOTIFICATION_TAG: Final = "kroger_restock_scan"


class StockLevel(StrEnum):
    """Kroger inventory stock levels."""

    HIGH = "HIGH"
    LOW = "LOW"
    TEMPORARILY_OUT_OF_STOCK = "TEMPORARILY_OUT_OF_STOCK"
