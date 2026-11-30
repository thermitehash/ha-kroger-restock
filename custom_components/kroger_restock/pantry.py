"""Pantry check: compare what a recipe list needs with what Grocy has.

Pure functions (no I/O), so every rule is easy to test:

- unit names are matched loosely (case, plural, common abbreviations);
- conversions come from Grocy first (product-specific, then general, both
  in Grocy's resolved view), then Tandoor's own food conversions, then
  standard same-kind conversions (lb <-> oz, cup <-> tbsp, g <-> kg). Mass is
  never converted to volume or count without an explicit conversion;
- when amounts can't be compared, nothing is guessed: stock 0 orders one
  package, any stock waits for the user.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import date
import math
import re
from typing import Any

# --- unit names -------------------------------------------------------------

_ALIASES = {
    "g": "gram",
    "gr": "gram",
    "gram": "gram",
    "grams": "gram",
    "kg": "kilogram",
    "kilo": "kilogram",
    "kilogram": "kilogram",
    "kilograms": "kilogram",
    "mg": "milligram",
    "oz": "ounce",
    "ounce": "ounce",
    "ounces": "ounce",
    "lb": "pound",
    "lbs": "pound",
    "pound": "pound",
    "pounds": "pound",
    "ml": "milliliter",
    "millilitre": "milliliter",
    "milliliter": "milliliter",
    "milliliters": "milliliter",
    "l": "liter",
    "litre": "liter",
    "liter": "liter",
    "liters": "liter",
    "tsp": "teaspoon",
    "teaspoon": "teaspoon",
    "teaspoons": "teaspoon",
    "tbsp": "tablespoon",
    "tbs": "tablespoon",
    "tablespoon": "tablespoon",
    "tablespoons": "tablespoon",
    "cup": "cup",
    "cups": "cup",
    "c": "cup",
    "fl oz": "fluid ounce",
    "floz": "fluid ounce",
    "fluid ounce": "fluid ounce",
    "fluid ounces": "fluid ounce",
    "pt": "pint",
    "pint": "pint",
    "pints": "pint",
    "qt": "quart",
    "quart": "quart",
    "quarts": "quart",
    "gal": "gallon",
    "gallon": "gallon",
    "gallons": "gallon",
    "": "piece",
    "piece": "piece",
    "pieces": "piece",
    "pc": "piece",
    "pcs": "piece",
    "each": "piece",
    "ea": "piece",
    "ct": "piece",
    "count": "piece",
    "unit": "piece",
    "units": "piece",
    "whole": "piece",
}

# Standard same-kind factors to a base unit (grams / milliliters / pieces).
_MASS = {
    "milligram": 0.001,
    "gram": 1.0,
    "kilogram": 1000.0,
    "ounce": 28.349523125,
    "pound": 453.59237,
}
_VOLUME = {
    "milliliter": 1.0,
    "liter": 1000.0,
    "teaspoon": 4.92892159375,
    "tablespoon": 14.78676478125,
    "fluid ounce": 29.5735295625,
    "cup": 236.5882365,
    "pint": 473.176473,
    "quart": 946.352946,
    "gallon": 3785.411784,
}
_COUNT = {"piece": 1.0}
_KINDS = (_MASS, _VOLUME, _COUNT)


def canonical_unit(name: str | None) -> str:
    """'Cups' -> 'cup', 'lbs' -> 'pound', '' / None -> 'piece'; others lowercase singular."""
    text = re.sub(r"[.\s]+", " ", (name or "").strip().lower()).strip()
    if text in _ALIASES:
        return _ALIASES[text]
    if text.endswith("es") and text[:-2] in _ALIASES:
        return _ALIASES[text[:-2]]
    if text.endswith("s") and text[:-1] in _ALIASES:
        return _ALIASES[text[:-1]]
    if text.endswith("s") and len(text) > 3:
        return text[:-1]
    return text


def standard_factor(from_unit: str, to_unit: str) -> float | None:
    """Multiply an amount in from_unit by this to get to_unit (same kind only)."""
    a, b = canonical_unit(from_unit), canonical_unit(to_unit)
    if a == b:
        return 1.0
    for table in _KINDS:
        if a in table and b in table:
            return table[a] / table[b]
    return None


# --- conversions -------------------------------------------------------------


@dataclass(frozen=True, slots=True)
class Conversion:
    """amount_in_from * factor = amount_in_to."""

    from_unit: str
    to_unit: str
    factor: float


def _match(a: str, b: str) -> bool:
    return canonical_unit(a) == canonical_unit(b)


def convert(
    amount: float,
    unit: str,
    target: str,
    grocy: list[Conversion] = (),  # type: ignore[assignment]
    tandoor: list[Conversion] = (),  # type: ignore[assignment]
) -> tuple[float, str] | None:
    """Convert amount from unit to target. Returns (amount, how) or None.

    Order: same unit, Grocy (product-specific + general, already resolved),
    Tandoor food conversions (optionally followed by a Grocy or standard
    step), then standard same-kind conversions.
    """
    if _match(unit, target):
        return amount, "same unit"
    for conv in grocy:
        if _match(conv.from_unit, unit) and _match(conv.to_unit, target):
            return amount * conv.factor, "Grocy"
    for conv in tandoor:
        pairs = [(conv.from_unit, conv.to_unit, conv.factor)]
        if conv.factor:
            pairs.append((conv.to_unit, conv.from_unit, 1 / conv.factor))
        for src, dst, factor in pairs:
            if not _match(src, unit):
                continue
            middle = amount * factor
            if _match(dst, target):
                return middle, "Tandoor"
            for g in grocy:
                if _match(g.from_unit, dst) and _match(g.to_unit, target):
                    return middle * g.factor, "Tandoor + Grocy"
            if (std := standard_factor(dst, target)) is not None:
                return middle * std, "Tandoor + standard"
    if (std := standard_factor(unit, target)) is not None:
        return amount * std, "standard"
    return None


# --- Kroger package sizes ---------------------------------------------------

_NUMBER = r"(\d+\s+\d+/\d+|\d+/\d+|\d+(?:\.\d+)?)"
_SIZE = re.compile(
    _NUMBER + r"\s*(fl\.?\s*oz|oz|lbs?|g|kg|ml|l|gal|qt|pt|ct|count|each|pk)\b",
    re.I,
)


def _number(text: str) -> float:
    """'1/2' -> 0.5, '1 1/2' -> 1.5, '16' -> 16."""
    total = 0.0
    for part in text.split():
        if "/" in part:
            num, den = part.split("/", 1)
            total += float(num) / float(den) if float(den) else 0.0
        else:
            total += float(part)
    return total


# Sizes Kroger writes in words: "Half Gallon", "Gallon", "Each", "Dozen".
_WORD_SIZE = re.compile(
    r"(?:\b(half|quarter)\s+)?\b(gallon|quart|pint|dozen|each)\b", re.I
)
_MULTI = re.compile(r"(\d+)\s*(?:pk|ct|count)\s*/\s*(\d+(?:\.\d+)?)\s*([a-z. ]+)", re.I)


def parse_size(size: str | None) -> tuple[float, str] | None:
    """'16 oz' -> (16, 'ounce'); '12 pk / 12 fl oz' -> (144, 'fluid ounce')."""
    if not size:
        return None
    text = size.strip()
    if m := _MULTI.search(text):
        count, each, unit = float(m.group(1)), float(m.group(2)), m.group(3)
        if (parsed := parse_size(f"{each} {unit}")) is not None:
            return count * parsed[0], parsed[1]
    if m := _SIZE.search(text):
        unit = m.group(2).lower().replace(".", "").replace(" ", "")
        unit = {"floz": "fl oz", "pk": "piece"}.get(unit, unit)
        return _number(m.group(1)), canonical_unit(unit)
    if m := _WORD_SIZE.search(text):
        amount = {"half": 0.5, "quarter": 0.25}.get((m.group(1) or "").lower(), 1.0)
        unit = m.group(2).lower()
        if unit == "dozen":
            return 12 * amount, "piece"
        if unit == "each":
            return amount, "piece"
        return amount, canonical_unit(unit)
    return None


# --- the decision ------------------------------------------------------------

ORDER = "order"
IN_PANTRY = "in_pantry"
CHECK = "check"


@dataclass(slots=True)
class Need:
    """One food's total need, in its recipe units."""

    parts: list[tuple[float, str]]  # (amount, unit) per Tandoor entry


