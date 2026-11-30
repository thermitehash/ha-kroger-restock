import { beforeEach, describe, expect, it, vi } from "vitest";
import "../src/index";
import type { KrogerRestockCard, RecentItem } from "../src/card";
import type { RestockFixDialog } from "../src/fix-dialog";
import { decisionLine, type RestockPantryDialog } from "../src/pantry-dialog";

const SENSOR = "sensor.kroger_restock_recently_scanned";

function row(overrides: Partial<RecentItem>): RecentItem {
  return {
    item_id: "t1",
    name: "Flour",
    quantity: 1,
    status: "in_pantry",
    status_text: "In pantry (have 3 lb, need 1 lb)",
    tandoor: {
      note: "2 cups · Banana bread",
      pantry: "In pantry (have 3 lb, need 1 lb)",
      pantry_state: "in_pantry",
      checked: "Pantry checked 14:05",
      food: "Flour",
    },
    ...overrides,
  };
}

function makeHass(items: RecentItem[], responses: Record<string, unknown> = {}, extra: Record<string, unknown> = {}) {
  const sent: any[] = [];
  return {
    sent,
    hass: {
      states: {
        [SENSOR]: {
          state: "x",
          attributes: {
            items,
            needs_fix: items.filter((i) => ["needs_review", "unmatched", "link_pantry", "check_pantry"].includes(i.status)),
            config_entry_id: "entry1",
            todo_entity_id: "todo.kroger_restock",
            ...extra,
          },
        },
      },
      auth: {},
      connection: {
        sendMessagePromise: vi.fn(async (msg: any) => {
          sent.push(msg);
          return { response: responses[msg.service] ?? {} };
        }),
      },
    } as any,
  };
}

async function mount(hass: any): Promise<KrogerRestockCard> {
  const card = document.createElement("kroger-restock-card") as KrogerRestockCard;
  card.setConfig({ type: "custom:kroger-restock-card", entity: SENSOR });
  card.hass = hass;
  document.body.appendChild(card);
  await card.updateComplete;
  return card;
}

const $ = (el: Element, sel: string) => el.shadowRoot!.querySelector(sel) as HTMLElement | null;
const $$ = (el: Element, sel: string) => [...el.shadowRoot!.querySelectorAll(sel)] as HTMLElement[];
const button = (el: Element, text: string) => $$(el, "button").find((b) => b.textContent!.trim() === text);

function clearBody(): void {
  while (document.body.firstChild) document.body.firstChild.remove();
}

beforeEach(clearBody);

