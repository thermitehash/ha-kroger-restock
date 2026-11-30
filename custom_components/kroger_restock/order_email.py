"""Parse Kroger-family order emails into order status updates.

Kroger's public API has no order endpoints, so order status comes from the
emails Kroger sends (order placed, being shopped, ready for pickup / out for
delivery, completed, cancelled, changes). This module is pure Python and has
no Home Assistant dependencies, so the rules are easy to test and adjust
when Kroger changes its wording.

Parsing is deliberately conservative: an email we can't classify returns no
status, and the caller leaves the order unchanged.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date, time
from enum import StrEnum
import html
from html.parser import HTMLParser
import re
from typing import Any

# Sender domains of Kroger-family banners. Kroger's transactional order
# emails come from email@e.krogermail.com. More senders (domains or full
# addresses) can be added in the options.
KROGER_FAMILY_DOMAINS: frozenset[str] = frozenset(
    {
        "kroger.com",
        "krogermail.com",
        "bakersplus.com",
        "citymarket.com",
        "dillons.com",
        "food4less.com",
        "foodsco.net",
        "fredmeyer.com",
        "frysfood.com",
        "gerbes.com",
        "harristeeter.com",
        "jaycfoods.com",
        "kingsoopers.com",
        "marianos.com",
        "metromarket.net",
        "pay-less.com",
        "picknsave.com",
        "qfc.com",
        "ralphs.com",
        "smithsfoodanddrug.com",
    }
)


# Kroger's mail domain also sends non-order mail (e.g. the developer portal's
# krogerapisupport@ verification email). For these domains only the listed
# local parts count as order mail.
ORDER_SENDER_LOCAL_PARTS: dict[str, frozenset[str]] = {
    "krogermail.com": frozenset({"email"}),
}
IGNORED_LOCAL_PARTS: frozenset[str] = frozenset({"krogerapisupport"})


class OrderStatus(StrEnum):
    """Order status shown by the order sensor."""

    NONE = "none"
    PLACED = "placed"
    SHOPPING = "shopping"
    READY = "ready"
    OUT_FOR_DELIVERY = "out_for_delivery"
    COMPLETED = "completed"
    CANCELLED = "cancelled"


ACTIVE_ORDER_STATUSES = frozenset(
    {
        OrderStatus.PLACED,
        OrderStatus.SHOPPING,
        OrderStatus.READY,
        OrderStatus.OUT_FOR_DELIVERY,
    }
)

# A "changes to your order" email updates shorted items and substitutions
# without moving the order to a new status.
UPDATE_ONLY = "updated"

_APOS = "['’]"

# Checked in order against the subject first, then the opening of the body.
# Earlier rules win, so terminal states come first.
_STATUS_RULES: tuple[tuple[str, re.Pattern[str]], ...] = (
    (
        OrderStatus.CANCELLED,
        re.compile(r"\bcancel(?:l)?(?:ed|ation)\b", re.I),
    ),
    (
        OrderStatus.COMPLETED,
        re.compile(
            r"\b(?:has been |was )?delivered\b|\bpicked up\b|"
            r"\bthanks? for (?:shopping|picking up)\b|\border (?:is )?complete\b|"
            r"\byour (?:e-?)?receipt\b|\bfinal receipt\b",
            re.I,
        ),
    ),
    (
        OrderStatus.READY,
        re.compile(
            r"\bready for pick[ -]?up\b|\border is ready\b|\bready to pick up\b", re.I
        ),
    ),
    (
        OrderStatus.OUT_FOR_DELIVERY,
        re.compile(r"\bon (?:its|the) way\b|\bout for delivery\b|\bdriver\b", re.I),
    ),
    (
        OrderStatus.SHOPPING,
        re.compile(
            rf"\b(?:we{_APOS}re|we are|we{_APOS}ve started|started) shopping\b|"
            r"\bbeing (?:picked|prepared|shopped)\b|\bshopping your order\b",
            re.I,
        ),
    ),
    (
        UPDATE_ONLY,
        re.compile(
            r"\bsubstitut|\bout of stock\b|\bchanges? (?:to|in) your order\b|"
            r"\border (?:was |has been )?(?:updated|modified|changed)\b",
            re.I,
        ),
    ),
    (
        OrderStatus.PLACED,
        re.compile(
            rf"\border (?:is )?confirm|\bthanks? for (?:your|placing your) order\b|"
            rf"\bwe{_APOS}ve (?:got|received) your order\b|\border (?:has been )?placed\b|"
            r"\border (?:is )?scheduled\b",
            re.I,
        ),
    ),
)

_ORDER_NUMBER = re.compile(
    r"\border\s*(?:#|no\.?|number|num\.?)\s*:?\s*#?\s*([0-9][0-9A-Z-]{5,})", re.I
)
# Instacart delivery confirmations: "We received your order 1234... and ..."
_ORDER_NUMBER_INLINE = re.compile(r"\border\s+#?\s*(\d{12,})\b", re.I)
_TIME = r"\d{1,2}(?::\d{2})?\s*[ap]\.?\s?m\.?"
# "between 4:00pm and 5:00pm", "3:00 PM - 4:00 PM", "3 pm to 4 pm"
_WINDOW = re.compile(rf"({_TIME})\s*(?:-|–|—|to|and)\s*({_TIME})", re.I)
_MONTH = r"(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?"
_WEEKDAY = r"(?:mon|tue|tues|wed|thu|thur|thurs|fri|sat|sun)[a-z]*\.?"
_DATE = re.compile(
    rf"\b(?:{_WEEKDAY}[\s,-]*)?{_MONTH}\s+\d{{1,2}}(?:,\s*\d{{4}})?\b|\btoday\b|\btomorrow\b",
    re.I,
)
_ITEM_COUNT = re.compile(r"\bnumber of items\s*:?\s*(\d+)", re.I)
# "Pickup Fee | $4.95 $0.00 |": a struck-through original then the actual
# charge, so the last amount on the line wins.
_FEE_LINE = re.compile(r"\b(?:pick[ -]?up|delivery|service) fee\b(.*)$", re.I)
_AMOUNT = re.compile(r"\$\s?([\d,]+\.\d{2})")
_ZERO_WIDTH = re.compile("[\u200b\u200c\u200d\u2060\ufeff\u00ad\u034f]")
_HTML_TAG = re.compile(r"<(?:html|body|div|table|tr|td|p|br|span|b|strong)\b", re.I)
_DELIVERY_BODY = re.compile(
    r"\bdelivery (?:date|address|window|time)\b|\bwill be delivered\b|"
    r"\binstacart\b|\bout for delivery\b",
    re.I,
)
_PICKUP_BODY = re.compile(
    r"\bpick[ -]?up (?:date|location|window|time|today)\b|"
    r"\bready for pick[ -]?up\b|\byour pick[ -]?up order\b|\bpick up today\b",
    re.I,
)
_MONTHS = {
    m: i
    for i, m in enumerate(
        (
            "jan",
            "feb",
            "mar",
            "apr",
            "may",
            "jun",
            "jul",
            "aug",
            "sep",
            "oct",
            "nov",
            "dec",
        ),
        start=1,
    )
}
_TOTAL = re.compile(r"(?<![a-z])total\*?\s*:?\s*\$\s?([\d,]+\.\d{2})", re.I)
_SUBTOTAL = re.compile(r"\bsub-?total\*?\s*:?\s*\$\s?([\d,]+\.\d{2})", re.I)
_SAVINGS = re.compile(r"\bsavings\s*:?\s*-?\s*\$\s?([\d,]+\.\d{2})", re.I)
_TAX = re.compile(r"\b(?:sales\s+)?tax\s*:?\s*\$\s?([\d,]+\.\d{2})", re.I)


def _money(pattern: re.Pattern[str], body: str) -> float | None:
    match = pattern.search(body)
    return float(match.group(1).replace(",", "")) if match else None


_SHORTED_HEADER = re.compile(
    rf"^(?:out[ -]of[ -]stock(?: items?)?|unavailable(?: items?)?|"
    rf"items? (?:not available|unavailable)|not available|"
    rf"items? (?:we )?couldn{_APOS}?t (?:find|get|fill)|"
    rf"items? not (?:found|picked|filled)|missing items?|"
    rf"we (?:were )?(?:couldn{_APOS}?t|could not|weren{_APOS}?t able to) (?:find|get)\b.*)"
    rf"\s*:?\s*(?:\(\d+\))?$",
    re.I,
)
_SUBSTITUTION_HEADER = re.compile(
    r"^(?:substitut(?:ed|ion|ions)|items? substituted|replacements?)"
    r"(?: items?)?\s*:?\s*(?:\(\d+\))?$",
    re.I,
)
_SECTION_END = re.compile(
    r"^(?:sub-?total|total|order (?:summary|details|total)|estimated total|"
    r"items? (?:in your order|ordered|picked)|questions|need help|"
    r"payment|savings|view (?:your )?order|manage (?:your )?order|"
    r"pick[ -]?up (?:details|location|time)|delivery (?:details|address|time))\b",
    re.I,
)
_QTY_PREFIX = re.compile(r"^(?:qty:?\s*)?\d+\s*(?:x|×|ea\.?)?\s+", re.I)
_QTY_SUFFIX = re.compile(r"\s*(?:qty:?\s*\d+|x\s*\d+|×\s*\d+)\s*$", re.I)
_PRICE = re.compile(r"\s*-?\$\s?\d+(?:[.,]\d{2})?")
_JUNK_LINE = re.compile(r"^[\W\d_]*$")
_MAX_SECTION_LINES = 40

# One substitution on one line: "Whole Milk 1 gal → 2% Milk 1 gal",
# "A -> B", "A replaced with B", "A substituted with B", "A swapped for B".
_SUB_ARROW = re.compile(
    r"\s*(?:→|⟶|➔|->|=>|\breplaced (?:with|by)\b|"
    r"\bsubstituted (?:with|by)\b|\bswapped (?:for|with)\b)\s*",
    re.I,
)
# Or labelled, on two lines (either order): "Ordered: A" / "Substitute: B".
_SUB_ORIGINAL_LABEL = re.compile(
    r"^(?:you ordered|ordered|original(?: item)?|requested|instead of)\s*:\s*(.+)$",
    re.I,
)
_SUB_REPLACEMENT_LABEL = re.compile(
    r"^(?:replacement|replaced (?:with|by)|substitut(?:e|ion|ed(?: with)?)|"
    rf"you(?:{_APOS}ll| will)? (?:receive|get)|received)\s*:\s*(.+)$",
    re.I,
)
_UPC = re.compile(r"[\s(\[,;-]*\bUPC\s*(?:#|:)?\s*(\d{8,14})\b[)\]]?", re.I)
_QTY_LEAD = re.compile(r"^(?:qty:?\s*)?(\d+)\s*(?:x|×|ea\.?)?\s+", re.I)
_QTY_TAIL = re.compile(r"\s*(?:qty:?\s*|x\s*|×\s*)(\d+)\s*$", re.I)
_PRICE_VALUE = re.compile(r"-?\$\s?(\d+(?:[.,]\d{2})?)")


@dataclass(slots=True)
class OrderEmail:
    """What one email told us about an order."""

    status: str | None
    order_number: str | None = None
    window: str | None = None
    # Structured window (local store time, no time zone in the email).
    window_date: date | None = None
    # "today" / "tomorrow" when the email says so instead of a date.
    window_relative: str | None = None
    window_start: time | None = None
    window_end: time | None = None
    modality: str | None = None
    # None means "this email had no such section" (unknown), [] means the
    # section was there but empty.
    shorted: list[str] | None = None
    substitutions: list[str] | None = None
    # The same substitutions, split into original and replacement where the
    # line's layout allows it (see parse_substitution). None as above.
    substitution_details: list[dict[str, Any]] | None = None
    item_count: int | None = None
    total: float | None = None
    fee: float | None = None
    subtotal: float | None = None
    savings: float | None = None
    tax: float | None = None


class _TextExtractor(HTMLParser):
    """Turn an HTML email into lines of text."""

    _BLOCK = frozenset(
        {
            "br",
            "p",
            "div",
            "tr",
            "li",
            "h1",
            "h2",
            "h3",
            "h4",
            "h5",
            "h6",
            "table",
            "td",
            "th",
        }
    )
    _SKIP = frozenset({"style", "script", "head", "title"})

    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.parts: list[str] = []
        self._skip = 0

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        if tag in self._SKIP:
            self._skip += 1
        elif tag in self._BLOCK:
            self.parts.append("\n")

    def handle_endtag(self, tag: str) -> None:
        if tag in self._SKIP and self._skip:
            self._skip -= 1
        elif tag in self._BLOCK:
            self.parts.append("\n")

    def handle_data(self, data: str) -> None:
        if not self._skip:
            self.parts.append(data)


def email_to_lines(text: str) -> list[str]:
    """Return the email body as clean lines.

    Handles HTML bodies, plain-text parts that contain literal HTML tags and
    entities (Kroger's "ready for pickup" email does), zero-width spacer
    characters (``&zwnj;`` runs), and markdown-style table pipes.
    """
    if _HTML_TAG.search(text):
        extractor = _TextExtractor()
        extractor.feed(text)
        extractor.close()
        text = "".join(extractor.parts)
    else:
        text = html.unescape(text)
    text = _ZERO_WIDTH.sub("", text).replace("\xa0", " ")
    lines = [" ".join(line.replace("|", " ").split()) for line in text.splitlines()]
    # Collapse runs of blank lines to one.
    out: list[str] = []
    for line in lines:
        if line or (out and out[-1]):
            out.append(line)
    return out


def _split_address(sender: str) -> tuple[str, str]:
    address = sender.strip().lower()
    if "<" in address:
        address = address.rpartition("<")[2]
    address = address.strip().rstrip(">")
    local, _, domain = address.rpartition("@")
    return local, domain


def _domain_match(domain: str, base: str) -> bool:
    return domain == base or domain.endswith(f".{base}")


def is_kroger_sender(sender: str, extra: tuple[str, ...] = ()) -> bool:
    """Return True if ``sender`` is at a Kroger-family domain (any local part)."""
    _local, domain = _split_address(sender)
    if not domain:
        return False
    domains = KROGER_FAMILY_DOMAINS | {
        d.strip().lower().lstrip("@") for d in extra if d and "@" not in d.strip("@")
    }
    return any(_domain_match(domain, d) for d in domains)


def is_order_sender(sender: str, extra: tuple[str, ...] = ()) -> bool:
    """Return True if ``sender`` sends Kroger order emails.

    ``extra`` may hold domains (``ralphsmail.com``) or full addresses
    (``orders@e.ralphsmail.com``); those are always accepted.
    """
    local, domain = _split_address(sender)
    if not domain or not local:
        return False
    address = f"{local}@{domain}"
    for item in extra:
        value = item.strip().lower()
        if "@" in value.strip("@"):
            if address == value:
                return True
        elif value and _domain_match(domain, value.lstrip("@")):
            return local not in IGNORED_LOCAL_PARTS
    if local in IGNORED_LOCAL_PARTS or not is_kroger_sender(sender):
        return False
    for base, allowed in ORDER_SENDER_LOCAL_PARTS.items():
        if _domain_match(domain, base):
            return local in allowed
    return True


def _parse_time(text: str) -> time | None:
    match = re.match(r"(\d{1,2})(?::(\d{2}))?\s*([ap])", text.replace(".", ""), re.I)
    if not match:
        return None
    hour, minute = int(match.group(1)) % 12, int(match.group(2) or 0)
    if match.group(3).lower() == "p":
        hour += 12
    return time(hour, minute) if minute < 60 else None


def _parse_date(text: str) -> tuple[date | None, str | None]:
    """Return (date, relative) from a matched date label."""
    lowered = text.lower()
    if "today" in lowered:
        return None, "today"
    if "tomorrow" in lowered:
        return None, "tomorrow"
    match = re.search(r"([a-z]{3})[a-z]*\.?\s+(\d{1,2})(?:,\s*(\d{4}))?", lowered)
    if not match or match.group(1) not in _MONTHS:
        return None, None
    year = int(match.group(3)) if match.group(3) else 1900  # 1900 = unknown year
    try:
        return date(year, _MONTHS[match.group(1)], int(match.group(2))), None
    except ValueError:
        return None, None


def _norm_time(text: str) -> str:
    return re.sub(r"[\s.]", "", text).lower()


@dataclass(slots=True)
class _Window:
    label: str
    start: time | None
    end: time | None
    day: date | None = None
    relative: str | None = None


def _find_window(lines: list[str]) -> _Window | None:
    """Find the pickup/delivery window, e.g. 'Mar 4, 2027 4:00pm–5:00pm'.

    Kroger writes the window as "between 4:00pm and 5:00pm", sometimes with
    the date on the same line and sometimes under a heading such as
    "PICK UP TODAY BETWEEN:". A window with a date is preferred.
    """
    first: _Window | None = None
    for index, line in enumerate(lines):
        match = _WINDOW.search(line)
        if not match:
            continue
        start, end = _parse_time(match.group(1)), _parse_time(match.group(2))
        times = f"{_norm_time(match.group(1))}–{_norm_time(match.group(2))}"
        for probe in (line, *reversed(lines[max(0, index - 2) : index])):
            if found := _DATE.search(probe):
                label = " ".join(found.group(0).replace(" - ", " ").split())
                if label.isupper():  # "PICK UP TODAY BETWEEN:"
                    label = label.title()
                day, relative = _parse_date(label)
                return _Window(
                    f"{label[0].upper()}{label[1:]} {times}", start, end, day, relative
                )
        first = first or _Window(times, start, end)
    return first


def _classify(subject: str, lines: list[str]) -> str | None:
    for status, pattern in _STATUS_RULES:
        if pattern.search(subject):
            return str(status)
    opening = " ".join(lines[:12])[:600]
    for status, pattern in _STATUS_RULES:
        if pattern.search(opening):
            return str(status)
    return None


def _clean_item(line: str) -> str | None:
    text = _PRICE.sub("", line)
    text = _QTY_PREFIX.sub("", text)
    text = _QTY_SUFFIX.sub("", text).strip(" -•*·:\t")
    if len(text) < 3 or _JUNK_LINE.match(text):
        return None
    return text


def _section(
    lines: list[str], header: re.Pattern[str], *, clean: bool
) -> list[str] | None:
    """Collect the lines under every heading matching ``header``.

    Returns None when no such heading exists, so callers can tell "no data"
    from "nothing listed".
    """
    if not any(header.match(line) for line in lines):
        return None
    found: list[str] = []
    index = 0
    while index < len(lines):
        if not header.match(lines[index]):
            index += 1
            continue
        index += 1
        blanks = 0
        taken = 0
        while index < len(lines) and taken < _MAX_SECTION_LINES:
            line = lines[index]
            if not line:
                blanks += 1
                if blanks >= 2 and taken:
                    break
                index += 1
                continue
            if (
                _SECTION_END.match(line)
                or _SHORTED_HEADER.match(line)
                or _SUBSTITUTION_HEADER.match(line)
            ):
                break
            blanks = 0
            value = _clean_item(line) if clean else line
            if value and value not in found:
                found.append(value)
                taken += 1
            index += 1
    return found


def _sub_side(text: str) -> dict[str, Any]:
    """Name, quantity, UPC and price of one side of a substitution."""
    upc = None
    if match := _UPC.search(text):
        upc = match.group(1)
        text = text[: match.start()] + text[match.end() :]
    price = None
    if match := _PRICE_VALUE.search(text):
        price = float(match.group(1).replace(",", "."))
        text = _PRICE.sub("", text)
    quantity = None
    text = text.strip(" -•*·:\t")
    if match := _QTY_LEAD.match(text):
        quantity = int(match.group(1))
        text = text[match.end() :]
    elif match := _QTY_TAIL.search(text):
        quantity = int(match.group(1))
        text = text[: match.start()]
    return {
        "name": text.strip(" -•*·:\t") or None,
        "quantity": quantity,
        "upc": upc,
        "price": price,
    }


def parse_substitution(line: str) -> dict[str, Any] | None:
    """Split one substitution line into original and replacement.

    Returns None when the line has no recognised separator: the raw text is
    still in ``substitutions``. No real Kroger email with substitutions has
    been seen yet, so the layouts are the common ones, not Kroger's.
    """
    parts = _SUB_ARROW.split(line, maxsplit=1)
    if len(parts) != 2:
        return None
    original, replacement = _sub_side(parts[0]), _sub_side(parts[1])
    if not original["name"] or not replacement["name"]:
        return None
    return {"text": line, "original": original, "replacement": replacement}


def _substitution_details(lines: list[str] | None) -> list[dict[str, Any]] | None:
    """Structured substitutions from a section's raw lines."""
    if lines is None:
        return None
    details: list[dict[str, Any]] = []
    pending: dict[str, tuple[str, str]] = {}
    for line in lines:
        if (detail := parse_substitution(line)) is not None:
            details.append(detail)
            pending.clear()
            continue
        if match := _SUB_ORIGINAL_LABEL.match(line):
            pending["original"] = (line, match.group(1))
        elif match := _SUB_REPLACEMENT_LABEL.match(line):
            pending["replacement"] = (line, match.group(1))
        else:
            continue
        if len(pending) == 2:
            original, replacement = (
                _sub_side(pending["original"][1]),
                _sub_side(pending["replacement"][1]),
            )
            if original["name"] and replacement["name"]:
                details.append(
                    {
                        "text": f"{pending['original'][0]} / "
                        f"{pending['replacement'][0]}",
                        "original": original,
                        "replacement": replacement,
                    }
                )
            pending.clear()
    return details


def parse_order_email(subject: str, text: str) -> OrderEmail:
    """Extract order status and details from one email."""
    lines = email_to_lines(text or "")
    body = "\n".join(lines)
    status = _classify(subject or "", lines)

    order_number = None
    match = _ORDER_NUMBER.search(f"{subject}\n{body}") or _ORDER_NUMBER_INLINE.search(
        body
    )
    if match:
        order_number = match.group(1).strip("-").upper()

    window = _find_window(lines)
    item_count = int(m.group(1)) if (m := _ITEM_COUNT.search(body)) else None
    total = float(m.group(1).replace(",", "")) if (m := _TOTAL.search(body)) else None
    fee = None
    for line in lines:
        if (m := _FEE_LINE.search(line)) and (amounts := _AMOUNT.findall(m.group(1))):
            fee = float(amounts[-1].replace(",", ""))
            break

    # Pickup vs delivery comes from the body: Kroger uses the same subject
    # ("Order Confirmed, <name>") for both. Only "Instacart" in a subject
    # (the delivery receipt) is trusted.
    modality = None
    if (
        status == OrderStatus.OUT_FOR_DELIVERY
        or _DELIVERY_BODY.search(body)
        or re.search(r"\binstacart\b", subject or "", re.I)
    ):
        modality = "delivery"
    elif status == OrderStatus.READY or _PICKUP_BODY.search(body):
        modality = "pickup"

    substitutions = _section(lines, _SUBSTITUTION_HEADER, clean=False)
    return OrderEmail(
        status=status,
        order_number=order_number,
        window=window.label if window else None,
        window_date=window.day if window else None,
        window_relative=window.relative if window else None,
        window_start=window.start if window else None,
        window_end=window.end if window else None,
        fee=fee,
        modality=modality,
        shorted=_section(lines, _SHORTED_HEADER, clean=True),
        substitutions=substitutions,
        substitution_details=_substitution_details(substitutions),
        item_count=item_count,
        total=total,
        subtotal=_money(_SUBTOTAL, body),
        savings=_money(_SAVINGS, body),
        tax=_money(_TAX, body),
    )