@dataclass(slots=True)
class PantryState:
    """What Grocy says about one product."""

    product_name: str
    stock_unit: str
    have: float  # in stock unit, expired (and opened, if Grocy says) excluded
    purchase_factor: float | None = None  # stock units per purchase unit
    purchase_unit: str | None = None
    conversions: list[Conversion] = field(default_factory=list)


@dataclass(slots=True)
class Decision:
    """Order N packages, it's in the pantry, or ask the user."""

    action: str
    packages: int = 0
    text: str = ""
    needed: float | None = None  # in stock unit, when comparable
    shortfall: float | None = None  # in stock unit
    stock_unit: str | None = None
    # Needed amount in recipe units, for package sizing from Kroger's size.
    recipe_need: list[tuple[float, str]] = field(default_factory=list)
    # packages came from Grocy's purchase factor (it wins over Kroger's size).
    from_factor: bool = False


def fmt_amount(amount: float, unit: str) -> str:
    """'3 lb', '1.5 cups', '2'."""
    value = f"{amount:.2f}".rstrip("0").rstrip(".")
    unit = (unit or "").strip()
    if not unit or (canonical_unit(unit) == "piece" and unit.lower() in ("piece", "")):
        return value
    short = {
        "pound": "lb",
        "ounce": "oz",
        "fluid ounce": "fl oz",
        "gram": "g",
        "kilogram": "kg",
    }
    unit = short.get(canonical_unit(unit), unit)
    if amount != 1 and unit in (
        "cup",
        "bag",
        "can",
        "jar",
        "box",
        "bottle",
        "pack",
        "piece",
    ):
        unit += "s"
    return f"{value} {unit}"


