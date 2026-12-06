"""Other stores for a barcode that isn't in the Kroger catalog.

When a scan has no Kroger match, we try to name the product from free,
keyless barcode databases and offer links to look for it at Target,
Walmart, Amazon, CVS and Walgreens.

Name lookups (no API keys, no sign-up):

* Open Food Facts, then Open Beauty Facts, then Open Products Facts: open
  databases, best for groceries, then toiletries, then everything else.
* UPCitemdb's free "trial" endpoint (100 lookups a day per IP address):
  general merchandise, and often the product's Amazon ASIN.

UPCitemdb also lists which stores have sold this exact barcode. Those
stores are "carried" (lit on the card and listed first); the others are
dimmed, not hidden, since the list is often incomplete. This is not live
stock: none of these stores offers stock without a business API key.

Links come in two kinds, and the card says which:

* ``product``: the product's own page. Only Amazon, from the ASIN
  (``amazon.com/dp/<ASIN>``). UPCitemdb's other store links are affiliate
  redirects that were often stale (Target's went to the home page), so they
  are not used.
* ``search``: the store's own search, for the barcode where the store's
  search finds products by barcode (Target and CVS, checked by hand), and
  otherwise for the product's name (Walmart's search finds nothing for a
  barcode). With no name, every store searches for the barcode.

The functions here have no Home Assistant dependencies.
"""

from __future__ import annotations

import asyncio
from dataclasses import dataclass
import logging
import re
from typing import Any
from urllib.parse import quote_plus

import aiohttp

from .barcode import expand_upc_e

_LOGGER = logging.getLogger(__name__)

TIMEOUT = aiohttp.ClientTimeout(total=10)

OPEN_FACTS_HOSTS: tuple[tuple[str, str], ...] = (
    ("world.openfoodfacts.org", "Open Food Facts"),
    ("world.openbeautyfacts.org", "Open Beauty Facts"),
    ("world.openproductsfacts.org", "Open Products Facts"),
)
UPCITEMDB_URL = "https://api.upcitemdb.com/prod/trial/lookup"
UPCITEMDB = "UPCitemdb"
# Open Food Facts asks every client to name itself.
USER_AGENT = "KrogerRestock (https://github.com/thermitehash/ha-kroger-restock)"

_ASIN = re.compile(r"^[A-Z0-9]{10}$")


@dataclass(frozen=True, slots=True)
class Store:
    """A store we link to."""

    key: str
    label: str
    # Search URL; {q} is the URL-encoded search text.
    search: str
    # True if the store's search finds a product by its barcode.
    barcode_search: bool
    # The store's web domain, as UPCitemdb lists it in a product's offers.
    domain: str


STORES: tuple[Store, ...] = (
    Store(
        "target",
        "Target",
        "https://www.target.com/s?searchTerm={q}",
        True,
        "target.com",
    ),
    Store(
        "walmart",
        "Walmart",
        "https://www.walmart.com/search?q={q}",
        False,
        "walmart.com",
    ),
    Store("amazon", "Amazon", "https://www.amazon.com/s?k={q}", False, "amazon.com"),
    Store("cvs", "CVS", "https://www.cvs.com/search?searchTerm={q}", True, "cvs.com"),
    Store(
        "walgreens",
        "Walgreens",
        "https://www.walgreens.com/search/results.jsp?Ntt={q}",
        False,
        "walgreens.com",
    ),
)


@dataclass(frozen=True, slots=True)
class ProductInfo:
    """What a barcode database knows about a product."""

    name: str
    brand: str | None = None
    size: str | None = None
    source: str = ""
    asin: str | None = None
    # Which of our stores are known to sell this exact barcode (store keys),
    # from UPCitemdb's offers and the Amazon ASIN. None: no store data at all
    # (only UPCitemdb has it), so nothing is lit or dimmed.
    carried: tuple[str, ...] | None = None


def barcode_for_lookup(digits: str) -> str:
    """Return the code to look up: UPC-A (12 digits) or EAN-13.

    Extra leading zeros (GTIN-14, Kroger-style padding) are dropped, and an
    8-digit UPC-E is expanded to its UPC-A.
    """
    if len(digits) == 8 and (upc_a := expand_upc_e(digits)):
        return upc_a
    code = digits.lstrip("0")
    if len(code) <= 12:
        return code.zfill(12)
    return code.zfill(13)


def _clean(text: Any) -> str | None:
    if not isinstance(text, str):
        return None
    text = " ".join(text.split()).strip(" ,;-")
    return text or None


def display_name(info: ProductInfo) -> str:
    """'Brand Name', without repeating a brand the name already starts with."""
    name = info.name
    brand = info.brand
    if brand and not name.casefold().startswith(brand.casefold()):
        name = f"{brand} {name}"
    return name


def search_text(info: ProductInfo | None) -> str | None:
    """Words to search a store for: brand, name and size."""
    if info is None:
        return None
    text = display_name(info)
    if info.size and info.size.casefold() not in text.casefold():
        text = f"{text} {info.size}"
    return text


