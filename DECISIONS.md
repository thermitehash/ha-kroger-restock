# Decisions

Decisions made while building, each with a one-line reason. Newest first.

## v0.19.1: older unmatched items

- **The card always gets links for an unmatched barcode**: when an item has
  no stored `elsewhere` (scanned before v0.19.0), the sensor builds the
  barcode searches on the fly, so nothing waits on a restart or a lookup.
- **Names for those items are looked up once at startup**, in the
  background, 10 s apart (UPCitemdb's free tier allows 6 lookups a minute),
  and never send a push: they weren't just scanned. Only items with no
  `elsewhere` at all are looked up; an item whose lookup found nothing isn't
  retried.

## v0.19.0: other stores for barcodes Kroger doesn't carry

- **Names come from keyless sources only**: Open Food Facts (then Open
  Beauty Facts, then Open Products Facts) and UPCitemdb's free trial
  endpoint (100 lookups a day per IP, no sign-up). Both are asked at once;
  the open databases' name wins (cleaner), UPCitemdb adds the Amazon ASIN.
  Keyed APIs (Walmart affiliate, Amazon PA-API, Barcode Lookup, Go-UPC) were
  ruled out: each needs a key or business account to be pasted somewhere.
- **Only Amazon gets a product-page link** (`amazon.com/dp/<ASIN>`).
  UPCitemdb's free plan does list other stores' offers, but as affiliate
  redirects through upcitemdb.com, and in a hand check Target's went to the
  home page and CVS's through an ad network. Store searches are predictable
  and carry no tracking.
- **Search by barcode at Target and CVS, by name at Walmart and
  Walgreens.** Checked by hand on 2026-12-06 with 049000028911 (Diet Coke
  12-pack): Target and CVS found exactly that product; Walmart found
  nothing. Walgreens and Amazon blocked the automated check, so they search
  by name (Amazon only without an ASIN). No name: everyone searches the
  barcode.
- **The lookup runs after the scan answers**, so the scanner's beep and the
  "? Unknown code" push aren't delayed; when a name comes back the push is
  replaced (same tag) with "? Not at Kroger: *name*" and one URI button per
  store. Nothing found: no second push.
- **The item is renamed only if it was still named by its barcode**, and the
  found name is searched at Kroger; matches become the item's Fix
  candidates. The status stays *not found* (no new status, so sensors,
  counts and the to-do list behave as before).
- **A late answer changes nothing** if the item was fixed or removed in the
  meantime.
- **Lookups are cached in memory per barcode** until Home Assistant
  restarts (a rescan or a second unknown item doesn't call again); the
  result itself is saved on the item.
- **On by default** (Heather asked for it; only the barcode leaves the
  house). Off still shows the store links, as barcode searches.
- **No prices or stock**: none of the five stores offers them without a
  business key, and UPCitemdb's prices were years old (2020 for Target).
- **"Sold at" lights stores up; it doesn't hide the rest** (Heather asked
  "light up or only show"). A store is lit when UPCitemdb's offers list its
  domain (or, for Amazon, there's an ASIN), whatever the offer's age.
  Unlisted stores are dimmed but kept: the offer list is often incomplete,
  and Open Food Facts-only names carry no store data at all (then nothing is
  lit or dimmed). Lit stores are listed first. The push, being small, gets
  buttons only for lit stores when there are any.

## v0.18.4: order progress on the card, Kroger temperature

- **The flow follows the order sensor's status** (Placed, Shopping, Ready /
  On the way, Picked up / Delivered, Put away); "ready" on a delivery order
  stays on Shopping. Nothing new is stored: the card reads the sensor.
- **Put away lasts 6 hours after pickup** (`completed`), matching Pantry
  Hub's 6-hour unload window, and stays while Unload is on. After that the
  flow hides, even though the sensor keeps the finished order for 2 days.
- **The Unload switch is Pantry Hub's own entity** (`switch.pantry_hub_unload`
  over MQTT discovery, Pantry Hub 0.4.8), found automatically; the card calls
  `switch.turn_on` / `turn_off`, never Pantry Hub directly. No switch, no
  toggle (Kroger Restock works without Pantry Hub).
