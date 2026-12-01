import { beforeEach, describe, expect, it, vi } from "vitest";
import "../src/index";
import type { KrogerRestockCard } from "../src/card";
import { PUT_AWAY_MS, findOrderSensor, findUnloadSwitch, orderFlow } from "../src/order-flow";

const RECENT = "sensor.kroger_restock_recently_scanned";
const ORDER = "sensor.kroger_restock_kroger_order";
const UNLOAD = "switch.pantry_hub_unload";
const NOW = Date.parse("2026-12-01T22:00:00Z");

function order(state: string, attrs: Record<string, unknown> = {}) {
  return {
    state,
    attributes: {
      recent_orders: [{ order_number: "1", status: state }],
      order_number: "1",
      window: "Tue 4:00–5:00 PM",
      modality: "pickup",
      item_count: 31,
      completed: null,
      ...attrs,
    },
  };
}

function hassWith(orderState: any, unload?: string) {
  const states: Record<string, any> = {
    [RECENT]: { state: "x", attributes: { items: [], config_entry_id: "e", todo_entity_id: "todo.k" } },
    [ORDER]: orderState,
  };
  if (unload) states[UNLOAD] = { state: unload, attributes: {} };
  return {
    states,
    callService: vi.fn(async () => undefined),
    connection: { sendMessagePromise: vi.fn(async () => ({ response: {} })) },
  };
}

async function mount(hass: any, config: Record<string, unknown> = {}): Promise<KrogerRestockCard> {
  const card = document.createElement("kroger-restock-card") as KrogerRestockCard;
  card.setConfig({ type: "custom:kroger-restock-card", entity: RECENT, ...config });
  card.hass = hass;
  document.body.appendChild(card);
  await card.updateComplete;
  return card;
}

const $ = (card: Element, sel: string) => card.shadowRoot!.querySelector(sel) as HTMLElement | null;
const $$ = (card: Element, sel: string) => [...card.shadowRoot!.querySelectorAll(sel)] as HTMLElement[];

beforeEach(() => {
  document.body.replaceChildren();
});

describe("orderFlow", () => {
  it("marks steps up to the current status (pickup)", () => {
    const flow = orderFlow(order("shopping"), false, NOW)!;
    expect(flow.steps.map((s) => s.label)).toEqual(["Placed", "Shopping", "Ready", "Picked up", "Put away"]);
    expect(flow.steps.map((s) => s.state)).toEqual(["done", "current", "todo", "todo", "todo"]);
    expect(flow.title).toBe("Being shopped");
    expect(flow.detail).toBe("Tue 4:00–5:00 PM · 31 items");
  });

  it("uses delivery labels", () => {
    const flow = orderFlow(order("out_for_delivery", { modality: "delivery" }), false, NOW)!;
    expect(flow.steps.map((s) => s.label)).toEqual(["Placed", "Shopping", "On the way", "Delivered", "Put away"]);
    expect(flow.steps[2].state).toBe("current");
  });

  it("puts away for 6 hours after pickup, then hides", () => {
    const at = new Date(NOW - 3600_000).toISOString();
    const flow = orderFlow(order("completed", { completed: at, untracked_items: 4 }), false, NOW)!;
    expect(flow.steps.at(-1)!.state).toBe("current");
    expect(flow.title).toBe("Picked up: put it away");
    expect(flow.detail).toBe("31 items · about 4 not on your list");
    const old = new Date(NOW - PUT_AWAY_MS - 1).toISOString();
    expect(orderFlow(order("completed", { completed: old }), false, NOW)).toBeNull();
    // Still shown while Unload is on.
    expect(orderFlow(order("completed", { completed: old }), true, NOW)!.title).toBe("Unloading");
  });

  it("hides with no order or a cancelled one", () => {
    expect(orderFlow(order("none"), false, NOW)).toBeNull();
    expect(orderFlow(order("cancelled"), false, NOW)).toBeNull();
    expect(orderFlow(undefined, false, NOW)).toBeNull();
  });

  it("finds the order sensor and the Unload switch", () => {
    const hass = hassWith(order("placed"), "off");
    expect(findOrderSensor(hass)).toBe(ORDER);
    expect(findUnloadSwitch(hass)).toBe(UNLOAD);
    expect(findUnloadSwitch(hassWith(order("placed")))).toBeUndefined();
  });
});

describe("card", () => {
  it("shows the flow at the top with an Unload switch that toggles", async () => {
    const hass = hassWith(order("ready"), "off");
    const card = await mount(hass);
    expect($(card, "section.order")).not.toBeNull();
    expect($$(card, ".flow li").map((li) => li.className.trim())).toEqual(["done", "done", "current", "todo", "todo"]);
    expect($(card, ".flow li.current")!.getAttribute("aria-current")).toBe("step");
    const sw = $(card, "button.unload")!;
    expect(sw.getAttribute("aria-checked")).toBe("false");
    sw.click();
    await card.updateComplete;
    expect(hass.callService).toHaveBeenCalledWith("switch", "turn_on", { entity_id: UNLOAD });
    card.hass = { ...hass, states: { ...hass.states, [UNLOAD]: { state: "on", attributes: {} } } };
    await card.updateComplete;
    expect($(card, "button.unload")!.getAttribute("aria-checked")).toBe("true");
    $(card, "button.unload")!.click();
    await card.updateComplete;
    expect(hass.callService).toHaveBeenLastCalledWith("switch", "turn_off", { entity_id: UNLOAD });
  });

  it("re-renders when only the order sensor changes", async () => {
    const hass = hassWith(order("placed"));
    const card = await mount(hass);
    expect($(card, ".order-title span")!.textContent).toBe("Order placed");
    card.hass = { ...hass, states: { ...hass.states, [ORDER]: order("shopping") } };
    await card.updateComplete;
    expect($(card, ".order-title span")!.textContent).toBe("Being shopped");
  });

  it("has no switch without Pantry Hub, and nothing when turned off", async () => {
    const card = await mount(hassWith(order("placed")));
    expect($(card, "section.order")).not.toBeNull();
    expect($(card, "button.unload")).toBeNull();
    const off = await mount(hassWith(order("placed"), "off"), { show_order: false });
    expect($(off, "section.order")).toBeNull();
  });
});
