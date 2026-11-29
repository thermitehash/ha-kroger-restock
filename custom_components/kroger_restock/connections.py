"""Clients for Tandoor Recipes and Grocy (field names from their own APIs).

Built against Tandoor 2.7.8 (its generated OpenAPI client and API views) and
Grocy 4.7.1 (``grocy.openapi.json`` and its database views).

- Tandoor: list shopping-list entries, read a food (``ignore_shopping``),
  read food unit conversions, and check an entry off (the only write).
- Grocy: read-only. Products, quantity units, resolved unit conversions,
  stock entries and barcodes. Nothing here can change Grocy.

URLs, tokens and keys are never logged.
"""

from __future__ import annotations

from typing import Any

import aiohttp

TIMEOUT = aiohttp.ClientTimeout(total=20)
PAGE_SIZE = 100
MAX_PAGES = 50


class ConnectionProblem(Exception):
    """A connection check or call failed; ``kind`` is a translation key."""

    def __init__(self, kind: str, detail: str = "") -> None:
        """Initialize."""
        super().__init__(detail or kind)
        self.kind = kind  # cannot_connect | invalid_auth | invalid_url | bad_response


def _base(url: str) -> str:
    url = (url or "").strip().rstrip("/")
    if not url.startswith(("http://", "https://")):
        raise ConnectionProblem(
            "invalid_url", "The address must start with http:// or https://"
        )
    return url


class _Client:
    def __init__(self, session: aiohttp.ClientSession, url: str) -> None:
        self._session = session
        self._url = _base(url)

    def _headers(self) -> dict[str, str]:  # pragma: no cover - overridden
        return {}

    async def _request(self, method: str, path: str, **kwargs: Any) -> Any:
        try:
            async with self._session.request(
                method,
                f"{self._url}{path}",
                headers={**self._headers(), "Accept": "application/json"},
                timeout=TIMEOUT,
                **kwargs,
            ) as resp:
                if resp.status in (401, 403):
                    raise ConnectionProblem("invalid_auth", f"HTTP {resp.status}")
                if resp.status == 404:
                    raise ConnectionProblem("invalid_url", "HTTP 404")
                if resp.status >= 400:
                    raise ConnectionProblem("bad_response", f"HTTP {resp.status}")
                if resp.status == 204:
                    return None
                try:
                    return await resp.json(content_type=None)
                except (aiohttp.ContentTypeError, ValueError) as err:
                    raise ConnectionProblem(
                        "invalid_url", "The address didn't answer with JSON"
                    ) from err
        except ConnectionProblem:
            raise
        except (TimeoutError, aiohttp.ClientError) as err:
            raise ConnectionProblem("cannot_connect", type(err).__name__) from err


class TandoorClient(_Client):
    """Tandoor Recipes 2.x REST API (``Authorization: Bearer <token>``)."""

    def __init__(self, session: aiohttp.ClientSession, url: str, token: str) -> None:
        """Initialize."""
        super().__init__(session, url)
        self._token = token.strip()

    def _headers(self) -> dict[str, str]:
        return {"Authorization": f"Bearer {self._token}"}

    async def async_validate(self) -> None:
        """Read-only check: list one shopping-list entry."""
        data = await self._request(
            "GET", "/api/shopping-list-entry/", params={"page_size": 1}
        )
        if not isinstance(data, dict) or "results" not in data:
            raise ConnectionProblem("invalid_url", "Not a Tandoor API")

    async def async_entries(self) -> list[dict[str, Any]]:
        """All shopping-list entries the API returns (unchecked + recent).

        Tandoor 2.7.8 has no "checked" filter: the list holds unchecked
        entries plus recently completed ones; callers drop checked ones.
        """
        results: list[dict[str, Any]] = []
        for page in range(1, MAX_PAGES + 1):
            data = await self._request(
                "GET",
                "/api/shopping-list-entry/",
                params={"page": page, "page_size": PAGE_SIZE},
            )
            if not isinstance(data, dict):
                raise ConnectionProblem("bad_response", "Unexpected shopping list")
            results.extend(data.get("results") or [])
            if not data.get("next"):
                break
        return results

    async def async_food(self, food_id: int) -> dict[str, Any]:
        """One food (for ``ignore_shopping``)."""
        return await self._request("GET", f"/api/food/{int(food_id)}/")

    async def async_conversions(self, food_id: int) -> list[dict[str, Any]]:
        """Return the food's own unit conversions."""
        data = await self._request(
            "GET",
            "/api/unit-conversion/",
            params={"food_id": int(food_id), "page_size": PAGE_SIZE},
        )
        return list((data or {}).get("results") or [])

    async def async_check_off(self, entry_id: int) -> None:
        """Mark one shopping-list entry checked (the only write to Tandoor)."""
        await self._request(
            "PATCH",
            f"/api/shopping-list-entry/{int(entry_id)}/",
            json={"checked": True},
        )


class GrocyClient(_Client):
    """Grocy 4.x REST API (``GROCY-API-KEY`` header). Read-only by design."""

    def __init__(self, session: aiohttp.ClientSession, url: str, api_key: str) -> None:
        """Initialize."""
        super().__init__(session, url)
        self._key = api_key.strip()

    def _headers(self) -> dict[str, str]:
        return {"GROCY-API-KEY": self._key}

    async def _get(self, path: str, **params: Any) -> Any:
        return await self._request("GET", f"/api{path}", params=params or None)

    async def async_validate(self) -> str:
        """Read-only check; returns Grocy's version."""
        info = await self._get("/system/info")
        version = ((info or {}).get("grocy_version") or {}).get("Version")
        if not version:
            raise ConnectionProblem("invalid_url", "Not a Grocy API")
        return str(version)

    async def async_products(self) -> list[dict[str, Any]]:
        """All products (id, name, qu_id_stock, qu_id_purchase, ...)."""
        return list(await self._get("/objects/products") or [])

    async def async_quantity_units(self) -> dict[int, dict[str, Any]]:
        """Quantity units by ID (id, name, name_plural)."""
        return {
            int(u["id"]): u for u in await self._get("/objects/quantity_units") or []
        }

    async def async_conversions(self, product_id: int) -> list[dict[str, Any]]:
        """Return resolved conversions for one product (product-specific + general)."""
        return list(
            await self._request(
                "GET",
                "/api/objects/quantity_unit_conversions_resolved",
                params=[("query[]", f"product_id={int(product_id)}")],
            )
            or []
        )

    async def async_product(self, product_id: int) -> dict[str, Any]:
        """Product details (stock amount, purchase-to-stock factor, units)."""
        return await self._get(f"/stock/products/{int(product_id)}")

    async def async_entries(self, product_id: int) -> list[dict[str, Any]]:
        """Stock entries (amount, best_before_date, open)."""
        return list(await self._get(f"/stock/products/{int(product_id)}/entries") or [])

    async def async_barcodes(self, product_id: int) -> list[str]:
        """Return the product's barcodes."""
        rows = await self._request(
            "GET",
            "/api/objects/product_barcodes",
            params=[("query[]", f"product_id={int(product_id)}")],
        )
        return [str(r.get("barcode")) for r in rows or [] if r.get("barcode")]