- **The flow sits above the Scan controls** and is on by default
  (`show_order: false` hides it), so an existing card shows it without edits.
- **`temperature` in `lookup_product`** is Kroger's `temperature.indicator`
  as sent (`Ambient`, `Refrigerated`, `Frozen`), else null. Cached lookups
  from before this version lack it until the 7-day cache entry expires.

## v0.18.3: pickup fee from the HTML email

- **The fee amounts may sit on the next line** after the "Pickup Fee"
  label: Kroger's real confirmation is HTML only, and the label and amounts
  are separate table cells. The next non-empty line is used only when it
  holds nothing but dollar amounts, so unrelated text with a price is never
  read as the fee. The last amount still wins (`$4.95 $0.00` → 0.00).
- **The fixture is synthetic**, like the others: the real email's table
  layout with made-up details, not a copy of the email.

## v0.18.2: unlinked foods don't block the import

- **Each picked product is its own list item** (cart line), with `group`
  pointing at the ingredient's row: cart pushes, the cart record ("already in
  cart"), the purchase and cart tallies, stock checks and order
  reconciliation all keep working per line, unchanged. The ingredient row is
  the first product's line and keeps the Tandoor entries (checked off when
  it's received).
- **A product of a combination that's already in the cart** becomes an
  "Already in cart" question on that row (per line); the other products go
  to the cart. If every product is already there, the ingredient itself
  waits as the question.
- **A remembered combination opens the picker next time** ("Your usual",
  prefilled) rather than ordering by itself: the request said "next time
  the picker opens prefilled". A single remembered product still orders by
  itself, as before. Scaling: each product's quantity × new need ÷ old need,
  rounded up, when the need is in the same unit; otherwise as remembered.
- **A single pick with untouched quantities lets the server size it** from
  the package (0.18.2 order line); a quantity you set is sent and kept.
- **The running total uses one package in the need's unit**, computed on
  Home Assistant (same rules as the order line, butter sticks included) and
  sent with each result, so the card doesn't duplicate unit logic.

- **Package count compares same-kind units only** (standard factors:
  volume, weight, count with "each" / "ct" / "dozen" as pieces); Tandoor's
  own volume↔weight conversions aren't used for Kroger sizes (the request
  said never). Kroger's "oz" is weight; "fl oz" is volume, so cups vs a
  "16 oz" package is "can't compare".
- **Word sizes are read** ("Half Gallon", "Gallon", "Each", "Dozen").
- **A butter or margarine stick is 4 oz** (a food-specific unit fact, weight
  to weight, so it doesn't break "never volume↔weight"); used for the Kroger
  package count and the Grocy comparison. Foods whose name also says peanut,
  almond, cashew, nut, apple, cocoa, shea or sunflower are left out. A stick
  is never compared with a volume.
- **The need is summed in the first entry's unit**; if entries can't be
  summed (different kinds), it's "can't compare".
- **Can't compare waits only in Ask when unsure** (new status
  `confirm_quantity`, counted in Waiting on a decision and in Fix);
  automatic mode orders the suggested 1, as the request said computed
  counts go through.
- **A stepper count is kept** through re-checks; it's dropped when another
  product is picked (the count is worked out again), except a count set
  before any product was chosen, which the first pick keeps. The Choose
  sheet sends its count with the pick.
- **The order line is shown until the item is in the cart**; afterwards
  the cart record and the normal quantity rules apply.

- **"Plausible" = at least half the words shared** (singular, case-insensitive;
  shared / all words), **"confident" = at least two thirds**. A single
  candidate below two thirds still asks: "butter" vs a pantry "peanut butter"
  scores one half, and auto-linking it would wrongly say "in pantry" and
  skip ordering, which is worse than one extra question.