def need_text(parts: list[tuple[float, str]]) -> str:
    """'2 cups + 1 cup'."""
    return " + ".join(fmt_amount(a, u) for a, u in parts) or "some"


def total_in(
    parts: list[tuple[float, str]],
    target: str,
    state: PantryState,
    tandoor: list[Conversion],
) -> float | None:
    """Sum every part in the target unit; None if any part can't be converted."""
    total = 0.0
    for amount, unit in parts:
        converted = convert(amount, unit, target, state.conversions, tandoor)
        if converted is None:
            return None
        total += converted[0]
    return total


def decide(
    need: Need,
    state: PantryState | None,
    *,
    tandoor_conversions: list[Conversion] = (),  # type: ignore[assignment]
    food_name: str = "",
) -> Decision:
    """Decide for one food (Grocy reachable; state None = not linked)."""
    parts = need.parts
    if state is None:  # unlinked: can't compare
        return Decision(
            CHECK,
            text=f"Link to pantry item · need {need_text(parts)}",
            recipe_need=parts,
        )
    unit = state.stock_unit
    needed = total_in(parts, unit, state, tandoor_conversions)
    have_text = fmt_amount(state.have, unit)
    if needed is None:
        if state.have <= 0:
            return Decision(
                ORDER,
                packages=1,
                text=f"Not in pantry · need {need_text(parts)} → 1 package",
                stock_unit=unit,
                recipe_need=parts,
            )
        return Decision(
            CHECK,
            text=f"Check pantry: have {have_text} {state.product_name}, recipe needs {need_text(parts)}",
            stock_unit=unit,
            recipe_need=parts,
        )
    shortfall = needed - state.have
    if shortfall <= 1e-9:
        return Decision(
            IN_PANTRY,
            text=f"In pantry (have {have_text}, need {fmt_amount(needed, unit)})",
            needed=needed,
            shortfall=0.0,
            stock_unit=unit,
            recipe_need=parts,
        )
    factor = state.purchase_factor
    if factor and factor > 0:
        packages = max(1, math.ceil(shortfall / factor - 1e-9))
        pkg = state.purchase_unit or "package"
        return Decision(
            ORDER,
            packages=packages,
            from_factor=True,
            text=f"Short {fmt_amount(shortfall, unit)} → {packages} {pkg if packages == 1 else pkg + 's'}",
            needed=needed,
            shortfall=shortfall,
            stock_unit=unit,
            recipe_need=parts,
        )
    # Package size comes from the Kroger product once matched (or 1 package).
    return Decision(
        ORDER,
        packages=0,
        text=f"Short {fmt_amount(shortfall, unit)}",
        needed=needed,
        shortfall=shortfall,
        stock_unit=unit,
        recipe_need=parts,
    )