def store_links(upc: str, info: ProductInfo | None) -> list[dict[str, Any]]:
    """One link per store: stores known to carry it first, then store order.

    ``carried`` is True for a store known to sell this barcode, False for one
    that isn't listed, and None when there's no store data to go by.
    """
    words = search_text(info)
    carried = info.carried if info else None
    links: list[dict[str, Any]] = []
    for store in STORES:
        link: dict[str, Any]
        if store.key == "amazon" and info and info.asin:
            link = {
                "store": store.key,
                "label": store.label,
                "kind": "product",
                "url": f"https://www.amazon.com/dp/{info.asin}",
            }
        else:
            by_barcode = store.barcode_search or not words
            query = upc if by_barcode else words
            link = {
                "store": store.key,
                "label": store.label,
                "kind": "search",
                "query": "barcode" if by_barcode else "name",
                "url": store.search.format(q=quote_plus(query)),
            }
        link["carried"] = None if carried is None else store.key in carried
        links.append(link)
    # Stable: carried stores first, each group in store order.
    links.sort(key=lambda link: link["carried"] is not True)
    return links


def carried_by(offers: Any, asin: str | None) -> tuple[str, ...]:
    """Store keys whose domain appears in UPCitemdb's offers (plus Amazon by ASIN)."""
    domains: set[str] = set()
    if isinstance(offers, list):
        for offer in offers:
            if isinstance(offer, dict) and isinstance(offer.get("domain"), str):
                domains.add(offer["domain"].lower().removeprefix("www."))
    return tuple(
        store.key
        for store in STORES
        if store.domain in domains or (store.key == "amazon" and asin)
    )


def suggestions(upc: str, info: ProductInfo | None) -> dict[str, Any]:
    """Build what the list item keeps and the card shows."""
    return {
        "upc": upc,
        "name": display_name(info) if info else None,
        "size": info.size if info else None,
        "source": info.source if info else None,
        # Stores known to sell this barcode (UPCitemdb); None = no store data.
        "carried": list(info.carried) if info and info.carried is not None else None,
        "stores": store_links(upc, info),
    }


def parse_open_facts(data: Any, source: str) -> ProductInfo | None:
    """Read an Open Food/Beauty/Products Facts v2 product response."""
    if not isinstance(data, dict) or data.get("status") != 1:
        return None
    product = data.get("product")
    if not isinstance(product, dict):
        return None
    name = _clean(product.get("product_name_en")) or _clean(product.get("product_name"))
    if not name:
        return None
    brands = _clean(product.get("brands"))
    brand = _clean(brands.split(",")[0]) if brands else None
    return ProductInfo(
        name=name, brand=brand, size=_clean(product.get("quantity")), source=source
    )


def parse_upcitemdb(data: Any) -> ProductInfo | None:
    """Read a UPCitemdb lookup response."""
    if not isinstance(data, dict) or data.get("code") != "OK":
        return None
    items = data.get("items")
    if not isinstance(items, list) or not items or not isinstance(items[0], dict):
        return None
    item = items[0]
    name = _clean(item.get("title"))
    if not name:
        return None
    asin = item.get("asin")
    asin = asin if isinstance(asin, str) and _ASIN.match(asin) else None
    return ProductInfo(
        name=name,
        brand=_clean(item.get("brand")),
        size=_clean(item.get("size")),
        source=UPCITEMDB,
        asin=asin,
        carried=carried_by(item.get("offers"), asin),
    )


async def _get_json(
    session: aiohttp.ClientSession,
    url: str,
    params: dict[str, str],
    headers: dict[str, str],
) -> Any:
    try:
        async with session.get(
            url, params=params, headers=headers, timeout=TIMEOUT
        ) as resp:
            if resp.status != 200:
                _LOGGER.debug("Barcode lookup %s: HTTP %s", url, resp.status)
                return None
            return await resp.json(content_type=None)
    except (TimeoutError, aiohttp.ClientError, ValueError) as err:
        _LOGGER.debug("Barcode lookup %s failed: %s", url, err)
        return None


async def _open_facts(
    session: aiohttp.ClientSession, code: str, user_agent: str
) -> ProductInfo | None:
    params = {"fields": "product_name,product_name_en,brands,quantity"}
    for host, source in OPEN_FACTS_HOSTS:
        data = await _get_json(
            session,
            f"https://{host}/api/v2/product/{code}.json",
            params,
            {"User-Agent": user_agent},
        )
        if info := parse_open_facts(data, source):
            return info
    return None


async def _upcitemdb(
    session: aiohttp.ClientSession, code: str, user_agent: str
) -> ProductInfo | None:
    data = await _get_json(
        session,
        UPCITEMDB_URL,
        {"upc": code},
        {"User-Agent": user_agent, "Accept": "application/json"},
    )
    return parse_upcitemdb(data)


async def async_lookup(
    session: aiohttp.ClientSession, digits: str, user_agent: str
) -> ProductInfo | None:
    """Name a product from its barcode. None if nobody knows it.

    Both sources are asked at once. The open databases' name wins (it is
    usually cleaner); UPCitemdb adds the Amazon ASIN and fills a missing
    brand or size.
    """
    code = barcode_for_lookup(digits)
    open_info, upc_info = await asyncio.gather(
        _open_facts(session, code, user_agent),
        _upcitemdb(session, code, user_agent),
    )
    if open_info is None:
        return upc_info
    if upc_info is None:
        return open_info
    return ProductInfo(
        name=open_info.name,
        brand=open_info.brand or upc_info.brand,
        size=open_info.size or upc_info.size,
        source=open_info.source,
        asin=upc_info.asin,
        carried=upc_info.carried,
    )
