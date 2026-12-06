# Privacy policy: Kroger Restock

**Effective date: 6 December 2026**

This policy covers **Kroger Restock**, the Home Assistant integration in this
repository (`custom_components/kroger_restock/`), including its dashboard
card (the Restock scanner), and the ESPHome scanner firmware and blueprint in
this repository.

"We" means the developer, thermitehash. Kroger Restock is an independent
project and is not affiliated with Kroger.

## The short version

**We collect nothing.** There are no accounts, no analytics, no tracking, no
advertising and no crash reporting in Kroger Restock. We run no servers that
your data goes to. Kroger Restock runs inside your own Home Assistant and
talks to Kroger directly, under your own Kroger account and your own Kroger
developer app.

## Where your data lives

Everything Kroger Restock keeps is stored in your Home Assistant:

- **Kroger sign-in.** The Kroger developer app's client ID and secret are
  saved in Home Assistant's application credentials. Your Kroger access and
  refresh tokens are saved in the integration's config entry. Neither is
  included in the integration's diagnostics download.
- **Your grocery list.** The list, the out-of-stock (waiting) queue, what was
  pushed to your Kroger cart, remembered barcode matches, recent scans,
  cached product lookups (kept 7 days) and received items (kept 14 days) are
  in the integration's storage file in Home Assistant's `.storage` folder.
- **Your store.** The store you picked (its Kroger location ID, name and
  address) is in the config entry.
- **Order information** (only if you turn on order tracking; see below).
- **Tandoor and Grocy connections** (only if you set them up). Their
  addresses, the Tandoor API token and the Grocy API key are saved in the
  integration's settings (config entry). They aren't logged and are hidden in
  the diagnostics download.
- **What was imported from Tandoor**: for each item, the food name, the
  amounts and recipe names from the Tandoor entries, and the pantry decision
  (stock read from Grocy, and when it was checked). Also remembered: which
  Tandoor food goes with which Grocy product and which Kroger product.
- **Purchase tally**: for each Kroger product you've received, how many times,
  the first and last date, and its brand. No prices, order numbers or
  per-order quantities. Also the number of times each product was added to
  the cart. Used only to recommend products you usually buy.