def packages_for_kroger_size(
    decision: Decision, kroger_size: str | None, tandoor: list[Conversion] = ()
) -> tuple[int, str]:  # type: ignore[assignment]
    """Package count from the Kroger product's size when Grocy gave none.

    Uses the shortfall (stock unit) if known, else the recipe need; falls
    back to 1 package when the size can't be read or converted.
    """
    size = parse_size(kroger_size)
    if size is None:
        return 1, "1 package (size unknown)"
    amount, unit = size
    if decision.shortfall is not None and decision.stock_unit:
        conv = convert(decision.shortfall, decision.stock_unit, unit, [], tandoor)
        if conv is not None and amount > 0:
            n = max(1, math.ceil(conv[0] / amount - 1e-9))
            return n, f"{n} × {kroger_size}"
    total = 0.0
    for part_amount, part_unit in decision.recipe_need:
        conv = convert(part_amount, part_unit, unit, [], tandoor)
        if conv is None:
            return 1, "1 package (size can't be compared)"
        total += conv[0]
    if total <= 0 or amount <= 0:
        return 1, "1 package"
    n = max(1, math.ceil(total / amount - 1e-9))
    return n, f"{n} × {kroger_size}"


def usable_stock(
    entries: list[dict[str, Any]], today: date, *, opened_counts: bool = True
) -> float:
    """Grocy stock entries -> amount, skipping expired (and opened, if asked)."""
    total = 0.0
    for entry in entries:
        best_before = str(entry.get("best_before_date") or "")
        if best_before and best_before < today.isoformat():
            continue  # past its date: not counted
        if not opened_counts and int(entry.get("open") or 0) == 1:
            continue
        try:
            total += float(entry.get("amount") or 0)
        except TypeError, ValueError:
            continue
    return total


_WORDS = re.compile(r"[a-z0-9]+")


def normalise_name(name: str) -> str:
    """'Flour, All-Purpose' -> 'all flour purpose' (sorted singular words)."""
    words = []
    for word in _WORDS.findall((name or "").lower()):
        w = word
        if len(w) > 4 and w.endswith("ies"):
            w = w[:-3] + "y"  # berries -> berry
        elif len(w) > 4 and w.endswith("oes"):
            w = w[:-2]  # tomatoes -> tomato
        elif len(w) > 3 and w.endswith("s") and not w.endswith("ss"):
            w = w[:-1]  # eggs -> egg
        words.append(w)
    return " ".join(sorted(words))


# --- food names -----------------------------------------------------------------

# Preparation words and phrases recipes add to a food name. Removed anywhere.
_PREP_PHRASES = (
    "cut into chunks",
    "cut in chunks",
    "cut into pieces",
    "cut in pieces",
    "cut into cubes",
    "cut in cubes",
    "at room temperature",
    "room temperature",
    "to taste",
    "for serving",
    "for garnish",
    "or more",
    "or less",
)
_PREP_WORDS = frozenset(
    {
        "chopped",
        "diced",
        "minced",
        "sliced",
        "softened",
        "melted",
        "beaten",
        "grated",
        "shredded",
        "peeled",
        "crushed",
        "cubed",
        "halved",
        "quartered",
        "rinsed",
        "drained",
        "divided",
        "optional",
        "fresh",
        "freshly",
        "finely",
        "roughly",
        "coarsely",
        "thinly",
        "packed",
        "sifted",
        "toasted",
        "trimmed",
    }
)
# Only removed when they lead the name ("large eggs"; not "large curd").
_LEADING_WORDS = frozenset({"large", "small", "medium", "extra", "big"})
_UNIT_WORDS = frozenset(
    {
        *_ALIASES.values(),
        "clove",
        "can",
        "package",
        "packet",
        "jar",
        "bottle",
        "bag",
        "box",
    }
)
_LEADING_AMOUNT = re.compile(r"^\s*(?:[\d½¼¾⅓⅔⅛.,/-]+\s*)+")