describe("Tandoor rows", () => {
  it("show the chip, recipe note, pantry decision and when it was checked", async () => {
    const card = await mount(makeHass([row({})]).hass);
    const r = $(card, "li.row")!;
    expect(r.querySelector(".chip")?.textContent).toBe("Tandoor");
    expect(r.querySelector(".note")?.textContent).toBe("2 cups · Banana bread");
    expect(r.querySelector(".checked")?.textContent).toBe("Pantry checked 14:05");
    expect(r.querySelector(".sub")?.textContent).toContain("In pantry (have 3 lb, need 1 lb)");
  });

  it("in-pantry rows offer Have it and Order anyway", async () => {
    const { hass, sent } = makeHass([row({})], { pantry_decision: { result: "have_it" } });
    const card = await mount(hass);
    button(card, "Have it")!.click();
    await vi.waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]).toMatchObject({ service: "pantry_decision", service_data: { item_id: "t1", decision: "have_it" } });
    await vi.waitFor(() => expect($(card, ".line")?.textContent).toBe("Have it: Flour"));
    button(card, "Order anyway")!.click();
    await vi.waitFor(() => expect(sent).toHaveLength(2));
    expect(sent[1].service_data.decision).toBe("order");
  });

  it("rows without Tandoor data show no chip", async () => {
    const card = await mount(makeHass([row({ tandoor: null, status: "in_cart" })]).hass);
    expect($(card, ".chip")).toBeNull();
  });

  it("product choice reads Choose; link and check rows open the pantry pop-up", async () => {
    const card = await mount(
      makeHass([
        row({ item_id: "a", status: "needs_review", candidates: [] }),
        row({ item_id: "b", status: "link_pantry" }),
        row({ item_id: "c", status: "check_pantry" }),
      ]).hass,
    );
    expect(button(card, "Choose")).toBeDefined();
    button(card, "Link")!.click();
    const link = document.querySelector("kroger-restock-pantry") as RestockPantryDialog;
    expect(link.mode).toBe("link");
    link.close();
    button(card, "Check")!.click();
    expect((document.querySelector("kroger-restock-pantry") as RestockPantryDialog).mode).toBe("check");
  });

  it("shows Tandoor and Grocy status lines", async () => {
    const connections = {
      tandoor: { configured: true, last_import: "2026-11-29T20:05:00Z", last_counts: { imported: 3, in_pantry: 1, ordered: 1, waiting: 1 } },
      grocy: { configured: true, error: "cannot_connect" },
    };
    const card = await mount(makeHass([row({})], {}, { connections }).hass);
    const lines = $$(card, ".conn").map((l) => l.textContent!.replace(/\s+/g, " ").trim());
    expect(lines[0]).toMatch(/^Tandoor: imported .* · 3 new, 1 in pantry, 1 ordered, 1 waiting$/);
    expect(lines[1]).toBe("Pantry: Grocy didn't answer (cannot_connect)");
  });

  it("the Fix walk-through opens the pantry pop-up for pantry decisions", async () => {
    const { hass } = makeHass([row({ item_id: "b", status: "link_pantry" }), row({ item_id: "c", status: "check_pantry" })]);
    const card = await mount(hass);
    ($(card, "button.fixall") as HTMLButtonElement).click();
    const dialog = document.querySelector("kroger-restock-pantry") as RestockPantryDialog;
    expect(dialog.mode).toBe("link");
    expect(dialog.progress).toEqual({ index: 1, total: 2 });
  });
});

describe("pantry pop-up", () => {
  async function open(mode: "link" | "check", responses: Record<string, any> = {}) {
    const calls: any[] = [];
    const done: any[] = [];
    const dialog = document.createElement("kroger-restock-pantry") as RestockPantryDialog;
    dialog.item = row({ status: mode === "link" ? "link_pantry" : "check_pantry" });
    dialog.mode = mode;
    dialog.callService = vi.fn(async (service: string, data: Record<string, unknown>) => {
      calls.push({ service, data });
      return responses[service] ?? {};
    });
    dialog.onDone = (r) => done.push(r);
    document.body.appendChild(dialog);
    await dialog.updateComplete;
    return { dialog, calls, done };
  }

  it("check: Order, Have it and Skip item", async () => {
    for (const [label, decision] of [
      ["Order", "order"],
      ["Have it", "have_it"],
      ["Skip item", "skip"],
    ]) {
      const { dialog, calls, done } = await open("check", { pantry_decision: { result: "ordered" } });
      expect(dialog.shadowRoot!.querySelector(".pantry")?.textContent).toContain("Pantry checked 14:05");
      button(dialog, label)!.click();
      await vi.waitFor(() => expect(done).toHaveLength(1));
      expect(calls[0]).toEqual({ service: "pantry_decision", data: { item_id: "t1", decision } });
      expect(document.querySelector("kroger-restock-pantry")).toBeNull();
    }
  });

  it("link: searches the pantry by food name and links the pick", async () => {
    const { dialog, calls, done } = await open("link", {
      search_pantry: { products: [{ id: 10, name: "AP Flour", stock_unit: "Pound" }] },
      link_pantry: { result: "in_pantry" },
    });
    await vi.waitFor(() => expect(dialog.shadowRoot!.querySelectorAll("button.match")).toHaveLength(1));
    expect(calls[0]).toEqual({ service: "search_pantry", data: { query: "Flour" } });
    (dialog.shadowRoot!.querySelector("button.match") as HTMLElement).click();
    await vi.waitFor(() => expect(done).toHaveLength(1));
    expect(calls[1]).toEqual({ service: "link_pantry", data: { item_id: "t1", grocy_product_id: 10 } });
  });

  it("decisionLine describes results", () => {
    expect(decisionLine({ result: "skipped" }, "Flour").text).toBe("Skipped: Flour");
    expect(decisionLine({ result: "waiting" }, "Flour").tone).toBe("warning");
  });
});