- **Not in pantry orders the recipe need, sized by the Kroger package**
  (there's no Grocy purchase unit), the same sizing as Pantry check "off".
- **An auto-link isn't stored** (only links you pick are remembered, as in
  0.18.0): Grocy is filling up, and a better product may appear.
- **Linking an item that's already past the pantry check** (ordered as not
  in pantry) only remembers the link and updates the label; it never
  re-checks or changes the cart.
- **Exact and normalised name matches try the original name too**: "large
  egg" still matches a pantry "Large Eggs" although its cleaned search
  words are "egg".
- **Name cleaning drops** text after the first comma, parenthesised text,
  a leading amount and its unit ("1 1/2 cups"), prep words anywhere
  (chopped, diced, minced, sliced, softened, melted, beaten, grated, divided,
  optional, fresh, finely…), prep phrases (cut in/into chunks, to taste, at
  room temperature…), and large/small/medium/extra only when they lead the
  name. If nothing is left, the original is kept.
- **The row's name is the cleaned name**; the original Tandoor name leads
  the note, and stays the food's identity (links, matches, check-offs).
- **"Order all not in pantry" = every item waiting on Link to pantry item**,
  ordered as with Order anyway. Items that then need a Kroger product choice
  stay in Fix; nothing is guessed.
- **The Kroger lookup runs in parallel** with the Grocy calls and its result
  is reused for ordering (no second search).

## v0.18.1: Tandoor items already in the cart

- **Reset on the order-confirmed email (status `placed`)**, using that
  order's `placed_at`: the time the first email parsed as `placed` ("Order
  Confirmed" / "Pickup Order Confirmed") was received. It's the moment the
  cart became an order, and the same cut-off the untracked-items
  reconciliation already uses. Later emails (ready, receipt) come hours or
  days later; resetting on them would forget items already added to the next
  cart. An order cancelled after it was placed still counts as the reset. If the
  confirmation was missed, the receipt (`completed_at`) stands in, the same
  fallback the order stock checks use; otherwise the record would never
  reset for that order.
- **A push that's in flight or unconfirmed (pending units) is in the
  current cart**, whatever its old push time: those units were just sent.
- **Removing a row that holds a question releases its Tandoor entries**, so
  the next poll imports them again rather than losing them (they're still
  unchecked in Tandoor).
- **Add more reports `pushed: false`** when the units are on the list but
  not in the cart (out of stock, held, push unconfirmed); the card says "not
  in the cart yet" instead of a plain success.
- **The cart record is the items themselves**, not a new list: in-cart,
  pushing or check-cart items with units pushed (or pending) after the last
  `placed_at`. No new storage to keep in sync, and removing an item from the
  list removes it from the record.
- **The question lives on the row that's in the cart** (`cart_duplicate` on
  that item): the Tandoor item merges into it rather than standing as a
  second row. Its status isn't changed, so order reconciliation, stock checks
  and "mark received" treat it exactly as before.
- **Waiting entries aren't attached to the row until Add more**, so a skipped
  entry is never checked off in Tandoor when the row is received.
- **New entries for a food already in the cart become their own item**
  (pantry check first), instead of joining the in-cart item and pushing more
  automatically as 0.18.0 did. Only something that would go to the cart is
  checked; in-pantry and check-pantry results work as before.
- **Choose (resolve_item) asks too** when the picked product is already in
  the cart: "before a Tandoor item goes to the cart" covers a product you
  pick.
- **Add more after the order was placed starts a new row** for the new cart,
  so the placed order's row (and its reconciliation) isn't changed.
- **Questions survive the reset**: nothing is added without your answer, and
  the entries are already recorded, so dropping the question would lose them.
- **"by hand"** for typed items (card, Assist, to-do): the request named scan
  and Tandoor; calling a typed item a scan would be wrong.
- **A separate action (`already_in_cart_decision`)** rather than new values
  for `pantry_decision`: its `skip` removes the item, which would remove the
  scanned row here.