def clean_food_name(name: str) -> str:
    """Tandoor food name -> the words to search for.

    'Velveeta cheese, cut in chunks' -> 'Velveeta cheese';
    '2 large eggs, beaten' -> 'eggs'. Returns the original if nothing is left.
    """
    original = " ".join((name or "").split())
    text = original.split(",", 1)[0]
    text = re.sub(r"\([^)]*\)", " ", text)
    stripped = _LEADING_AMOUNT.sub("", text)
    if stripped != text:
        # "1 1/2 cups flour": an amount is usually followed by its unit.
        first, _, rest = stripped.partition(" ")
        if rest and canonical_unit(first) in _UNIT_WORDS:
            stripped = rest
    text = stripped
    lowered = f" {text.lower()} "
    for phrase in _PREP_PHRASES:
        lowered = lowered.replace(f" {phrase} ", " ")
    words = [w for w in text.split() if f" {w.lower()} " in f" {lowered} "]
    words = [w for w in words if w.lower().strip(".;:") not in _PREP_WORDS]
    while words and words[0].lower() in _LEADING_WORDS:
        words = words[1:]
    words = [w.strip(".;:") for w in words if w.strip(".;:")]
    return " ".join(words) or original


# Scores for matching a food name to a Grocy product (shared words / all words).
PLAUSIBLE_SCORE = 0.5
CONFIDENT_SCORE = 2 / 3


def pantry_candidates(
    term: str, products: list[dict[str, Any]]
) -> list[tuple[float, dict[str, Any]]]:
    """Grocy products that plausibly are this food, best first.

    Score = shared words / all words (singular, case-insensitive). At least
    PLAUSIBLE_SCORE to be listed.
    """
    wanted = set(normalise_name(term).split())
    if not wanted:
        return []
    found = []
    for product in products:
        have = set(normalise_name(str(product.get("name", ""))).split())
        if not have:
            continue
        score = len(wanted & have) / len(wanted | have)
        if score >= PLAUSIBLE_SCORE:
            found.append((score, product))
    found.sort(key=lambda t: (-t[0], str(t[1].get("name", "")).lower()))
    return found


# --- how much to order -----------------------------------------------------------


@dataclass(frozen=True, slots=True)
class OrderLine:
    """How many packages to order, and the line that explains it."""

    count: int
    text: str
    comparable: bool  # False: the size couldn't be compared, 1 is a guess


# Food-specific unit facts: a stick of butter or margarine is 4 oz (1/4 lb).
STICK_OUNCES = 4.0
_STICK_FOODS = frozenset({"butter", "margarine"})
_NOT_STICK_FOODS = frozenset(
    {"peanut", "almond", "cashew", "nut", "apple", "cocoa", "shea", "sunflower"}
)


def food_conversions(food: str) -> list[Conversion]:
    """Return unit facts for this food ("stick" for butter and margarine)."""
    words = set(normalise_name(food).split())
    if words & _STICK_FOODS and not words & _NOT_STICK_FOODS:
        return [Conversion("stick", "ounce", STICK_OUNCES)]
    return []


