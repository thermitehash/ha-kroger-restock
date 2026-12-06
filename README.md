# Kroger Restock for Home Assistant

<img src="custom_components/kroger_restock/brand/icon.png" alt="" width="96" align="right">

A Home Assistant custom integration that keeps your household grocery list in
Home Assistant and syncs it to your Kroger cart through Kroger's public API.

Scan a barcode with an iPhone Shortcut or a wall-mounted scanner, type an item,
or ask Assist. In-stock items go straight to your cart. Out-of-stock items stay
on the list as **waiting**. Nothing leaves the list until you check it off.

> **Not affiliated with Kroger.** This is an independent, community project.
> "Kroger" is used only to describe compatibility with Kroger's public
> developer API. It is not endorsed by, sponsored by or affiliated with The
> Kroger Co.

**Status:** Phases 1–3 are done: sign-in, store selection, barcode and text
lookup, the to-do list, cart push, the scan event, stock re-checks, order-day
holds, the give-up flag, notifications, and printing to a receipt printer or a
letter-size PDF, plus a blueprint, example automations and an iOS Shortcut
guide, and an ESPHome wall scanner. See [Roadmap](#roadmap).

<!-- Screenshot placeholder: the to-do list card -->
<!-- ![Grocery list](docs/screenshots/todo.png) -->

## Contents

- [Requirements](#requirements)
- [1. Create a Kroger developer app](#1-create-a-kroger-developer-app)
- [2. Install through HACS](#2-install-through-hacs)
- [3. Add the integration](#3-add-the-integration)
- [How the list works](#how-the-list-works)
- [Entities](#entities)
- [Actions](#actions)
- [Events](#events)
- [Order tracking from emails](#order-tracking-from-emails)
- [Printing](#printing)
- [Restock scanner card](#restock-scanner-card)
- [Scanning with an iPhone Shortcut](#scanning-with-an-iphone-shortcut)
- [Blueprint and examples](#blueprint-and-examples)
- [Options](#options)
- [Pre-order cart check](#pre-order-cart-check)
- [Tandoor recipes and your pantry](#tandoor-recipes-and-your-pantry)
- [Limitations](#limitations)
- [Troubleshooting](#troubleshooting)
- [Development](#development)
- [Roadmap](#roadmap)
- [Privacy](#privacy)

## Requirements

- Home Assistant **2026.11** or newer
- [HACS](https://hacs.xyz/)
- A Kroger-family store account (Kroger, Ralphs, Fred Meyer, King Soopers, …)
- A free Kroger developer account

## 1. Create a Kroger developer app

1. Go to <https://developer.kroger.com/> and sign in (or create a developer
   account; this is separate from your shopping account).
2. Open **My Apps → Register App** (the wording may differ slightly).
3. Fill in:
   - **Name:** anything, e.g. `Home Assistant Restock`
   - **Environment:** Production
   - **Redirect URI:** `https://my.home-assistant.io/redirect/oauth`
   - **Scopes / API products:** enable **Products**, **Cart** and
     **Identity**, which give these OAuth scopes:
     - `product.compact` (product search, prices, stock, aisles)
     - `cart.basic:write` (add to cart)
     - `profile.compact` (identify the account, so it can't be added twice)
4. Save, then copy the **Client ID** and **Client Secret**.

The redirect URI uses [My Home Assistant](https://my.home-assistant.io/), so
it works whether or not your Home Assistant is reachable from the internet. If
you've disabled the `my` integration, use
`https://<your-ha-url>/auth/external/callback` instead.

## 2. Install through HACS

1. In Home Assistant, open **HACS → ⋮ → Custom repositories**.
2. Add `https://github.com/thrivestorm2/ha-kroger-restock` with type
   **Integration**.
3. Find **Kroger Restock** in HACS, download it, and restart Home Assistant.

### Updating

HACS only re-checks custom repositories about every 48 hours, so a new
release can take up to two days to appear on its own. To check now: open
**Kroger Restock** in HACS → **⋮ → Update information**, then **Download** (or
update from **Settings → Updates**) and restart Home Assistant. Your list,
settings and order history carry over.

## 3. Add the integration

> **Do this on a computer.** On a phone, the switch between the Home
> Assistant app and the browser during Kroger's sign-in usually loses the
> flow. After setup, everything works from the phone.

1. **Settings → Devices & services → Add integration → Kroger Restock.**
2. When asked for application credentials, enter the Client ID and Client
   Secret from step 1. (You can also add them first under
   **Settings → Application credentials**.)
3. Sign in to your Kroger shopping account and approve access.
4. Enter your ZIP code and pick your store. Each store is listed with its
   street address, because Kroger's store names don't always match the town
   the store is in (a store can be named after a neighboring area). Stock
   levels, prices and
   aisles come from this store.
5. Choose **Pickup** (default) or **Delivery**.

You get a to-do list called **Grocery list** (entity ID based on your store
name, e.g. `todo.kroger_downtown`), plus sensors and buttons. The list's
`store_name`, `store_address` and `location_id` attributes show which store
it refers to.

**Changing store later** (Configure → Change store) takes effect right away,
with no reinstall. The entry is renamed after the new store, aisle, price and
stock data is re-read from it, and entity IDs stay the same.

## How the list works

Home Assistant's list is the source of truth. Every item has a status:

| Status | Meaning | Pushed to cart? |
| --- | --- | --- |
| `in_cart` | Found and in stock; pushed to your Kroger cart | Yes |
| `pushing` | Cart call in progress (saved first, so a crash can't lose it) | In progress |
| `check_cart` | A push was interrupted; may or may not be in the cart; confirm in Repairs | Unknown |
| `waiting` | Found but temporarily out of stock | No |
| `held` | Back in stock, waiting for the order-day window | Not yet |
| `needs_review` | A text or produce match needs you to pick the product | No |
| `unmatched` | The barcode isn't in Kroger's catalog | No |
| `received` | You checked it off | — |

- **Scanning** looks the product up at your store. In stock → cart.
  Out of stock → `waiting`. Unknown barcode → `unmatched`, with the raw code as
  the name so you can fix it. Nothing is ever dropped.
- **Scanning something already on the list** adds 1 to its quantity, and only
  the extra unit is pushed. Repeat scans of the same code within the debounce
  window (3 s by default) are ignored, so a wall scanner can't double-count.
  Scanned one too many? Lower it with
  [`set_quantity`](#kroger_restockset_quantity), the `×N` in the to-do list,
  or **Undo +1** on the scan notification.
- **Typing or saying an item** searches your store. One clear match is handled
  like a scan. Otherwise the item is marked `needs_review` with up to five
  candidates; fix it with `kroger_restock.resolve_item`.
- **Produce stickers (PLU codes)** like `4011` are searched by name and always
  marked `needs_review`.
- **Waiting items are re-checked** every few hours (3 h by default), with the
  calls spread out. When one comes back in stock it's pushed right away, or,
  if you've set order days, marked `held` and pushed in the window before your
  order day. You get a notification either way.
- **Give-up flag:** an item waiting longer than the give-up setting (30 days by
  default) raises a Repairs issue where you choose **Keep waiting** (restarts
  the clock) or **Remove from list**. Items are never removed automatically.
- **Checking an item off** marks it `received`. That's the only way it leaves
  the active list.
- **Unchecking a received item**, or calling `kroger_restock.readd_item`
  ("they shorted me at pickup"), checks stock again and pushes it again.
- **No double pushes.** The integration records how many units of each item it
  has pushed. Syncing only sends what hasn't been sent yet.
- **Saved before every cart call.** An item is written to disk as *pushing*
  before the request goes to Kroger, and marked *in cart* only after Kroger
  confirms. If Home Assistant restarts or crashes mid-push, or Kroger doesn't
  answer, the item comes back as **May already be in your Kroger cart** (status
  `check_cart`) instead of being lost or pushed twice. Check the Kroger app,
  then settle it from **Settings → Repairs** (or the `check_cart_item`
  action): **Confirm in cart**, **Push again**, or **Remove**.
- **Already in the cart?** For something you added in the Kroger app (or that
  reached the cart without being recorded), scan or add it with
  `already_in_cart: true`. It's recorded as in the cart, with no cart call, so
  it isn't added twice. This works with `scan_upc`, `add_item` and
  `resolve_item`; a needs-review item added this way is recorded when you
  resolve it.
- In the to-do list, each item reads `Name (size) ×qty` (the `×qty` appears
  when it's more than 1). The description shows its status, e.g.
  `In cart · Aisle 12` or `Waiting on stock since Nov 21`. Editing the name
  to end in `×N` sets the quantity, with the same rules as `set_quantity`:
  `×1` to go back to one, `×0` to remove the item. Leaving `×N` off keeps the
  quantity as it is.

### How barcodes are matched

Kroger product IDs are 13 digits. For each scan the integration tries, in
order, and stops at the first hit:

1. UPC-A (12 digits): drop the check digit, left-pad to 13
2. EAN-13: drop the check digit, left-pad to 13
3. UPC-E (8 digits): expand to UPC-A, then rule 1
4. Fallback: the full code, left-pad to 13

Successful matches are remembered, and so is any fix you make with
`resolve_item`, so the next scan of that code goes straight through.

**QR codes and other codes are ignored.** Packaging often has a QR code
(recycling info, recipes, GS1 Digital Link) or a Data Matrix code next to the
UPC. Only plain numeric codes are looked up; anything containing letters,
slashes, parentheses or control characters is ignored and no item is added.
You're told so: `scan_upc` returns `{result: ignored, reason:
not_a_product_barcode, message: ...}`, a `kroger_restock_scanned` event fires
with `result: ignored`, and a notification goes out if notification targets
are set (at most one every 30 s). The ESPHome scanners drop these codes on the
device and blink amber twice.

**Short UPC-E codes.** 6- and 7-digit codes are treated as UPC-E missing the
number system and/or check digit: they're expanded to UPC-A, the check digit
is computed, and then they're normalized as usual (the plain code is still
tried last).

### Barcodes Kroger doesn't carry

A barcode that isn't in the Kroger catalog stays on the list as **not
found**. Kroger Restock then tries to find out what it is, and where else to
buy it:

1. **It names the product** from free barcode databases that need no account
   or API key: [Open Food Facts](https://world.openfoodfacts.org) (then its
   sister sites Open Beauty Facts and Open Products Facts) and
   [UPCitemdb](https://www.upcitemdb.com)'s free lookup (100 a day per home).
   Only the barcode number is sent. The item is renamed from the barcode to
   the product's name, and Kroger products with that name are offered in
   **Fix**.
2. **It links to other stores**: Target, Walmart, Amazon, CVS and Walgreens,
   on the card's row and in Fix. Each link is one of two kinds, and the
   chip's icon says which:

| Store | Link | Why |
| --- | --- | --- |
| Amazon | ↗ **Product page** when UPCitemdb knows the Amazon ASIN, else 🔍 search for the name | The ASIN gives the exact page |
| Target | 🔍 Search for the **barcode** | Target's search finds products by barcode (checked) |
| CVS | 🔍 Search for the **barcode** | CVS's search finds products by barcode (checked) |
| Walmart | 🔍 Search for the **name** | Walmart's search finds nothing for a barcode (checked) |
| Walgreens | 🔍 Search for the **name** | Walgreens's site blocked our check, so the name is the safer search |

**Stores that sell it are highlighted.** UPCitemdb lists which stores have
sold that exact barcode; those chips are lit and listed first, and the rest
are dimmed, not hidden (the list is often incomplete, and Open Food Facts has
no store data, in which case nothing is lit or dimmed). The "Not at Kroger"
push then has buttons only for those stores ("sold at Target, Walmart and
Amazon"). It isn't live stock: none of these stores offers stock or prices
without a business API key.

When no database knows the barcode, every store searches for the barcode.
A search may show similar items, so check it's the same product.

Turn the lookup off in **Configure → Settings → Name unknown barcodes and
suggest other stores**; the store links still show, as barcode searches.

### Store locations (aisles)

Kroger's aisle *number* isn't always an aisle. An item at a checkout lane can
come back as number 300 with description "CHECKLANE 15". The description
decides what's shown:

- "AISLE 12" (or a number with no description) → **Aisle 12**
- check lanes, registers, front end → the description (**Checklane 15**),
  grouped under **Front of store** on printouts
- anything else (seasonal, endcaps, departments) → the description, e.g.
  **Seasonal**, as its own group

Printouts list numbered aisles first, then named areas, then Front of store,
then items with no location ("Other").

## Entities

| Entity | Description |
| --- | --- |
| `todo.<store>` | The grocery list (create, edit, check off, delete, reorder) |
| `sensor.<store>_in_cart` | Number of items pushed to the cart |
| `sensor.<store>_waiting_on_stock` | Number of out-of-stock items |
| `sensor.<store>_held_for_order_day` | Number of held items |
| `sensor.<store>_needs_review` | Number of items to review |
| `sensor.<store>_unmatched` | Number of unknown barcodes |
| `sensor.<store>_last_stock_check` | When stock was last checked |
| `sensor.<store>_kroger_order` | Current order status, from order emails (see [Order tracking](#order-tracking-from-emails)) |
| `sensor.<store>_untracked_items_in_last_order` | Items in the last confirmed order that weren't added through Home Assistant (see [Items added in the Kroger app](#items-added-in-the-kroger-app)) |
| `button.<store>_sync_now` | Push any pending cart items |
| `button.<store>_check_stock_now` | Re-check waiting items now |
| `button.<store>_print_receipt` | Print to the receipt printer |
| `button.<store>_print_pdf` | Make (and print) the letter-size PDF |
| `button.<store>_import_from_tandoor` | Import Tandoor's shopping list now |
| `button.<store>_forget_purchase_history` | Clear the purchase and cart tallies used for recommendations |
| `sensor.<store>_waiting_on_a_decision` | Items waiting on you: product choice, pantry link, check pantry, already in cart (attributes: counts, Tandoor and Grocy status) |

## Actions

Every action returns response data (optional), so an iOS Shortcut or script
can show the result. If you have more than one Kroger Restock entry, pass
`config_entry_id`.

### `kroger_restock.scan_upc`

| Field | Required | Default | Description |
| --- | --- | --- | --- |
| `upc` | one of these three | | UPC-A, UPC-E, EAN-13 or PLU code |
| `product_id` | one of these three | | 13-digit Kroger product ID, looked up directly (no barcode guessing) |
| `url` | one of these three | | A kroger.com (or Kroger-banner) product link, or shared text containing one |
| `quantity` | no | 1 | How many |
| `source` | no | `scan` | `scan`, `shortcut`, `esphome`, `manual` or `assist` |

```yaml
action: kroger_restock.scan_upc
data:
  upc: "049000028911"
  source: shortcut
response_variable: result
```

Example response:

```yaml
result: in_cart        # in_cart, waiting, unmatched, needs_review, duplicate
item_id: 3f2a...
status: in_cart
name: Coca-Cola Classic Soda
brand: Coca-Cola
size: 12 fl oz
price: 7.99
aisle: Aisle 7
quantity: 1
upc: "0004900002891"
product_id: "0004900002891"
stock_level: HIGH
image_url: https://...
pushed: true           # false if the cart push failed (it is retried on sync)
```

An `unmatched` barcode also returns `elsewhere`, the
[other-store links](#barcodes-kroger-doesnt-carry), straight away (the name
lookup finishes a few seconds later, on the item):

```yaml
elsewhere:
  upc: "049000028911"
  name: null            # filled in on the item once a database names it
  source: null          # e.g. Open Food Facts, UPCitemdb
  carried: null          # on the item: store keys known to sell it, e.g. [target, walmart, amazon]
  stores:               # stores known to sell it first
    - {store: target, label: Target, kind: search, query: barcode, carried: null, url: "https://www.target.com/s?searchTerm=049000028911"}
    - {store: walmart, label: Walmart, kind: search, query: barcode, carried: null, url: "..."}
    # amazon, cvs, walgreens; kind: product = the product's own page
    # carried: true (sells it), false (not listed), null (no store data)
```

A scan ignored by the debounce returns `{result: duplicate, debounced: true}`.
A QR code or other non-product code returns `{result: ignored, message: ...}`.

**Links:** product pages look like `https://www.kroger.com/p/<name>/0001111041700`.
The trailing 13-digit ID is used; query strings (`?fulfillment=PICKUP`) and
fragments are ignored, and the link can be inside other text (as the Kroger
app's Share button sends it). A link to any other site, or a Kroger page
that isn't a product page, returns `{result: ignored}` with *"Ignored a link
that isn't a Kroger product page"*. `already_in_cart: true` works with
`product_id` and `url` too.

### `kroger_restock.add_item`

Adds an item by name (`name`, `quantity`, `source`), or by product link
(`url`, same rules as `scan_upc`). Same response shape. If the item needs
review, the response includes `candidates`.

### `kroger_restock.resolve_item`

Fixes an `unmatched` or `needs_review` item: `item_id`, plus `product_id`
(the 13-digit Kroger product ID, or a UPC). The barcode is remembered.

### `kroger_restock.sync`

Pushes any `in_cart` items whose push is still pending (for example after a
network error). Returns `pushed`, `pending` and the items pushed. Units that
were already pushed are never sent again.

### `kroger_restock.readd_item`

Puts an item back (`item_id`) and pushes it again after a stock check. Use it
when an order was shorted. It's the only way an already-pushed item is pushed
again, and it pushes the full quantity.

### `kroger_restock.check_stock`

Re-checks every waiting item now and pushes held items if you're inside the
order window. Returns `checked`, `back_in_stock`, `pushed`, `held`,
`still_waiting` and `held_pushed`.

### `kroger_restock.check_cart_item`

Settles an item whose cart push was interrupted (`check_cart`): `item_id`,
and `action` = `confirm` (it's in the cart; nothing is sent), `push_again`
(it isn't; push now) or `remove` (take it off the list). Same as the Repairs
fix flow.

### `already_in_cart` option

`scan_upc`, `add_item` and `resolve_item` accept `already_in_cart: true` to
record an item that's already in your Kroger cart without calling Kroger.
The response includes `already_in_cart: true`.

### `kroger_restock.mark_cart_received`

Marks the in-cart items (fully pushed) as received after an order is picked up
or delivered. Optional `missing`: items that were expected but didn't arrive,
as item IDs or names (`eggs, milk`). Those go back on the list (stock check,
then pushed again for your next order). Returns `received`, `missing` (each
item's new status) and `unmatched` (names that matched nothing; uncheck those
on the list instead). The order-complete notification does the same with its
**All received** / **Some missing…** buttons.

### `kroger_restock.print_list`

Prints the list. `target`: `receipt`, `pdf` or `both` (default). Returns
`items`, `receipt` (`printed`, `failed` or `not_configured`) and `pdf`
(`path` of the saved file and whether it was `printed`). See
[Printing](#printing).

### `kroger_restock.search_products`

Searches your store's catalog, closest matches first (what the card's Fix
pop-up uses). `query` (e.g. `2% milk`), optional `limit` (1-10, default 5).
Returns `products`, each with `product_id`, name, brand, size, price, aisle,
`image_url` and `in_stock`; pass a `product_id` to `resolve_item`. Changes
nothing.

### `kroger_restock.lookup_product`

Looks a product up by barcode and returns what it is, **without touching the
list or the Kroger cart**: no list item, no cart push, no events. For other
apps (for example a pantry inventory) that need a product's name, size and
picture from a barcode. Response only (call it with `response_variable`).

| Field | Required | Description |
| --- | --- | --- |
| `upc` | this or `product_id` | UPC-A, UPC-E or EAN-13, as scanned |
| `product_id` | this or `upc` | 13-digit Kroger product ID |

Barcodes go through the same matching as scans (UPC-A / EAN-13 / UPC-E /
padding, and remembered matches). Results are cached for 7 days, so repeat
lookups are free; each new lookup counts against Kroger's daily product
limit. PLU codes and unknown codes return `found: false` with a `reason`
(`not_found`, `plu_code`, `not_a_product_barcode`, `invalid_product_id`,
`rate_limited`, `auth_failed` or `api_error`); there's never a fuzzy name
search.

```yaml
action: kroger_restock.lookup_product
data:
  upc: "049000028911"
response_variable: product
```

```yaml
found: true
query: "049000028911"
cached: false
product_id: "0004900002891"
upc: "0004900002891"        # Kroger's ID form (no check digit)
barcode: "049000028911"     # the printed barcode, with check digit
name: Coca-Cola Classic Soda
brand: Coca-Cola
size: 12 fl oz
aisle: Aisle 7
price: 7.99
stock_level: HIGH
temperature: Ambient        # Ambient | Refrigerated | Frozen (null if Kroger doesn't say)
image_url: https://www.kroger.com/product/images/xlarge/front/0004900002891
images:                     # best front picture first, largest first
  - {perspective: front, size: xlarge, url: https://…/xlarge/front/0004900002891}
  - {perspective: front, size: large, url: https://…/large/front/0004900002891}
  - {perspective: back, size: xlarge, url: https://…/xlarge/back/0004900002891}
```

### `kroger_restock.recent_received`

The items marked received in the last `days` days (1-14, default 14), newest
first, each with the same data as the
[`kroger_restock_received`](#kroger_restock_received) event, plus
`untracked_count` (items in those orders that weren't added through Home
Assistant) and `untracked_orders` (`order_ref`, `untracked_count`,
`pickup_window`, `received_at`). For an app that was offline when the events
fired. Response only.

### Tandoor and pantry actions

See [Tandoor recipes and your pantry](#tandoor-recipes-and-your-pantry).

| Action | Fields | What it does |
| --- | --- | --- |
| `kroger_restock.import_tandoor` | — | Import new Tandoor entries now; returns `imported`, `in_pantry`, `ordered`, `waiting` |
| `kroger_restock.pantry_decision` | `item_id`, `decision` (`order` / `skip` / `have_it`) | Decide for an imported item |
| `kroger_restock.choose_products` | `item_id`, `picks` (list of `product_id`, `quantity`) | Confirm the picker: one product works like `resolve_item`; several become one cart line each under the item's row, and the combination is remembered for a Tandoor food |
| `kroger_restock.confirm_quantity` | `item_id`, `quantity` (optional) | Order an item waiting on **How many?** (its package size couldn't be compared), with the suggested or a given count |
| `kroger_restock.order_not_in_pantry` | — | Order every item waiting for **Link to pantry item** (like **Order anyway** on each); returns `count`, `ordered`, `waiting` |
| `kroger_restock.already_in_cart_decision` | `item_id`, `decision` (`add_more` / `skip`) | Answer an **Already in cart** row: add the shortfall (1 if unknown), or skip it (Tandoor stays unchecked) |
| `kroger_restock.link_pantry` | `item_id`, `grocy_product_id` | Link the food to a Grocy product (remembered) and check again |
| `kroger_restock.search_pantry` | `query` | Search Grocy products by name (read-only; response only) |
| `kroger_restock.forget_purchase_history` | — | Clear the purchase and cart tallies |

### `kroger_restock.cart_check`

Sends the [pre-order cart check](#pre-order-cart-check) now and returns
`in_cart` (`item_id`, `name`, `quantity`), `unconfirmed` and `waiting`.
Never changes the cart.

### `kroger_restock.set_quantity`

| Field | Required | Description |
| --- | --- | --- |
| `item_id` | this or `name` | The list item (from a scan response or event) |
| `name` | this or `item_id` | The item's name on the list; must match exactly one active item |
| `quantity` | yes | 0–99. **0 removes the item** from the list |

What happens depends on whether the units are already in the Kroger cart:

| Item | Raise | Lower |
| --- | --- | --- |
| Not pushed yet (waiting, held, needs review, …) | Just the number | Just the number |
| In the cart | Pushes only the extra units | Lowers the Home Assistant record and warns *"Remove N from the Kroger app cart: …"* (response `warning`, plus a notification). Kroger's API can't remove from the cart |

Items waiting for a cart check (Repairs) must be confirmed first. The
response has `result` (`updated` or `removed`), `previous_quantity`,
`quantity`, `pushed` (units pushed now) and `kroger_cart_remove`.

```yaml
action: kroger_restock.set_quantity
data:
  name: Creamy Ranch
  quantity: 1
response_variable: result
```

## Events

### `kroger_restock_scanned`

Fired after every scan or text add (not for debounced repeats).

| Key | Example |
| --- | --- |
| `result` | `in_cart`, `waiting`, `unmatched`, `needs_review`, `duplicate` or `ignored` (QR / non-product code; `message` explains) |
| `name`, `brand`, `size` | `Coca-Cola Classic Soda`, `Coca-Cola`, `12 fl oz` |
| `price` | `7.99` |
| `aisle` | `Aisle 7` |
| `quantity` | `1` |
| `upc` | `0004900002891` |
| `source` | `esphome` |
| `item_id`, `config_entry_id` | |

```yaml
triggers:
  - trigger: event
    event_type: kroger_restock_scanned
    event_data:
      result: waiting
actions:
  - action: notify.mobile_app_phone
    data:
      message: "{{ trigger.event.data.name }} is out of stock; it's on the list."
```

### `kroger_restock_received`

Fired once per item when it's marked received: by `mark_cart_received`, the
order-complete notification (or the automatic marking at pickup), or
checking it off in the to-do list. Only items that went through the Kroger
cart count, and the same units are never reported twice: unchecking and
re-checking an item doesn't fire again, while a re-added item that was
pushed again does (those are new units). Items reported missing aren't
received and don't fire.

| Key | Example |
| --- | --- |
| `item_id` | `3f2a…` |
| `upc`, `product_id` | `0004900002891` (Kroger's ID form) |
| `barcode` | `049000028911` (as scanned, or rebuilt with its check digit) |
| `name`, `brand`, `size` | `Coca-Cola Classic Soda`, `Coca-Cola`, `12 fl oz` |
| `image_url` | `https://…` |
| `quantity_received` | `2` |
| `price` | `7.99` (if known) |
| `received_at` | ISO timestamp |
| `order_ref` | the Kroger order number, when it came from order tracking |
| `config_entry_id` | |

Missed some? [`recent_received`](#kroger_restockrecent_received) returns the
last 14 days.

### `kroger_restock_tandoor_imported`

Fired after each Tandoor import: `imported`, `in_pantry`, `ordered`,
`waiting`, `config_entry_id`.

### `kroger_restock_back_in_stock`

Fired when a stock check finds waiting items back in stock. Data: `pushed` and
`held` (lists of `{item_id, name}`) and `config_entry_id`.

## Order tracking from emails

Kroger's public API can't read orders, so order status comes from the emails
Kroger sends instead, read through Home Assistant's built-in
[IMAP integration](https://www.home-assistant.io/integrations/imap/).

### What Kroger actually emails

Based on a year of real pickup orders (and one Instacart delivery), Kroger
sends these, all from `email@e.krogermail.com`:

| Email | Subject (roughly) | Status |
| --- | --- | --- |
| Pickup confirmed | "Pickup Order Confirmed, <name>" (older: "Order Confirmed, <name>") | `placed`, with window, item count, total, fee |
| Delivery confirmed (Instacart) | "Order Confirmed, <name>": same subject as the older pickup email | `placed` (pickup vs delivery is told apart by the body) |
| Ready for pickup | "Your Order is Ready for Pickup at <store address>" | `ready` |
| Final receipt | "<name>, Here's Your Final Receipt…" (pickup) / "…Instacart Order." | `completed` |

The first name differs when more than one household member orders; names are
never used for matching. The final receipt has **no order number, items or
totals**: it completes the most recent *ready* pickup order (or *placed*
delivery order) from the last 24 hours, and is ignored otherwise.

**Never seen in a year of emails:** substitution or out-of-stock notices,
"order changed/cancelled", "out for delivery", "delivered", or any list of
shorted items. Kroger most likely sends those as app notifications or texts.
So `shopping`, `out_for_delivery` and `cancelled` are supported but
**unverified**, and shorted-item/substitution parsing is **experimental**.

### Setup

This setup is tested with Gmail. Give order tracking its **own** IMAP
connection, so automations using any existing IMAP connection aren't
affected.

1. **Gmail filter** (gmail.com → Settings → Filters and blocked addresses →
   Create a new filter):
   - **From:** `e.krogermail.com`
   - Actions: **Apply the label** `Kroger` (create it), and **Never send it to
     Spam**.
   - Ticking "Also apply filter to matching conversations" is fine, and
     recommended: the `Kroger` label can and should hold your full order
     history. Old mail is never processed (see *Linking keeps your history*
     below).
2. **New IMAP connection** (Settings → Devices & services → Add integration
   → IMAP), signed in with a Gmail **app password**:
   - **Folder:** `Kroger`
   - **Search:** `FROM "e.krogermail.com"`. **Don't** use the default
     `UnSeen UnDeleted`: once you open a Kroger email on your phone, an
     `UnSeen` search skips it.
   - In the connection's options, under message data for events, turn on
     **text** and **headers**. Headers let Kroger Restock dedupe by
     Message-ID.
   - **Max message size:** the default (2048) is fine. Kroger Restock reads
     the full message with `imap.fetch`, which isn't limited by that setting.
   - Rename the connection to something you'll recognize (e.g. "Gmail –
     Kroger orders"). HA names it after the account, so two connections to one
     mailbox otherwise look the same.
3. **Why not INBOX?** Gmail files recent Kroger receipts under the Promotions
   tab, and archiving moves mail out of INBOX. A label (or `[Gmail]/All Mail`
   with the same search) keeps working either way.

**Linking keeps your history (baseline).** When you pick an IMAP connection
in Order tracking (or pick a different one, or change its folder or search),
Kroger Restock first reads the headers of every message already in that folder
and records them as seen, **without processing them**. Only mail that arrives
afterwards is acted on. The log shows e.g. *"Baselined 100 existing messages
in folder Kroger"*. If the mailbox can't be reached, nothing is processed
until it can: a Repairs issue explains why, and it retries every 5 minutes.
The seen list and baseline are saved, so a Home Assistant restart never
reprocesses anything. (HA's IMAP integration re-announces the newest message
at every start; that's expected and ignored.)

4. In **Kroger Restock → Configure → Order tracking**, pick that connection.
   Each choice is shown as *"<name> — folder: … · search: …"*. If the one you
   pick searches `UnSeen` or watches INBOX, you'll get a warning first.
   - **Stock checks at order time and at pickup:** every in-cart item in the
     order is checked for stock at your store twice: when the
     order-confirmation email arrives, and again when the receipt email
     (picked up / delivered) arrives. Both checks are quiet (no notification,
     nothing changed in the cart). An item that has sold out shows **In cart ·
     out of stock now** on the list and in the scanner card.
   - **When the order is picked up / delivered**, the items that were in
     stock both times are marked received automatically, and you're asked
     only about the ones that were out of stock **at either check** (or that
     neither check could read): *"Large Eggs was out of stock when you ordered
     or at pickup. Did it come?"*
     - One item: **Yes, it came** / **No**.
     - Several: **All came** / **None came** / **Some missing…** (type which
       didn't come).
     - Whatever didn't come goes back on the list (stock check, then back into
       the cart for your next order). If nothing was out of stock you just get
       *"N items marked received."*, with no question.
     - Items added to the cart after the order was placed aren't touched.
     - With **Notify on order updates** off, the in-stock items are still
       marked received, and out-of-stock ones stay in the cart for you to
       check off.
   - **Notify on order updates** (on by default): ready for pickup, cancelled,
     and order picked up / delivered as above. If the confirmation email was
     missed, the pickup check alone decides. If no check could run, the pickup
     notification
     asks about everything instead (this happens only if neither check
     could read any item, e.g. Kroger was unreachable both times): *"Mark the
     N in-cart items received?"*,
     with three buttons:
     - **All received:** marks every in-cart item received.
     - **Some missing…:** type what didn't come (e.g. `eggs, milk`). Those
       items go back on the list (stock check, then back into the cart for
       your next order), everything else is marked received, and a follow-up
       notification confirms what matched. Use this for Kroger's last-minute
       out-of-stock and replacement notices, which come by **text message**
       with a link, not email, so the integration can't see them.
     - **Open list:** opens the grocery list; unchecking an item there does
       the same as typing it.
   - **Extra senders**: only if your banner's order emails come from a
     sender that isn't recognized (domains or full addresses).

Only order mail is read: `email@e.krogermail.com` and other Kroger-family
domains. Kroger's developer-portal mail (`krogerapisupport@…`) and anything
not from a Kroger sender is ignored. Each email is processed once, even if it
moves folders.

### The order sensor

`sensor.<store>_kroger_order` shows the current order: `placed`, `ready`,
`completed`, or `none`, plus the unverified `shopping`, `out_for_delivery`
and `cancelled`. A finished order stays visible for two days, then the sensor
goes back to `none`.

Attributes: `order_number`, `window` (e.g. `Mar 4, 2027 4:00pm–5:00pm`),
`window_start` / `window_end` (timestamps; the email's store-local times are
read in Home Assistant's time zone), `modality` (`pickup`/`delivery`),
`item_count`, `subtotal`, `savings`, `tax`, `total` (estimated), `fee` (the
actual fee: a struck-through `$4.95 $0.00` reads as 0.00), `placed`,
`completed`, `updated`, `last_email` (which kind of email last updated it:
`placed`, `ready`, `completed`, …), `untracked_items`, and `recent_orders`.
A dated window from the confirmation is kept when the ready email only says
"Today …".

`shorted_items` and `substitutions` are **absent** unless an email actually
contained that information (absent = unknown; an empty list = none).

**What's kept from order emails:** order number, item count, pickup or
delivery window, subtotal, savings, tax, total, fee, and which kind of email
it was (confirmed / ready / final receipt). Subjects aren't stored or logged
(they contain first names, and the ready email the store address), nor are
delivery addresses. To recognize an email already seen, only a hash of
sender, subject and date (and the Message-ID) is kept. Mail is read with
`BODY.PEEK` (nothing is marked read), and Kroger Restock opens the folder
read-only (`EXAMINE`); Home Assistant's IMAP integration does the rest.

### Items added in the Kroger app

Kroger's emails never list items, and Kroger's API has no order history, so
items added in the Kroger app (by you or anyone else on the account) can't
be identified. Their **number** can: the confirmation email says how many
items the order has.

- When the confirmation arrives, Kroger Restock counts the units it pushed to
  the cart for that order. The rest are **untracked**: e.g. 47 items in the
  order, 35 pushed → **12 untracked**. The pushed items are linked to the
  order number at the same time.
- `sensor.<store>_untracked_items_in_last_order` shows that count (attributes:
  `order_ref`, `item_count`, `tracked_units`, `pickup_window`, `status`,
  `received_at`).
- When the order is picked up / delivered (final receipt), the
  `kroger_restock_untracked_items` event fires once (`order_ref`,
  `untracked_count`, `pickup_window`, `received_at`, `config_entry_id`) and,
  with order notifications on, you're told: *"12 items in your Kroger order
  weren't added through Home Assistant. Scan them when you unload to add them
  to the pantry."*
- `recent_received` includes `untracked_count` (last N days) and
  `untracked_orders`.
- Fewer items than were pushed (removed in the app, or shorted) counts as 0.
- It's assumed Kroger's "NUMBER OF ITEMS" counts units (2 × milk = 2), the
  same way Kroger Restock counts what it pushed.

### Event: `kroger_restock_order_update`

Fired for every order email that changes something. Data: `order_number`,
`status`, `previous_status`, `window`, `window_start`, `window_end`,
`modality`, `shorted`, `shorted_item_ids`, `readded_item_ids` (always empty;
automatic re-adding is disabled), `substitutions`, `email` (which kind of
email: `placed`, `ready`, `completed`, …; replaces `subject`, which carried
first names), `config_entry_id`.

### Limitations

- Parsing depends on Kroger's wording, which can change and may differ by
  banner. An unrecognized email is ignored; the sensor keeps its last state.
- **Automatic re-adding of shorted items is disabled** (the v0.6.0 option
  is gone) until a real Kroger email with item-level shortage data turns up.
- If your emails aren't recognized, open an issue describing the subject and
  layout. Don't paste real emails: remove names, addresses, order numbers and
  amounts.

## Printing

Both printouts use the same layout:

- A header with the date and your store
- Items in your cart (and held items) grouped by aisle, in aisle order, with a
  checkbox, name, size and quantity. Items with no aisle come last under
  **Other**.
- **Waiting — check shelf:** out-of-stock items, in case they're on the shelf
  anyway
- **Needs review:** unmatched and needs-review items
- A footer with the item count

**Receipt printer (ESC/POS).** Any network thermal printer that accepts raw
jobs on port 9100 works; no driver is needed. The integration sends plain
ESC/POS: initialize, bold headers, word-wrapped lines and a paper cut. Choose
58 mm (32 columns) or 80 mm (48 columns) paper.

**Letter-size PDF.** The PDF is laid out in two columns (the receipt is one
column). Sections flow down the left column, then the right, and the last page
is balanced so a short list uses both columns. A section that breaks across a
column repeats its heading with "(cont.)". Every PDF is saved to `/media/kroger_restock/` (turn this
off in options), so you can open it from **Media → My media**. If you enter an
IPP printer URL (for example `ipp://printer.local/ipp/print`, or `ipps://…`),
the PDF is also sent as an IPP Print-Job. Most network printers made in the
last decade support IPP and PDF; if yours doesn't accept PDF, use the saved
file instead.

<!-- Screenshot placeholder: receipt and PDF printouts -->

## Restock scanner card

A dashboard card with a **Scan** button and the most recently added items.
It comes with the integration: there's no separate download. On startup the
integration adds it to your dashboard resources (**Settings → Dashboards →
⋮ → Resources**, `/kroger_restock_frontend/kroger-restock-card.js`) and
updates the version there after each update, so browsers don't keep an old
copy. After an update, restart Home Assistant and reload the page (in the
app: Settings → Companion app → Debugging → Reset frontend cache).

**Add it:** edit a dashboard → **Add card** → the **By card** tab (the
dialog opens on *By entity*, which only searches entities) → search
**Kroger**, and pick **Kroger Restock scanner**. It picks the **Recently scanned** sensor on its own.

**YAML-mode dashboards:** resources can't be added for you there; the card
is still loaded on every page, or add it yourself:

```yaml
lovelace:
  resources:
    - url: /kroger_restock_frontend/kroger-restock-card.js
      type: module
```

```yaml
type: custom:kroger-restock-card
entity: sensor.kroger_restock_recently_scanned   # your store's sensor
title: Groceries          # optional
rows: 10                  # items shown (1-25)
scanner: auto             # auto | app | camera | off
show_input: true          # text field: barcode, item name or product link
show_actions: true        # − / + / Undo / Fix buttons
shortcut: Grocery scan    # optional: a button that runs this iPhone Shortcut
show_order: true          # order progress at the top (default on)
order_entity: sensor.kroger_restock_kroger_order  # optional: found automatically
unload_entity: switch.pantry_hub_unload           # optional: found automatically
```

**Order progress (v0.18.4):** while an order is on its way, the top of the
card shows where it is: **Placed → Shopping → Ready → Picked up → Put away**
(delivery: *On the way → Delivered*), with the pickup window and item count.
After pickup the last step, **Put away**, stays for 6 hours (and as long as
Unload is on), with the number of items that weren't on your list. When
[Pantry Hub](https://github.com/thermitehash/ha-apps) 0.4.8 or later is
installed, an **Unload** switch sits next to it: it turns Pantry Hub's
`switch.pantry_hub_unload` on or off, which puts the scanner station (and
Pantry Hub's page) into Unload, so you can scan everything as you put it
away. Without Pantry Hub there's no switch. The flow follows the
[order sensor](#the-order-sensor), so it needs order tracking from emails;
with no current order nothing is shown. Turn it off with `show_order: false`.

| Ready for pickup (light) | Putting away, Unload on (dark) |
| --- | --- |
| ![Order ready for pickup](docs/screenshots/card-order-ready-light.png) | ![Putting away with Unload on](docs/screenshots/card-order-putaway-dark.png) |

**Scan button:**

| Where | How it scans |
| --- | --- |
| Home Assistant app (iPhone, Android) | The app's own barcode scanner, when the app offers one. It stays open: scan item after item, and each result shows in the scanner. Close it when done |
| Browser over https (Home Assistant Cloud, or your own certificate) | The camera, full screen. Chrome on Android uses the browser's barcode reader; Safari, iOS and Firefox use a reader that ships with the integration (about 1 MB, loaded only when the camera opens, never from the internet) |
| Plain http | No camera (browsers only allow it over https). Use the text field |

`auto` uses the app's scanner when it's there, otherwise the camera. Scans
from the card are recorded with source `card`.

**Text field:** type a barcode, an item name, or paste a product link; it
sends `scan_upc` or `add_item` as appropriate.

**Fix button:** next to Scan, with a count of every item that needs a
product picked (needs review or not found), not only recent ones. Tap it to
go through them one by one in the pick pop-up (*1 of 3*): pick a match,
**Skip** to leave one for later, or **Done** to stop. It's greyed out when
nothing needs fixing.

**Recent list:** the last items that landed on the list (scanned, typed,
shared or spoken), newest first. Scanning something already on the list
moves it to the top. QR codes and other ignored scans aren't listed; the
result line above the list shows them. Each row shows the quantity, its
status and aisle, and how long ago it was added:

- **− / +** change the quantity (`set_quantity`). At quantity 1 the − button
  is a bin: tap it, then **Remove?** to confirm. Lowering an item that's
  already in the Kroger cart shows *"Remove N from the Kroger app cart"*.
- **Undo +1** on items you just scanned again.
- **Fix** (items that need review or weren't found) opens **Pick the right
  product**: up to 5 closest matches from your store, each with size, price,
  aisle, picture and stock. Tap one to resolve the item: it's pushed to the
  cart if it's in stock, and a barcode fix is remembered for the next scan.
  Not the right ones? Search by name in the same pop-up. **Remove item** is
  there too. (On a phone it opens as a sheet from the bottom.)
- **Other stores** on items Kroger doesn't carry: links to Target, Walmart,
  Amazon, CVS and Walgreens, and in Fix the name it was found as. See
  [Barcodes Kroger doesn't carry](#barcodes-kroger-doesnt-carry).

| Not at Kroger: other stores (light) | In Fix (dark) |
| --- | --- |
| ![Other stores on unmatched rows](docs/screenshots/card-other-stores-light.png) | ![Other stores in the Fix pop-up](docs/screenshots/fix-other-stores-dark.png) |

**The "Recently scanned" sensor** feeds the card and works on its own: its
state is the newest item and its `items` attribute lists the last 25 (name,
size, quantity, status, `status_text`, aisle, result, `at`, `added`,
`can_undo`, `item_id`, and for items that need review `candidates`: up to 5
closest matches with `product_id`, name, brand, size, price, aisle,
`image_url` and `in_stock`; for barcodes Kroger doesn't carry
`elsewhere`, as in the `scan_upc` response, with the found `name`). `needs_fix` lists every item that needs a
product picked, oldest first, in the same shape, and `needs_fix_count`
counts them. The list isn't stored in history. A plain Markdown
card can show it too:

```yaml
type: markdown
content: >-
  {% for i in state_attr('sensor.kroger_restock_recently_scanned', 'items')[:5] %}
  - {{ i.name }}{% if i.quantity > 1 %} ×{{ i.quantity }}{% endif %}: {{ i.status_text }}
  {% endfor %}
```

**Not yet tested live:** the app's own scanner (the card reaches it through
an interface the Home Assistant app uses internally; if an app or frontend
update changes it, the card falls back to the camera and text field), and
the camera inside the Home Assistant app. The browser camera and the
built-in reader were tested in Chromium with a generated barcode.

## Scanning with an iPhone Shortcut

Scan a barcode with your iPhone camera and add it straight to the list.

1. Open the **Shortcuts** app and create a new shortcut named **Grocery scan**.
2. Add **Scan QR or Barcode**.
3. Add the Home Assistant app's **Perform Action** (called "Call Service" in
   older app versions). Choose your server, then:
   - **Action:** pick `kroger_restock.scan_upc` **first**. Leaving the Action
     unset while there's text in the data field crashes the Home Assistant
     app.
   - **Data:** exactly this JSON, with the Shortcut's **QR/Barcodes** variable
     (tap the field, then pick it from the variable bar) placed **inside the
     quotes** after `"upc":`:
     ```json
     {"upc": "<QR/Barcodes variable>", "source": "shortcut"}
     ```
     The quotes matter: codes start with 0, and without quotes the leading
     zero is lost.
   - Turn on **Return response** (or "Response data") if it's offered.
     Perform Action hands the action's response back to the Shortcut
     (verified live with the iOS app).
4. Add **Get Dictionary Value** actions on the Perform Action output for
   `result`, `name`, `aisle` and `message`, then **Show Notification** with
   **title** = `result` and **body** = `name · aisle` (e.g. title *in_cart*,
   body *Coca-Cola Classic Soda · Aisle 7*). For `ignored`, show `message`.
   Inserting the whole output shows the raw JSON, which also works.
5. Make it one tap away:
   - **Action button** (iPhone 15 Pro and later): Settings → Action Button →
     Shortcut → **Grocery scan**.
   - **Back Tap** (any recent iPhone): Settings → Accessibility → Touch →
     Back Tap → Double Tap → **Grocery scan**.

The response `result` is `in_cart`, `waiting`, `unmatched`, `needs_review`,
`duplicate` or `ignored`. For `ignored`, show `message`.

**Cover the QR code.** The iPhone scanner prefers QR codes over barcodes, and
many bags and boxes have one near the UPC. Cover it with a finger and aim at
the barcode. If it catches the QR code anyway, the response is `ignored` with
*"Ignored a QR or non-product code - aim at the barcode and cover any QR
code"*, and you also get a notification if notification targets are set.

The iPhone scanner returns a UPC-A as 13 digits with a leading 0 (e.g.
`0040000579793`). That's expected and matches on the first try.

<!-- Screenshot placeholder: the Shortcut -->

The Shortcut shows the result itself, so you don't need
[Notify on every scan](#notify-on-every-scan) for iPhone scans; that option
is mainly for the ESPHome scanner, which has no screen.

### Add from a Kroger product page (Share Sheet)

Add something you found on kroger.com or in the Kroger app without scanning:

1. New shortcut named **Add to Kroger list**. In its details (ⓘ), turn on
   **Show in Share Sheet** and set it to receive **URLs** and **Text**.
2. Add **Get URLs from Input** (input: **Shortcut Input**). The Kroger app
   shares text with the link in it; this pulls the link out. (The integration
   also finds a link inside text, so passing Shortcut Input directly works
   too.)
3. Add **Perform Action**, action `kroger_restock.scan_upc`, data:
   ```json
   {"url": "<URLs variable>", "source": "shortcut"}
   ```
   with the **URLs** variable inside the quotes.
4. Optional: the same **Get Dictionary Value** + **Show Notification** steps
   as the scan Shortcut.

Verified live with the Kroger iOS app. Sharing something already on the
list gives `result: duplicate` and adds 1; fix with `set_quantity` or the
to-do `×N` if that wasn't intended.

Then on a product page tap **Share → Add to Kroger list**. A link that
isn't a Kroger product page is ignored.

### Notify on every scan

Off by default (**Configure → Settings → Notify on every scan**). It's
meant mainly for the [ESPHome wall scanner](#esphome-wall-scanner), which
has no screen; an iPhone Shortcut already shows the response itself. When
on, every scan, typed add or shared link sends one short push to your
notification targets:

| Result | Notification |
| --- | --- |
| Added and pushed | ✓ In cart: *name size* · *aisle* |
| Out of stock | ⏳ Waiting on stock: *name* |
| Unknown barcode | ? Unknown code *code*, replaced a few seconds later by ? Not at Kroger: *name* · sold at Target, Walmart (the stores known to sell it), or · try Target, Walmart, … (all five) when there's no store data |
| Already on the list | ↺ Already on list (qty N): *name* |
| Needs you to pick | • Needs review: *what you typed* |
| QR code / not a product | ⊘ Ignored: aim at the barcode |

They share one notification tag, so rapid scans replace each other instead
of piling up. With no notification targets set, nothing is sent.

The "Not at Kroger" push has one button per store it's sold at, or per store
when that isn't known (Android shows the first three); each opens that
store's link.

The "Already on list" push has an **Undo +1** button (Undo +N for a larger
quantity). It sets the quantity back; if those units were already pushed,
you get the "Remove N from the Kroger app cart" reminder. Tapping it after
the quantity changed again does nothing.

## Blueprint and examples

### "At the store" blueprint

When a chosen person enters a chosen zone (draw one around your store under
**Settings → Areas, labels & zones → Zones**), their phone gets a notification
with the in-cart, waiting and needs-review counts and a link that opens the
list.

[![Open your Home Assistant instance and show the blueprint import dialog with a specific blueprint pre-filled.](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fthrivestorm2%2Fha-kroger-restock%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Fkroger_restock%2Farrive_at_store.yaml)

Or import it manually: **Settings → Automations & scenes → Blueprints →
Import blueprint**, and paste
`https://github.com/thrivestorm2/ha-kroger-restock/blob/main/blueprints/automation/kroger_restock/arrive_at_store.yaml`.

### ESPHome wall scanner

An M5Stack **AtomS3 Lite** on an **Atomic QRCode2 Base**: no soldering,
continuous scanning, RGB LED feedback (green in cart, amber waiting, blue
needs review, red unmatched), and the Atom's button prints (short press) or
syncs (long press). A 3D-printable wall housing is in
[`hardware/housing/`](hardware/housing/). See
[`esphome/README.md`](esphome/README.md) for setup. The older ESP32 + GM65
build is still there as an alternative.

### Example automations

In [`examples/`](examples/). Paste one into a new automation with
**⋮ → Edit in YAML**, then change the IDs marked in the comments.

| File | What it does |
| --- | --- |
| [`nfc_print_receipt.yaml`](examples/nfc_print_receipt.yaml) | Tap an NFC tag (say, on the fridge) to print the list on the receipt printer |
| [`vestaboard_order_day.yaml`](examples/vestaboard_order_day.yaml) | Put a one-line summary on a Vestaboard on order day |
| [`notify_unmatched_scan.yaml`](examples/notify_unmatched_scan.yaml) | Notify your phone when a scanned barcode isn't in the catalog |

## Options

**Settings → Devices & services → Kroger Restock → Configure**:

- **Change store** (by ZIP code)
- **Order type:** Pickup or Delivery
- **Scan debounce** (default 3 s)
- **Order days** and **lead time** (default: none, 1 day). With order days
  set, back-in-stock items are held and pushed from `lead time` days before an
  order day through the order day. Example: order day Saturday, lead time 1 →
  pushed on Friday or Saturday.
- **Stock check interval** (default 3 h)
- **Give-up after** (default 30 days)
- **Notification targets:** `notify.mobile_app_*` actions. With none chosen,
  you get a persistent notification in Home Assistant instead.

- **Notify on every scan** (default off): see
  [Notify on every scan](#notify-on-every-scan).
- **Name unknown barcodes and suggest other stores** (default on): see
  [Barcodes Kroger doesn't carry](#barcodes-kroger-doesnt-carry).

**Cart check** (its own page in the options menu): see
[Pre-order cart check](#pre-order-cart-check).

**Printing** (its own page in the options menu):

- **Receipt printer host** and **port** (default 9100)
- **Paper width:** 58 mm or 80 mm (default 80 mm)
- **PDF printer (IPP URL):** optional
- **Save PDFs to /media/kroger_restock** (default on)

## Tandoor recipes and your pantry

Anything on your [Tandoor Recipes](https://tandoor.dev/) shopping list,
added from a recipe or by hand, is checked against your pantry
([Grocy](https://grocy.info/), which Pantry Hub keeps up to date). If the
pantry has enough, nothing is ordered. If not, the shortfall goes onto the
grocery list, is matched to a Kroger product, and goes to the Kroger cart as
usual. Both are optional; set them up under **Configure → Tandoor recipes**
and **Configure → Pantry (Grocy)**.

**Built against** Tandoor 2.7.8 and Grocy 4.7.1 (the Home Assistant apps'
versions in Nov 2026), using field names from each project's own API schema.

### Setup

Keys are kept: updates and settings changes never clear the Tandoor token,
the Grocy key or your Kroger sign-in, and reopening Configure with the
token or key field left empty keeps the saved one. (Emptying the *address*
disconnects that app.)

- **Tandoor**: the app's address as Home Assistant reaches it (for the
  Home Assistant app: `http://db21ed7f-tandoor-recipes`) and an API token
  (Tandoor → Settings → API) with read **and write** scope. Write is used
  only to check entries off.
- **Grocy**: the app's address (`http://a0d7b954-grocy`) and an API key
  (Grocy → Settings → Manage API keys). Kroger Restock only **reads** Grocy:
  products, units, conversions, stock entries and barcodes. It never changes
  stock (Pantry Hub does that).
- Each connection is tested with a read-only call when you save, with a clear
  message for a wrong address or key. Addresses, tokens and keys stay in the
  integration's settings, aren't logged, and are hidden in diagnostics.

### What happens on each import

Every 15 minutes by default (also the **Import from Tandoor** button and the
`import_tandoor` action):

1. **Unchecked entries** are read, and entries for the same food are combined
   (the note keeps each recipe's amount: *"2 cups · Banana bread; 1 cup ·
   Muffins"*). Foods Tandoor marks *ignore for shopping* and entries snoozed
   in Tandoor are skipped. Each entry is imported once: a re-poll never
   duplicates it, and an item you remove isn't re-added unless Tandoor gets a
   new entry.
   - **Food names are cleaned** before searching Grocy and Kroger: text
     after the first comma and preparation words are dropped
     (*"Velveeta cheese, cut in chunks"* → *Velveeta cheese*; *"2 large
     eggs, beaten"* → *eggs*). The original stays in the row's note, and the
     pickers start with the cleaned words so you can edit them.
2. **Pantry check** (when Grocy is connected). The Kroger product is looked
   up at the same time, so a row that waits already shows its
   **Recommended** product.
   - The food is linked to a Grocy product: your remembered link first, else
     an exact or normalised name match. Otherwise:
     - **Nothing in Grocy plausibly matches** (no name match and no product
       sharing at least half its words) → treated as *have 0*: **Not in
       pantry (no pantry item)**, and the item goes straight to Kroger
       matching and the usual cart rules. A small **Link** on the row lets
       you link it later; that link is remembered for next time. (Useful
       while Grocy is still mostly empty.)
     - **One confident candidate** (at least two thirds of the words shared)
       → used for this import and shown as **Pantry: *product***; not
       remembered unless you link it yourself.
     - **Several plausible candidates** → **Link to pantry item** waits for
       you (with **Order anyway**). **Order all not in pantry** (card button
       and in the Fix walk-through, with a confirm and a count) orders every
       item waiting like this at once.
   - *Needed* is converted to the product's stock unit: Grocy's own
     conversions (product-specific, then general), then Tandoor's food
     conversions, then standard same-kind conversions (lb ↔ oz, cup ↔ tbsp).
     Volume is never converted to weight or count without an explicit
     conversion.
   - *Have* is Grocy's stock, not counting entries past their date, and not
     counting opened ones if the product is set to treat opened as out of
     stock. Tandoor's own "on hand" flag is ignored when Grocy is connected.
   - Enough → **In pantry** (*"have 3 lb, need 1 lb"*), nothing ordered, the
     Tandoor entry stays unchecked. Tap **Have it** to check it off, or
     **Order anyway**.
   - Short → packages = shortfall ÷ package size (Grocy's purchase-to-stock
     factor, else the matched Kroger product's size, else 1 package).
   - Can't compare (no conversion): stock 0 → 1 package; some stock → **Check
     pantry** (*"have 1 bag flour, recipe needs 2 cups"*) with **Order /
     Have it / Skip**. Nothing is guessed. If Grocy doesn't answer, the item
     waits the same way and is checked again on the next import.
   - Every decision shows **Pantry checked HH:MM**, so a wrong stock count
     (for example before Pantry Hub's reader is running) is easy to spot.
3. **How much to order**, shown on every row headed to Kroger:
   - *No pantry stock linked*: **Need 6 cups (Broccoli Cheese Soup) ·
     Kroger: Half gallon = 8 cups → order 1**. The count is the need ÷ the
     matched product's package size, rounded up, whenever both are the same
     kind (volume, weight, or count including "each" / "ct"). Volume is
     never converted to weight. A stick of butter or margarine counts as
     4 oz.
   - *Pantry linked*: **Have 2 cups · need 6 cups · short 4 cups → order 1**
     (Grocy's purchase unit wins when it has one).
   - *Size unreadable or a different kind*: **Can't compare 2 cups with
     1 lb — suggest 1**. In *Ask when unsure* such rows wait (**How many?**)
     with **Order N**; computed counts go through as usual.
   - The row's − / + (and the stepper in **Choose product** and **How
     many?**) changes the count before it goes to the cart. Picking another
     product works the count out again.
4. **Kroger product**: your remembered pick for that food, else the linked
   Grocy product's barcode, else a search at your store. One confident result
   is used; with several, **Choose product** lists them ranked by your own
   history:
   - bought before (most often, then most recent: *"Bought 4× · last Oct 12"*),
   - added to the cart before, or scanned before,
   - the barcode on the linked pantry product,
   - a brand you've bought for similar products,
   - then Kroger's order.

   The top in-stock one is **Recommended** and preselected: one tap on **Add
   to cart** confirms, and the pick is remembered. An out-of-stock favourite
   is shown greyed and the next one is recommended. With no history, nothing
   is preselected. Nothing goes to the cart without a match.

   **Quantities and several products:** choosing a product doesn't close the
   picker. Each result has its own − / + (0 = not chosen), so you can take 2
   of one product, or two sizes that add up to the recipe amount. A running
   total at the top (*"Selected 1 × Half Gallon + 1 × 1 qt = 12 cups · need
   10"*) is green when it covers the need, amber when short, and just lists
   the picks when the sizes can't be compared. **Add to cart** confirms them
   all at once: each product becomes its own cart line, listed under the one
   ingredient row. Removing the ingredient removes its lines from the list,
   not from the Kroger cart (you're told what to take out in the Kroger app).
   A combination is remembered for the food and offered next time as **Your
   usual**, scaled to the new need (rounded up per product); the history
   ranking still orders the list. The "already in cart" check and the
   purchase tally work per product line. Scanned items in Needs review use
   the same picker with a quantity, one product at a time.
5. **Already in the cart?** Before anything goes to the cart, in every
   pantry-check mode (automatic too), Kroger Restock looks at its own cart
   record: what *it* added since your last order, from scans or earlier
   imports. If the same Kroger product (UPC / product ID), or the same Tandoor
   food (through your remembered pick), is already there, nothing is added.
   The row says **Already in cart (added Mon by scan)** (or *by Tandoor*;
   *by hand* for typed items) with two buttons:
   - **Add more**: adds the shortfall Kroger Restock worked out for this
     entry (1 if it couldn't work one out); the Tandoor entries are then
     checked off when the item is received.
   - **Skip**: marks it handled. Nothing is added, and the Tandoor entries
     stay unchecked.

   These count in **Waiting on a decision** and are part of the card's **Fix**
   walk-through. Until you answer, re-imports and re-polls never add it.
   A Tandoor item for something you scanned this cart cycle joins that row
   instead of making a second one (if the scanned row is still waiting on
   stock, its quantity simply goes up).

   **When the record resets:** when the *order confirmed* email for that cart
   arrives (Kroger's "Order Confirmed" / "Pickup Order Confirmed" email,
   status `placed` in [order tracking](#order-tracking-from-emails)).
   Everything added before that email belongs to the placed order; the next
   import adds normally. If that email was missed, the order's final receipt
   stands in. Without order-email tracking, an item leaves the record when
   it's received or removed from the list. A question still open when the
   order is placed reads **In your last order (…)**; removing its row lets
   the Tandoor entries be imported again on the next poll.

   **Limit:** the Kroger cart can't be read. **Items added directly in the
   Kroger app or website can't be seen**, so they may be added again.
6. Matched items follow the normal list → cart rules.
7. **Back to Tandoor** (on by default): an entry is checked off when its item
   is received (order email or marked received), or when you tap **Have it**.
   Adding to the cart alone doesn't. If Tandoor is unreachable, check-offs
   wait and are retried; the Kroger side never waits for Tandoor.

**Pantry check setting**: *Off* (order everything from Tandoor), *Ask when
unsure* (default: computed shortfalls and foods with no pantry item are
ordered; only several possible pantry products, or amounts that can't be
compared, wait for a tap),
or *Order the shortfall automatically* (also uses the recommended product
without a tap, but only when you've bought it at least 3 times and it's in
stock).

**Purchase tally**: to rank products, Kroger Restock keeps, per Kroger
product, how many times you've received it, the first and last date, and its
brand: no prices, order numbers or per-order quantities. It was seeded once
from the history already on Home Assistant, stays on Home Assistant, and
**Forget purchase history** (button or action) clears it, along with the
cart tally.

In the scanner card, imported items show a **Tandoor** chip, the recipe note
and the pantry decision; **Choose**, **Link** and **Check** open their
pickers, **Already in cart** rows have **Add more** / **Skip**, and the
**Fix** button walks through all of them. Status lines at
the bottom show the last import and pantry check (or the error).

## Pre-order cart check

Kroger's API can't read your cart, so Home Assistant only knows what it
pushed. The cart check asks you to compare before you order:

- **When:** with order days set, `hours before` the start (midnight) of each
  order day (default 6 → 6 pm the evening before). With no order days, weekly
  on the chosen day and time (default Saturday 6 pm). Off by default:
  **Configure → Cart check**.
- **What it says:** *"Home Assistant thinks your Kroger cart has 3 items:
  Coca-Cola ×2, Eggs ×1. 2 waiting on stock."* Unconfirmed pushes (Repairs)
  are listed separately.
- **Buttons:** **Matches** (dismiss) · **Something's missing from HA** (type
  item names, comma-separated; each is recorded with `already_in_cart: true`,
  so it's on the list but not pushed) · **Open list**.
- It **never changes the Kroger cart.** Without notification targets it
  becomes a persistent notification (no buttons).
- Run it any time with `kroger_restock.cart_check`, which returns
  `in_cart`, `unconfirmed` and `waiting`.

## Limitations

These come from Kroger's public API:

- **The cart is write-only.** The API can add to your cart but can't read it
  or remove from it. The integration keeps its own record of what it pushed.
  **If you remove or change items in the Kroger app or website, Home Assistant
  won't know.** Deleting an item from the Home Assistant list doesn't remove it
  from your Kroger cart either.
- **No Kroger Shopping List, order history or checkout.** You still place the
  order in the Kroger app or website. Order *status* can come from Kroger's
  emails instead; see [Order tracking](#order-tracking-from-emails).
- **Daily rate limits** apply per endpoint (about 10,000 product calls, 5,000
  cart calls and 1,600 location calls per day). The integration caches product
  lookups and barcode matches, checks duplicates before calling the API, and
  batches cart pushes. Call counts appear in diagnostics.
- **Stock levels are Kroger's estimate.** Items with no stock data are treated
  as available.
- **Existing cart contents can't be read.** Items already in your cart (added
  in the Kroger app) aren't on the Home Assistant list, and scanning one adds
  another. The same goes for Tandoor imports: the "already in cart" check
  only sees what Kroger Restock itself added since the last order, never
  items added directly in the Kroger app or website.
- **Setup sign-in needs a computer** (see step 3).
- Items typed in the to-do UI or spoken through Assist are recorded with
  source `manual`; use `add_item` with `source: assist` to tag them yourself.

## API verification status

| Item | Status |
| --- | --- |
| OAuth URLs, HTTP Basic client auth, refresh grant, 30-minute tokens | Verified against Kroger's OpenAPI specs |
| `profile.compact` scope | **Verified live** (HA 2026.11, Nov 2026: the entry's unique ID is the Kroger profile UUID) |
| Cart body, 204 response, 13-digit UPC, PICKUP/DELIVERY | Verified against the specs |
| Rate limits, `stockLevel` values | Verified against the specs |
| Product calls with the **user token** | **Verified live** (v0.6.0, Nov 2026: `products_use_app_token: false`) |
| Barcode normalization with iPhone scans | **Verified live** (13-digit codes with a leading 0 matched on the first candidate) |
| `stockLevel` in product responses | **Verified live** (`HIGH` returned) |
| Cart add | **Verified live** (pushed, `pushed_quantity: 1`; two national-brand items end to end) |
| Store attributes (`store_name`, `store_address`, `location_id`) and the checklane aisle rule | **Verified live** (v0.8.0) |
| Items and debug log level survive an update + restart | **Verified live** (v0.8.0) |
| Order-email folder baseline against real Gmail | **Verified live** (v0.10.0: linking didn't process existing order mail; the "Baselined N" info line wasn't checked because logging was at WARNING) |
| Out-of-stock path | **Verified live** (v0.10.0: scanned item went to `waiting`, `pushed: false`, aisle `Produce`) |
| Named-area aisle rule (`Produce`) | **Verified live** (v0.10.0) |
| Back in stock → pushed + notified | Not yet tested live |
| Kroger store-brand items | **Verified live** (v0.11.0: store-brand barcode scanned from iPhone matched, `in_cart`, aisle returned) |
| QR code scanned by mistake | **Verified live** (`ignored` with the message, nothing added) |
| PDF print over IPP | IPP printer configured (Nov 2026); printing not yet tested live |
| Share Sheet Shortcut from the Kroger iOS app (`url`) | **Verified live** (v0.11.0: Get URLs from Input → `scan_upc` matched the product; name and aisle in the response) |
| `product_id`, Notify on every scan, cart check | New in v0.11.0; tested in CI, not yet live |
| `set_quantity`, to-do `×N` lowering, Undo +1 | New in v0.12.0; tested in CI, not yet live |
| Restock scanner card: list, text field, row buttons | New in v0.13.0; unit tests plus a real-browser check (Chromium); not yet live |
| Card order progress and Unload switch | New in v0.18.4; unit tests plus a real-browser check (Chromium) at 390 px, light and dark; not yet live |
| Card's browser camera + built-in barcode reader | Tested in Chromium with a generated EAN-13 (fake camera); not yet on a phone |
| Card using the Home Assistant app's own scanner | Not yet tested |
| Card appears in Add card → By card (real Home Assistant frontend) | **Verified** (v0.13.1, Home Assistant 2026.10 in CI-like setup) |
| Fix pop-up: pick from 5 matches, search, remove | New in v0.14.0; unit tests plus Chromium check; not yet live |
| Fix button with count, greyed when nothing to fix | New in v0.15.0; unit tests plus Chromium check; not yet live |
| Stock check at order time; ask only about out-of-stock items at pickup | New in v0.16.0; tested with sample order emails; not yet live |
| Second stock check at pickup/delivery; ask about items out at either check | New in v0.17.0; tested with sample order emails; not yet live |
| Untracked-items count (order item count vs. pushed units) | New in v0.17.3; tested with sample order emails; not yet live. Assumes Kroger's item count is in units |
| Tandoor import, pantry check, history ranking, check-off | New in v0.18.0; tested against fakes shaped from the Tandoor 2.7.8 and Grocy 4.7.1 schemas; not yet run against the real apps |
| Tandoor items already in the cart: ask instead of adding; reset on the order-confirmed email | New in v0.18.1; unit tests with sample order emails; not yet live |
| Unlinked foods: not in pantry → Kroger; one confident candidate auto-linked; cleaned food names; bulk order | New in v0.18.2 after the first live import (every item waited on "Link to pantry item"); unit tests; not yet re-run live |
| Order email parsing on a real confirmation (window, item count, totals, untracked count, stock check) | **Verified live** on the first real order (v0.18.2). Pickup fee read as 0.00 from the HTML email: fixed in v0.18.3, not yet live |
| Shortcut Perform Action returning response data | **Verified live** (HA iOS app: the `scan_upc` response JSON reached the Shortcut) |
| Whether the cart accepts an out-of-stock UPC | Unknown (`tests/test_live_cart.py`, run locally). The integration never pushes out-of-stock items either way |
| Refresh-token lifetime | Unknown |

## Troubleshooting

- **"Kroger sign-in expired" repair:** Kroger rejected the saved refresh token.
  Open the integration and re-authenticate. Scans that fail during this time
  return an error; items already on the list are kept.
- **Diagnostics:** **⋮ → Download diagnostics** on the integration. Tokens,
  your account ID, your store (name, address and store ID) and order numbers
  are redacted.
- **Debug logs:**

  ```yaml
  logger:
    logs:
      custom_components.kroger_restock: debug
  ```

  Debug logs show, for each product call, whether the **user** or
  **client-credentials** token was used, and, for each scan, every barcode
  candidate tried in order with hit/miss.

## Development

```bash
python3.14 -m venv .venv && . .venv/bin/activate
pip install -r requirements_test.txt
ruff format . && ruff check .
pytest
UPDATE_GOLDEN=1 pytest tests/test_printing.py   # after changing a print layout
python script/gen_translations.py   # after editing strings.json
node script/render_icons.js         # after editing assets/*.svg
```

**Scanner card** (TypeScript + Lit, in `frontend/`). The built files in
`custom_components/kroger_restock/frontend/` are committed, because HACS
installs the repository as is; CI rebuilds them and fails if they differ.

```bash
cd frontend
npm ci
npm run typecheck && npm test
npm run build      # after any change in frontend/src
```

**Releasing:** bump `version` in `manifest.json` (and optionally add
`docs/releases/v<version>.md`, first line = title). When that reaches `main`
and the Validate workflow passes, the Release workflow tags and publishes it.
A version that's already released is skipped.

**Test environment:** CI runs the tests on Home Assistant 2026.10.4, the newest
version `pytest-homeassistant-custom-component` supports so far, while the
integration's minimum is 2026.11 (`hacs.json`). Bump the pinned test package
once one for 2026.11 is out.

`tests/test_live_cart.py` is an optional, manual check against the real API
(it shows whether Kroger's cart accepts an out-of-stock UPC). It is skipped
unless `KROGER_LIVE_*` environment variables are set, and it adds one unit to
the real cart. Run it locally, never in CI or a cloud session.

## Roadmap

1. ✅ **Core:** OAuth, store selection, API client, barcode normalization,
   storage, to-do list, `scan_upc` / `add_item` / `resolve_item` / `sync`,
   cart push, scan event, tests, CI
2. ✅ Stock re-checks, `held` and order-day window, give-up flag,
   notifications, `readd_item`, check-stock button
3. ✅ Printing: ESC/POS receipt printer and letter-size PDF over IPP
4. ✅ Blueprint, example automations, iOS Shortcut guide
5. ✅ ESPHome wall scanner ([`esphome/`](esphome/))

## Future plans

See [docs/ROADMAP.md](docs/ROADMAP.md): learned name → product matching, and
a Tandoor Recipes shopping-list connector.

## Privacy

Kroger Restock collects nothing for the developer: no accounts, analytics,
tracking, ads or crash reporting, and no developer servers. It runs in your
Home Assistant and talks to Kroger directly, under your own Kroger account.
See [PRIVACY.md](PRIVACY.md) for what it handles, what goes to Kroger, and how
to delete it.

## License

[MIT](LICENSE)