- **Keys survive updates (standing rule).** The Tandoor token, Grocy key
  and Kroger sign-in are never cleared or asked for again by an update, a
  settings migration or reopening Configure: an empty key field keeps the
  saved value (an empty *address* still disconnects, as the page says), and
  every Configure page merges into the saved options. Settings stay config
  entry 1.1. Any future format change goes through `async_migrate_entry`
  (added now; it refuses entries saved by a newer release rather than guess),
  and `tests/test_keys_preserved.py` upgrades a v0.18.0 entry with both keys
  and checks they're kept and used. A release that changes settings says
  "keys preserved" in its notes.
- **A Tandoor item joins a scanned row still waiting on stock (or held)**,
  raising its quantity: it isn't in the cart, so there's nothing to confirm.
  An in-cart row from a placed order gets a new row instead (new cart).

## v0.18.0: Tandoor shopping list → pantry check → Kroger

- **Built against Tandoor 2.7.8 and Grocy 4.7.1**, the versions of the
  installed Home Assistant apps (Tandoor app 2.7.8 = upstream 2.7.8; Grocy app
  0.26.5 ships Grocy 4.7.1). Field names come from Tandoor's generated OpenAPI
  client and API views at tag 2.7.8, and from Grocy's `grocy.openapi.json`
  and migration 0232 (the `quantity_unit_conversions_resolved` view) at
  v4.7.1. Not verified against the running instances: this cloud session
  can't reach the home network.
- **Tandoor 2.7.8's shopping-list endpoint has no "checked" filter**: it
  returns unchecked entries plus recently completed ones, so checked entries
  are dropped client-side, as are entries with a future `delay_until`
  (snoozed in Tandoor).
- **`ignore_shopping` isn't in the entry's food object**, so each food is
  read once (`GET /api/food/{id}/`) and cached in storage.
- **Tandoor auth `Authorization: Bearer <token>`**, token needs read+write
  scope (the endpoints require `CustomTokenHasReadWriteScope`; write is only
  used for check-off: `PATCH /api/shopping-list-entry/{id}/ {"checked":
  true}`).
- **Grocy is read-only by construction**: the client has no write methods
  (tests assert every Grocy call is a GET).
- **Pantry decisions use new item statuses** (`in_pantry`, `check_pantry`,
  `link_pantry`); product choice reuses `needs_review` with ranked
  candidates (`reason`, `recommended`). Fits the existing list, card and Fix
  flow.
- **Standard same-kind unit conversions** (mass, volume, count) are used last,
  after Grocy and Tandoor conversions: lb↔oz or cup↔tbsp are facts, not
  guesses; volume↔weight is never converted without an explicit conversion.
- **A Tandoor entry without a unit counts as "piece"**, matching a Grocy stock
  unit named piece/each/count.
- **Expiry**: stock entries with a best-before date before today aren't
  counted, whatever Grocy's due-date type (conservative: may order a little
  more, never less).
- **Opened stock** is excluded only when the product has "treat opened as out
  of stock" set (Grocy's own flag).