def _same_kind(
    from_unit: str,
    to_unit: str,
    food: list[Conversion] = (),  # type: ignore[assignment]
) -> float | None:
    """Return the factor between units: standard same-kind, or a food fact.

    Never volume <-> weight: only standard factors and the food's own unit
    facts (a butter stick is 4 oz) are used.
    """
    if (factor := standard_factor(from_unit, to_unit)) is not None:
        return factor
    for conv in food:
        if not conv.factor:
            continue
        for src, dst, f in (
            (conv.from_unit, conv.to_unit, conv.factor),
            (conv.to_unit, conv.from_unit, 1 / conv.factor),
        ):
            first = standard_factor(from_unit, src)
            last = standard_factor(dst, to_unit)
            if first is not None and last is not None:
                return first * f * last
    return None


def recipe_total(
    parts: list[tuple[float, str]],
    food: list[Conversion] = (),  # type: ignore[assignment]
) -> tuple[float, str] | None:
    """All parts in the first part's unit (same kind only), or None."""
    if not parts:
        return None
    unit = parts[0][1]
    total = 0.0
    for amount, part_unit in parts:
        factor = _same_kind(part_unit, unit, food)
        if factor is None:
            return None
        total += amount * factor
    return total, unit


def package_in(
    kroger_size: str | None,
    unit: str,
    food: list[Conversion] = (),  # type: ignore[assignment]
) -> float | None:
    """One Kroger package in the need's unit ('Half Gallon' in cups = 8), or None."""
    size = parse_size(kroger_size)
    if size is None or size[0] <= 0:
        return None
    factor = _same_kind(size[1], unit, food)
    return size[0] * factor if factor is not None else None


def need_summary(parts: list[tuple[float, str]], recipes: list[str]) -> str:
    """'Need 6 cups (Broccoli Cheese Soup)'."""
    total = recipe_total(parts)
    need = fmt_amount(*total) if total else need_text(parts)
    where = f" ({', '.join(recipes)})" if recipes else ""
    return f"Need {need}{where}"


def order_line(
    decision: Decision,
    kroger_size: str | None,
    recipes: list[str] = (),  # type: ignore[assignment]
    food: list[Conversion] = (),  # type: ignore[assignment]
) -> OrderLine:
    """How many Kroger packages to order for one food.

    With a linked pantry product: "Have 2 cups · need 6 cups · short 4 cups
    → order 1" (Grocy's purchase factor wins when it gave the count).
    Otherwise: "Need 6 cups (Soup) · Kroger: Half gallon = 8 cups → order 1".
    Only same-kind units are compared (volume, weight or count); when the
    size can't be read or the kinds differ: "Can't compare … — suggest 1".
    """
    size = parse_size(kroger_size)
    shown_size = (kroger_size or "").strip() or "the package size"
    if decision.shortfall is not None and decision.stock_unit and decision.needed:
        unit = decision.stock_unit
        have = max(0.0, decision.needed - decision.shortfall)
        short = fmt_amount(decision.shortfall, unit)
        prefix = (
            f"Have {fmt_amount(have, unit)} · need "
            f"{fmt_amount(decision.needed, unit)} · short {short}"
        )
        if decision.from_factor and decision.packages:
            return OrderLine(
                decision.packages, f"{prefix} → order {decision.packages}", True
            )
        if size is not None and size[0] > 0:
            factor = _same_kind(size[1], unit, food)
            if factor is not None:
                package = size[0] * factor
                n = max(1, math.ceil(decision.shortfall / package - 1e-9))
                return OrderLine(n, f"{prefix} → order {n}", True)
        return OrderLine(
            1, f"Can't compare {short} with {shown_size} — suggest 1", False
        )
    parts = list(decision.recipe_need)
    summary = need_summary(parts, list(recipes))
    total = recipe_total(parts, food)
    if total is not None and size is not None and size[0] > 0 and total[0] > 0:
        factor = _same_kind(size[1], total[1], food)
        if factor is not None:
            package = size[0] * factor
            n = max(1, math.ceil(total[0] / package - 1e-9))
            return OrderLine(
                n,
                f"{summary} · Kroger: {shown_size} = "
                f"{fmt_amount(package, total[1])} → order {n}",
                True,
            )
    need = fmt_amount(*total) if total else need_text(parts)
    return OrderLine(1, f"Can't compare {need} with {shown_size} — suggest 1", False)
