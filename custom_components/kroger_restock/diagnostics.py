"""Diagnostics with tokens and personal data redacted."""

from __future__ import annotations

from typing import Any

from homeassistant.components.diagnostics import async_redact_data
from homeassistant.core import HomeAssistant

from . import KrogerConfigEntry

TO_REDACT_ENTRY = {
    "token",
    "access_token",
    "refresh_token",
    "id_token",
    "unique_id",
    "location_id",
    "location_name",
    "location_address",
    "zip_code",
    "notify_targets",
    "tandoor_url",
    "tandoor_token",
    "grocy_url",
    "grocy_api_key",
}
# order_ref is the Kroger order number an item was part of.
TO_REDACT_ITEM = {"note", "image_url", "order_ref"}


def _count(value: Any) -> int:
    """Length of a list that may be None ("unknown") or missing."""
    return len(value) if isinstance(value, list) else 0


async def async_get_config_entry_diagnostics(
    hass: HomeAssistant, entry: KrogerConfigEntry
) -> dict[str, Any]:
    """Return diagnostics for a config entry."""
    coordinator = entry.runtime_data.coordinator
    api = entry.runtime_data.api
    return {
        "entry": {
            "title": "**REDACTED**",
            "unique_id": "**REDACTED**",
            "data": async_redact_data(dict(entry.data), TO_REDACT_ENTRY),
            "options": async_redact_data(dict(entry.options), TO_REDACT_ENTRY),
        },
        "api": {
            "calls_today": dict(api.call_counts),
            "products_use_app_token": api.products_use_app_token,
        },
        "counts": {
            status: coordinator.count(status)
            for status in (
                "unmatched",
                "needs_review",
                "waiting",
                "held",
                "in_cart",
                "received",
            )
        },
        "barcode_cache_size": len(coordinator.data.barcode_cache),
        "orders": [
            {
                "status": o.status,
                "updated": o.updated_at.isoformat(),
                # None means no email ever said (the usual case): count as 0.
                "shorted": _count(o.shorted),
                "substitutions": _count(o.substitutions),
                "item_count": o.item_count,
                "tracked_units": o.tracked_units,
                "untracked_count": o.untracked_count,
                "stock_checked": o.stock_checked_at is not None,
                "out_of_stock": len(o.out_of_stock),
            }
            for o in coordinator.data.orders
        ],
        "seen_emails": len(coordinator.data.seen_emails),
        "tandoor": {
            "imported_entries": len(coordinator.data.tandoor.get("entries", {})),
            "food_links": len(coordinator.data.tandoor.get("food_links", {})),
            "food_matches": len(coordinator.data.tandoor.get("food_matches", {})),
            "pending_checkoffs": len(
                coordinator.data.tandoor.get("pending_checkoffs", [])
            ),
            "last_import": coordinator.data.tandoor.get("last_import"),
            "error": coordinator.data.tandoor.get("last_error"),
            "pantry_error": coordinator.data.tandoor.get("pantry_error"),
        },
        "purchase_tally_size": len(coordinator.data.purchase_tally),
        "cart_tally_size": len(coordinator.data.cart_tally),
        "items": [
            async_redact_data(item.as_dict(), TO_REDACT_ITEM)
            for item in coordinator.items
        ],
    }