describe("Choose product with a recommendation", () => {
  it("preselects the recommended one, shows why, and one tap confirms", async () => {
    const candidates = [
      { product_id: "102", name: "Gold Medal Flour", reason: "Bought 4× · last Oct 12", recommended: true, in_stock: true, price: 3.49, aisle: "Aisle 9", image_url: null },
      { product_id: "101", name: "Kroger Flour", reason: "", recommended: false, in_stock: true, price: 2.99, aisle: "Aisle 9", image_url: null },
      { product_id: "104", name: "Bob's Flour", reason: "Bought 6×", recommended: false, in_stock: false, price: 5.99, aisle: "Aisle 9", image_url: null },
    ];
    const { hass, sent } = makeHass([row({ status: "needs_review", candidates })], {
      resolve_item: { result: "in_cart", name: "Gold Medal Flour", pushed: true },
    });
    const card = await mount(hass);
    button(card, "Choose")!.click();
    const dialog = document.querySelector("kroger-restock-fix") as RestockFixDialog;
    await dialog.updateComplete;
    const rows = [...dialog.shadowRoot!.querySelectorAll("button.match")] as HTMLElement[];
    expect(rows[0].querySelector(".badge")?.textContent).toBe("Recommended");
    expect(rows[0].querySelector(".reason")?.textContent).toBe("Bought 4× · last Oct 12");
    expect(rows[2].classList.contains("unavailable")).toBe(true);
    const use = dialog.shadowRoot!.querySelector("button.use") as HTMLElement;
    expect(use.textContent!.trim()).toBe("Use Gold Medal Flour");
    use.click();
    await vi.waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0].service_data).toMatchObject({ item_id: "t1", product_id: "102" });
  });

  it("no history: nothing preselected", async () => {
    const candidates = [
      { product_id: "101", name: "Kroger Flour", reason: "", recommended: false, price: 2.99, aisle: null, image_url: null },
      { product_id: "102", name: "Gold Medal Flour", reason: "", recommended: false, price: 3.49, aisle: null, image_url: null },
    ];
    const card = await mount(makeHass([row({ status: "needs_review", candidates })]).hass);
    button(card, "Choose")!.click();
    const dialog = document.querySelector("kroger-restock-fix") as RestockFixDialog;
    await dialog.updateComplete;
    expect(dialog.shadowRoot!.querySelector("button.use")).toBeNull();
    expect(dialog.shadowRoot!.querySelector(".badge")).toBeNull();
  });
});

describe("Already in cart", () => {
  const incart = {
    text: "Already in cart (added Mon by scan)",
    quantity: 2,
    food: "Flour",
    note: "12 cups · Bread",
  };
  const dupRow = () => row({ item_id: "d", status: "in_cart", status_text: "In cart", tandoor: null, already_in_cart: incart });

  it("the row says so and offers Add more and Skip", async () => {
    const { hass, sent } = makeHass([dupRow()], {
      already_in_cart_decision: { result: "added", added: 2, name: "Flour" },
    });
    const card = await mount(hass);
    expect($(card, ".incart-text")?.textContent).toBe("Already in cart (added Mon by scan)");
    expect($(card, ".incart .note")?.textContent).toBe("12 cups · Bread");
    button(card, "Add more")!.click();
    await vi.waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]).toMatchObject({ service: "already_in_cart_decision", service_data: { item_id: "d", decision: "add_more" } });
    await vi.waitFor(() => expect($(card, ".line")?.textContent).toBe("Added 2 more: Flour"));
    button(card, "Skip")!.click();
    await vi.waitFor(() => expect(sent).toHaveLength(2));
    expect(sent[1].service_data.decision).toBe("skip");
  });

  it("is part of the Fix walk-through, with Add more / Skip in the pop-up", async () => {
    const { hass, sent } = makeHass([dupRow()], { already_in_cart_decision: { result: "skipped" } }, { needs_fix: [dupRow()] });
    const card = await mount(hass);
    ($(card, "button.fixall") as HTMLButtonElement).click();
    const dialog = document.querySelector("kroger-restock-pantry") as RestockPantryDialog;
    expect(dialog.mode).toBe("cart");
    await dialog.updateComplete;
    expect(dialog.shadowRoot!.querySelector("h2")?.textContent).toContain("Already in cart");
    expect(dialog.shadowRoot!.querySelector(".pantry")?.textContent).toContain("added Mon by scan");
    expect(button(dialog, "Add 2 more")).toBeDefined();
    button(dialog, "Skip")!.click();
    await vi.waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]).toMatchObject({ service: "already_in_cart_decision", service_data: { item_id: "d", decision: "skip" } });
  });

  it("Add more that isn't in the cart yet says so", () => {
    expect(decisionLine({ result: "added", added: 2, pushed: false } as any, "Eggs")).toEqual({
      text: "Added 2 more, not in the cart yet: Eggs",
      tone: "info",
    });
  });

  it("a product pick that's already in the cart says so", async () => {
    const { resultLine } = await import("../src/text");
    expect(resultLine({ result: "already_in_cart", name: "Flour", message: "Already in cart (added Mon by scan)" }).text).toBe(
      "↺ Already in cart (added Mon by scan): Flour (Add more or Skip)",
    );
  });
});

