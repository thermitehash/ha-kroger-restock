"""Rank Kroger search results by the household's own history.

Order: products bought before (most often, then most recent), then products
added to the cart before or scanned before, then the linked Grocy product's
barcode, then the brand bought before for similar products, then Kroger's
own order. Out-of-stock products are never recommended (they're kept in the
list, marked, and the next in-stock one is recommended).
"""

from __future__ import annotations

from collections.abc import Iterable
from dataclasses import dataclass
from datetime import datetime
from typing import Any

from .api import Product
from .pantry import normalise_name

# Bought at least this often (and in stock) before a recommendation may be
# used without a tap, in "Order the shortfall automatically" mode.
AUTO_USE_MIN_PURCHASES = 3


@dataclass(slots=True)
class History:
    """What the household did before (all stored on Home Assistant)."""

    # product_id -> {"count": int, "first": iso, "last": iso, "brand": str|None}
    purchases: dict[str, dict[str, Any]]
    # product_id -> times pushed to the Kroger cart
    cart: dict[str, int]
    # product IDs that a scanned barcode matched (barcode memory)
    scanned: set[str]
    # product IDs from the linked Grocy product's barcodes
    pantry: set[str]


@dataclass(slots=True)
class Ranked:
    """One search result, with why it's where it is."""

    product: Product
    tier: int  # 0 bought, 1 cart/scanned, 2 pantry barcode, 3 brand, 4 none
    reason: str
    bought: int


def _date_label(iso: str | None) -> str:
    try:
        when = datetime.fromisoformat(str(iso))
    except TypeError, ValueError:
        return ""
    return f"{when:%b} {when.day}"


def _brands_for(
    food_name: str, history: History, known: dict[str, Product]
) -> set[str]:
    """Brands bought before for products sharing a word with the food."""
    words = set(normalise_name(food_name).split())
    brands: set[str] = set()
    for product_id, entry in history.purchases.items():
        brand = entry.get("brand")
        if not brand:
            continue
        product = known.get(product_id)
        name = product.description if product else entry.get("name", "")
        if not words or words & set(normalise_name(f"{brand} {name}").split()):
            brands.add(str(brand).lower())
    return brands


def rank(food_name: str, products: Iterable[Product], history: History) -> list[Ranked]:
    """Products in recommendation order (stable within a tier: Kroger's order)."""
    products = list(products)
    known = {p.product_id: p for p in products}
    brands = _brands_for(food_name, history, known)
    ranked: list[Ranked] = []
    for p in products:
        bought = history.purchases.get(p.product_id)
        if bought and int(bought.get("count") or 0) > 0:
            count = int(bought["count"])
            last = _date_label(bought.get("last"))
            reason = f"Bought {count}×" + (f" · last {last}" if last else "")
            ranked.append(Ranked(p, 0, reason, count))
        elif history.cart.get(p.product_id):
            ranked.append(Ranked(p, 1, "Added to your cart before", 0))
        elif p.product_id in history.scanned:
            ranked.append(Ranked(p, 1, "Scanned before", 0))
        elif p.product_id in history.pantry:
            ranked.append(Ranked(p, 2, "In your pantry", 0))
        elif p.brand and p.brand.lower() in brands:
            ranked.append(Ranked(p, 3, f"{p.brand}, a brand you buy", 0))
        else:
            ranked.append(Ranked(p, 4, "", 0))

    def key(r: Ranked) -> tuple[int, int, str]:
        last = ""
        if r.tier == 0:
            last = str(history.purchases[r.product.product_id].get("last") or "")
        # bought: more often first, then more recent; others keep Kroger order
        return (r.tier, -r.bought, _invert(last))

    return sorted(ranked, key=key)


def _invert(iso: str) -> str:
    """Sort key that puts later ISO dates first."""
    return "".join(chr(0x10FFFF - ord(c)) for c in iso)


def recommendation(ranked: list[Ranked]) -> Ranked | None:
    """Return the first in-stock result with a history reason (None without history)."""
    for r in ranked:
        if r.tier < 4 and r.product.in_stock:
            return r
    return None


def may_auto_use(pick: Ranked | None, *, auto_mode: bool) -> bool:
    """Use a recommendation without a tap only when all three conditions hold."""
    return bool(
        auto_mode
        and pick is not None
        and pick.tier == 0
        and pick.bought >= AUTO_USE_MIN_PURCHASES
        and pick.product.in_stock
    )