- **Printouts.** Receipts go straight to your receipt printer on your home
  network. PDFs are saved in Home Assistant's media folder
  (`/media/kroger_restock`, if that's on) and sent to your network printer if
  you set one up.

## What Kroger Restock handles

To keep your list and your Kroger cart in step, Kroger Restock handles:

- barcodes and Kroger product IDs you scan, type or share,
- product details from Kroger: names, brands, sizes, prices, aisles, stock
  levels and picture addresses,
- items on your list, their quantities and status (in the cart, waiting on
  stock, received, …),
- which items it added to your Kroger cart, and when,
- notes you type on list items.

## Order emails (optional, off by default)

Kroger's API can't read your orders, so Kroger Restock can read Kroger's
order emails instead, only if you set it up:

- It uses Home Assistant's own **IMAP integration**. Your email address and
  app password are stored there, on your Home Assistant, not in Kroger
  Restock, and never leave your server except to sign in to your mail
  provider.
- Only email from Kroger's order address (`email@e.krogermail.com`) is read.
  Messages are read without marking them read (`BODY.PEEK`), and Kroger
  Restock opens the folder read-only.
- From those emails it keeps **only**: the order number, number of items,
  pickup or delivery window, subtotal, savings, tax, total and fee, which kind
  of email it was (confirmed, ready, final receipt), and the order's status
  history. To recognise an email it has already seen, it keeps the
  Message-ID and a one-way hash of the sender, subject and date.
- It does **not** keep or log email subjects (they contain first names),
  addresses or anything else from the emails.

## What goes to Kroger

Kroger Restock sends Kroger only what Kroger's API needs, signed in as you:

- the ZIP code you enter, to list nearby stores (setup and "Change store"),
- your store's location ID, with each product lookup, so prices, stock and
  aisles are for your store,
- barcodes or product IDs, and search words you type, to find products,
- the items and quantities it adds to your Kroger cart,
- a request for your Kroger profile ID, once, so the same account can't be
  added twice.

This happens under your Kroger account. **Kroger's terms of use and privacy
policy apply** to your Kroger account and to everything Kroger receives and
returns. Kroger Restock can add to your cart but can't read it, remove from
it, see your order history or place orders.

## Other services

- **Product pictures.** Kroger Restock doesn't download pictures itself. It
  passes along the picture addresses Kroger provides, and the scanner card
  shows them in your browser or Home Assistant app, which loads each picture
  directly from Kroger's image servers. Those servers see that device's
  internet address, as with any picture on the web. Other apps that use
  Kroger Restock's product lookup (such as Pantry Hub) may download pictures
  themselves; their own policies cover that.
- **Tandoor Recipes** (optional, your own Tandoor on your Home Assistant).
  Kroger Restock reads your shopping-list entries, the foods' "ignore for
  shopping" setting and their unit conversions, and writes back one thing:
  it checks an entry off when its item is received or you tap "Have it"
  (you can turn that off).
- **Grocy** (optional, your own Grocy on your Home Assistant). Kroger Restock
  only reads it: product names, units and conversions, stock amounts and
  dates, and barcodes. It never changes anything in Grocy. Pantry Hub, a
  separate app, is what updates Grocy; see its policy at
  <https://github.com/thermitehash/ha-apps/blob/main/PRIVACY.md>.
- Food names are sent to Kroger as product searches (like typing them in the
  card), and a pantry product's barcode is looked up at Kroger, under your
  Kroger account.
- **Barcode databases** (on by default; Configure → Settings → Name unknown
  barcodes and suggest other stores). When a scanned barcode isn't in the
  Kroger catalog, Kroger Restock sends **only that barcode number** to Open
  Food Facts, Open Beauty Facts and Open Products Facts (run by the Open Food
  Facts association) and to UPCitemdb, to learn the product's name. No
  account, key, name or other information goes with it; those services see
  your Home Assistant's internet address, as for any web request. Their own
  privacy policies apply. Turn it off and nothing is sent.
- **Other store links.** The links to Target, Walmart, Amazon, CVS and
  Walgreens are plain links. Nothing is sent to those stores unless you tap
  one, and then your browser opens their site like any link.
- **Phone notifications.** Kroger Restock's notifications go to the
  notification services you choose in its settings. For the Home Assistant
  phone app, they're delivered through Home Assistant's push notification
  service and Apple's or Google's push service, as for any Home Assistant
  notification.
- **The barcode scanner.** The scanner card reads barcodes on your device:
  either your Home Assistant app's built-in scanner or your browser's camera,
  with a barcode reader that ships with Kroger Restock and is never
  downloaded from anywhere else. Only the barcode number is sent to your
  Home Assistant; camera images never leave your device.
- **Installing and updating.** Kroger Restock is downloaded from GitHub
  (through HACS / the Marketplace). GitHub's privacy statement applies to
  those downloads.

## Deleting your data

- **Remove the integration**: Settings → Devices & services → Kroger Restock
  → ⋮ → Delete. This deletes the integration's storage (list, queue, cart
  record, orders, caches, Tandoor import data, remembered links and matches,
  and the purchase tally), its settings (including the Tandoor token and
  Grocy key), its sign-in tokens, and the scanner card's dashboard resource.
- **Forget purchase history**: the button (or the
  `kroger_restock.forget_purchase_history` action) clears the purchase and
  cart tallies at any time; they start again from the next order.
- **What stays behind** until you remove it yourself:
  - the Kroger client ID and secret (Settings → Application credentials),
  - saved PDFs in `/media/kroger_restock`,
  - the IMAP connection you made for order emails, with its address and app
    password (Settings → Devices & services → IMAP),
  - the integration's files (uninstall it in HACS / the Marketplace),
  - sensor history in Home Assistant's history database, until it's purged
    (10 days by default),
  - notifications already delivered to your phone,
  - anything in your Kroger cart (remove it in the Kroger app or website).
- **Revoke Kroger's access**: if your Kroger account settings list connected
  apps, remove this one there. You can also delete your app in the Kroger
  developer portal (<https://developer.kroger.com/>), which stops its client
  ID, secret and tokens from working.
- **Us**: we hold no data about you, so there is nothing for us to delete.
  If you open a GitHub issue, you can edit or delete what you wrote there.

## Children

Kroger Restock is not directed at children under 13, and we don't knowingly
collect anyone's personal information, including children's.

## Contact

Questions about this policy: open an issue at
<https://github.com/thermitehash/ha-kroger-restock/issues>. Please don't post
tokens, client secrets, app passwords, order numbers or other personal
information in an issue. If you attach diagnostics, they already hide your
tokens, store details and order numbers.

## Changes

We'll update this policy when Kroger Restock changes how data is handled.
The effective date at the top changes with each update, and every earlier
version is kept in this repository's history:
<https://github.com/thermitehash/ha-kroger-restock/commits/main/PRIVACY.md>.
