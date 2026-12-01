// Order progress at the top of the card: Placed → Shopping → Ready → Picked up
// → Put away, with Pantry Hub's Unload switch next to it (v0.18.4).

/** A picked-up / delivered order keeps the flow (and the Unload switch) this long. */
export const PUT_AWAY_MS = 6 * 3600 * 1000;

export interface FlowStep {
  label: string;
  state: "done" | "current" | "todo";
}

export interface OrderFlow {
  steps: FlowStep[];
  /** One line under the steps: window, item count. */
  detail: string;
  /** Short status for screen readers and the heading. */
  title: string;
}

const ACTIVE = ["placed", "shopping", "ready", "out_for_delivery"];

/** The order sensor of this integration (has `recent_orders`). */
export function findOrderSensor(hass: any): string | undefined {
  if (!hass?.states) return undefined;
  return Object.keys(hass.states).find((id) => {
    const attrs = hass.states[id]?.attributes;
    return id.startsWith("sensor.") && Array.isArray(attrs?.recent_orders);
  });
}

/** Pantry Hub's Unload switch, when Pantry Hub 0.4.8+ is installed. */
export function findUnloadSwitch(hass: any): string | undefined {
  if (!hass?.states) return undefined;
  if (hass.states["switch.pantry_hub_unload"]) return "switch.pantry_hub_unload";
  return Object.keys(hass.states).find((id) => id.startsWith("switch.") && id.endsWith("_pantry_hub_unload"));
}

/**
 * The flow for the order sensor's state, or null when there's nothing to show
 * (no order, cancelled, or picked up more than 6 hours ago and not unloading).
 */
export function orderFlow(order: any, unloading: boolean, now: number = Date.now()): OrderFlow | null {
  const status: string = order?.state ?? "none";
  const attrs = order?.attributes ?? {};
  const delivery = attrs.modality === "delivery";
  const completedAt = attrs.completed ? Date.parse(attrs.completed) : NaN;
  const recent = status === "completed" && (Number.isNaN(completedAt) || now - completedAt < PUT_AWAY_MS);
  if (!ACTIVE.includes(status) && !recent && !(unloading && status === "completed")) return null;
  const labels = delivery
    ? ["Placed", "Shopping", "On the way", "Delivered", "Put away"]
    : ["Placed", "Shopping", "Ready", "Picked up", "Put away"];
  const index: Record<string, number> = {
    placed: 0,
    shopping: 1,
    ready: delivery ? 1 : 2,
    out_for_delivery: 2,
    completed: 4,
  };
  const current = index[status] ?? 0;
  const steps = labels.map((label, i): FlowStep => ({
    label,
    state: i < current ? "done" : i === current ? "current" : "todo",
  }));
  const titles: Record<string, string> = {
    placed: "Order placed",
    shopping: "Being shopped",
    ready: "Ready for pickup",
    out_for_delivery: "Out for delivery",
    completed: unloading ? "Unloading" : delivery ? "Delivered: put it away" : "Picked up: put it away",
  };
  const bits: string[] = [];
  if (attrs.window && status !== "completed") bits.push(String(attrs.window));
  if (attrs.item_count) bits.push(`${attrs.item_count} item${attrs.item_count === 1 ? "" : "s"}`);
  if (status === "completed" && attrs.untracked_items) {
    bits.push(`about ${attrs.untracked_items} not on your list`);
  }
  return { steps, detail: bits.join(" · "), title: titles[status] ?? "Order" };
}