describe("v0.18.2 pantry outcomes", () => {
  it("a not-in-pantry row says so and offers Link", async () => {
    const r = row({
      item_id: "n",
      status: "in_cart",
      status_text: "In cart",
      tandoor: { note: "Butter, softened · 2 sticks", pantry: "Not in pantry (no pantry item)", pantry_state: "not_in_pantry", search: "Butter", food: "Butter, softened" },
    });
    const card = await mount(makeHass([r]).hass);
    expect($(card, ".pantry-text")?.textContent).toBe("Not in pantry (no pantry item)");
    button(card, "Link")!.click();
    const dialog = document.querySelector("kroger-restock-pantry") as RestockPantryDialog;
    expect(dialog.mode).toBe("link");
    expect(dialog.query).toBe("Butter"); // cleaned words, editable
  });

  it("a row waiting on the pantry shows its recommended Kroger product", async () => {
    const r = row({
      status: "link_pantry",
      tandoor: { pantry: "Link to pantry item · need 2 cups", kroger: { product_id: "102", name: "Gold Medal Flour", reason: "Bought 4×" } },
    });
    const card = await mount(makeHass([r]).hass);
    expect($(card, ".recommended")?.textContent!.replace(/\s+/g, " ").trim()).toBe("Recommended: Gold Medal Flour · Bought 4×");
    expect($(card, ".pantry-text")).toBeNull(); // the status line already says it
  });

  it("Order all not in pantry asks first, then orders", async () => {
    const { hass, sent } = makeHass(
      [row({ status: "link_pantry" })],
      { order_not_in_pantry: { count: 3, ordered: 2, waiting: 1 } },
      { not_in_pantry_count: 3 },
    );
    const card = await mount(hass);
    const bulk = () => $(card, "button.bulk")!;
    expect(bulk().textContent).toContain("Order all not in pantry (3)");
    bulk().click();
    await card.updateComplete;
    expect(bulk().textContent).toContain("Order 3 items?");
    expect(sent).toHaveLength(0);
    bulk().click();
    await vi.waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0].service).toBe("order_not_in_pantry");
    await vi.waitFor(() =>
      expect($(card, ".line")?.textContent).toBe("Ordered 2 of 3 · 1 still need a product choice (Fix)"),
    );
  });

  it("the Fix walk-through's link pop-up offers Order all with a confirm", async () => {
    const items = [row({ item_id: "a", status: "link_pantry" }), row({ item_id: "b", status: "link_pantry" })];
    const { hass, sent } = makeHass(items, { order_not_in_pantry: { count: 2, ordered: 2, waiting: 0 } }, { not_in_pantry_count: 2 });
    const card = await mount(hass);
    ($(card, "button.fixall") as HTMLButtonElement).click();
    const dialog = document.querySelector("kroger-restock-pantry") as RestockPantryDialog;
    await vi.waitFor(() => expect(dialog.searched).toBe(true)); // first pantry search done
    await dialog.updateComplete;
    const bulk = () => dialog.shadowRoot!.querySelector("button.bulk") as HTMLElement;
    expect(bulk().textContent).toContain("Order all 2 not-in-pantry items");
    bulk().click();
    await dialog.updateComplete;
    expect(bulk().textContent).toContain("Tap again");
    bulk().click();
    await vi.waitFor(() => expect(sent.some((m) => m.service === "order_not_in_pantry")).toBe(true));
  });
});