- **Automatic name links aren't stored**; only links you pick are remembered
  (so renaming a Grocy product doesn't leave a stale link).
- **Unlinked foods wait (Link to pantry item)** rather than ordering: stock is
  unknown, and "never guess" applies.
- **Grocy unreachable** → the item waits as Check pantry ("Pantry unavailable
  …") and is re-checked automatically on the next import; never ordered
  silently.
- **"Skip" removes the item and keeps its entries recorded**, so it isn't
  re-imported; Tandoor isn't touched.
- **"Have it" checks the entries off (if check-off is on) and removes the item.**
- **"Order" / "Order anyway"** orders the full need (not the shortfall): the
  user has decided the pantry count isn't usable.
- **Package size from the Kroger product** (when Grocy has no purchase factor)
  is computed once the product is matched, from its size text (fractions
  supported: "1/2 gal").
- **Recommendation requires a history reason**; with no history nothing is
  preselected. Out-of-stock products are never recommended.
- **Brand preference is stored with the purchase tally** (brand per product)
  so "same brand as past purchases" works after the 14-day received log is
  purged; the request listed product ID, count and dates and excluded
  prices, order numbers and per-order quantities; brand is product data.
- **Cart tally** (times added to the cart per product) is kept alongside, as
  "cart history"; Forget clears both.
- **Backfill once** from the received log and received items still on the
  list; Forget doesn't trigger a new backfill.
- **Imported Tandoor items are added to the card's recent list**, so their
  rows (chip, note, decision) are visible, not only when they need a fix.
- **Decision sensor counts product choice + pantry link + check pantry**
  (including product choices for scanned/typed items: they wait on the same
  person).
- **Connection URLs are redacted in diagnostics too** (the request said URLs
  and keys); the defaults suggested in the settings text are the apps'
  internal hostnames.

## v0.17.4: diagnostics with orders present

- **Treat non-list shorted/substitutions as empty** (count 0): None means "no
  email said", the usual case, and crashed diagnostics.
- **Also redact `location_id` and items' `order_ref`:** the review asked that
  store details and order numbers stay hidden; `order_ref` (added in 0.17.3)
  was exposed through the items list, and the store ID was shown in plain
  text.
- **Add order counts (item count, tracked/untracked units, stock checked) to
  diagnostics:** no personal data, and they explain the untracked-items
  number.
- **Through a pull request:** from now on every change, docs included, goes
  through a PR; nothing is committed straight to main.

## v0.17.3: items added in the Kroger app

- **Reuse the existing order-email reading (HA's IMAP integration) instead of
  adding a second IMAP client.** Order tracking already reads only
  `email@e.krogermail.com`, parses order number, item count, window and totals,
  is off until an IMAP connection is linked, and auto-marks received items on
  the final receipt; a second mail connection would duplicate it.
- **Open the folder read-only (EXAMINE) on Kroger Restock's own IMAP
  connection** (the baseline). Every fetch already used `BODY.PEEK`; HA's IMAP
  integration's own polling uses SELECT but only ever PEEKs, and Kroger Restock
  never calls its seen/move/delete actions.
- **Stop storing and logging email subjects.** They contain first names (and the
  ready email the store address), beyond the allowed fields. `last_subject` →
  `last_email` (email kind); the order event's `subject` → `email`; stored
  subjects are dropped by a storage migration (1.8).
- **Kept the experimental shorted / substitution lists.** They hold product
  names, not personal data, have never appeared in real Kroger mail, and are
  covered by existing tests; removing them changes nothing in practice.
- **Also parse subtotal, savings and tax** ("totals" in the request); they're
  on the confirmation email and the order sensor shows them.
- **Reconcile once, when the confirmation arrives** (it's the only email with
  the item count), counting units pushed before the order was placed
  (in-cart, check-cart and pushing items).
- **Fire the event and notification at the final receipt, not at
  confirmation:** the message asks the user to scan items "when you unload",
  and `received_at` is part of the payload.
- **Fire once per order** (`untracked_reported_at`), so a receipt seen twice
  (another folder, restart) doesn't repeat it.
- **Units, not lines:** assume Kroger's "NUMBER OF ITEMS" counts units, matching
  how pushed quantities are counted. Unverified against a multi-quantity order.
- **Clamp at 0:** fewer items than pushed means removals in the app or
  shortages, which aren't "untracked".
- **Link pushed items to the order number** (`order_ref` on each item) at
  confirmation, so `kroger_restock_received` carries it even when the item is
  checked off by hand.
- **Sensor entity ID follows the device-name convention:**
  `sensor.<store>_untracked_items_in_last_order`, not
  `sensor.kroger_restock_untracked_items`, matching every other entity of the
  integration.
- **The notification respects "Notify on order updates";** the event always
  fires.
- **Keep a dated window label** when the ready email only says "Today …"
  (found while testing: the dated label was being replaced by one that goes
  stale the next day).
- **Patch release 0.17.3.**