describe("v0.18.2 how much to order", () => {
  const line = "Need 6 cups (Broccoli Cheese Soup) · Kroger: Half Gallon = 8 cups → order 1";

  it("rows headed to Kroger show the order line; guesses are marked", async () => {
    const card = await mount(
      makeHass([
        row({ item_id: "a", status: "needs_review", tandoor: { order: line, order_comparable: true } }),
        row({ item_id: "b", status: "confirm_quantity", tandoor: { order: "Can't compare 2 sticks with 16 oz — suggest 1", order_comparable: false } }),
      ]).hass,
    );
    const lines = $$(card, ".order-line");
    expect(lines[0].textContent).toBe(line);
    expect(lines[0].classList.contains("guess")).toBe(false);
    expect(lines[1].classList.contains("guess")).toBe(true);
  });

  it("a confirm-quantity row orders with Order N", async () => {
    const { hass, sent } = makeHass(
      [row({ item_id: "b", status: "confirm_quantity", quantity: 2, tandoor: { order: "Can't compare — suggest 1", order_comparable: false } })],
      { confirm_quantity: { result: "in_cart", name: "Salted Butter", pushed: true } },
    );
    const card = await mount(hass);
    button(card, "Order 2")!.click();
    await vi.waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]).toMatchObject({ service: "confirm_quantity", service_data: { item_id: "b", quantity: 2 } });
  });

  it("the Fix walk-through asks How many? with a stepper", async () => {
    const r = row({ item_id: "b", status: "confirm_quantity", tandoor: { order: "Can't compare 2 sticks with 16 oz — suggest 1", order_comparable: false } });
    const { hass, sent } = makeHass([r], { confirm_quantity: { result: "in_cart" } }, { needs_fix: [r] });
    const card = await mount(hass);
    ($(card, "button.fixall") as HTMLButtonElement).click();
    const dialog = document.querySelector("kroger-restock-pantry") as RestockPantryDialog;
    expect(dialog.mode).toBe("quantity");
    await dialog.updateComplete;
    expect(dialog.shadowRoot!.querySelector(".pantry")?.textContent).toContain("suggest 1");
    (dialog.shadowRoot!.querySelector('button[aria-label="One more"]') as HTMLElement).click();
    await dialog.updateComplete;
    button(dialog, "Order 2")!.click();
    await vi.waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0].service_data).toEqual({ item_id: "b", quantity: 2, config_entry_id: "entry1" });
  });

  it("the Choose sheet's stepper sends the quantity with the pick", async () => {
    const candidates = [{ product_id: "102", name: "Gold Medal Flour", in_stock: true, price: 3.49, aisle: "Aisle 9", image_url: null }];
    const { hass, sent } = makeHass([row({ status: "needs_review", candidates, tandoor: { order: "Need 6 lb (Bread)" } })], {
      resolve_item: { result: "in_cart", name: "Gold Medal Flour", pushed: true },
    });
    const card = await mount(hass);
    button(card, "Choose")!.click();
    const dialog = document.querySelector("kroger-restock-fix") as RestockFixDialog;
    await dialog.updateComplete;
    expect(dialog.shadowRoot!.querySelector(".qty-line")?.textContent).toBe("Need 6 lb (Bread)");
    (dialog.shadowRoot!.querySelector('button[aria-label="One more"]') as HTMLElement).click();
    (dialog.shadowRoot!.querySelector('button[aria-label="One more"]') as HTMLElement).click();
    await dialog.updateComplete;
    expect(dialog.shadowRoot!.querySelector(".qty-value")?.textContent).toBe("3");
    await dialog.pick(candidates[0] as any);
    const resolve = sent.find((m) => m.service === "resolve_item");
    expect(resolve.service_data).toMatchObject({ product_id: "102", quantity: 3 });
  });
});
