// Pantry pop-up for items imported from Tandoor:
// - "link": pick the Grocy product for this food (remembered), or order / skip;
// - "check": the amounts can't be compared, so Order / Skip / Have it;
// - "cart": Kroger Restock already put it in the cart since the last order,
//   so Add more / Skip.
// Appended to document.body; uses the page's Home Assistant theme variables.

import { LitElement, css, html, nothing } from "lit";
import type { CallService } from "./fix-dialog";
import type { ScanResponse } from "./text";

export interface PantryItem {
  item_id: string;
  name: string;
  status: string;
  tandoor?: {
    note?: string | null;
    pantry?: string | null;
    checked?: string | null;
    food?: string | null;
    search?: string | null;
    order?: string | null;
  } | null;
  quantity?: number;
  already_in_cart?: AlreadyInCart | null;
}

/** A Tandoor need waiting because the product is already in the cart. */
export interface AlreadyInCart {
  text: string;
  quantity: number;
  food?: string | null;
  note?: string | null;
}

export interface PantryProduct {
  id: number;
  name: string;
  stock_unit?: string;
}

export type PantryMode = "link" | "check" | "cart" | "quantity";

export function decisionLine(response: ScanResponse & Record<string, any>, name: string): { text: string; tone: "success" | "info" | "warning" | "error" } {
  if (response.result === undefined && response.count !== undefined) return bulkLine(response);
  switch (response.result) {
    case "skipped":
      return { text: `Skipped: ${name}`, tone: "info" };
    case "added":
      if (response.error) return { text: `Added ${response.added ?? 1} more, cart push pending: ${name}`, tone: "warning" };
      if (response.pushed === false)
        return { text: `Added ${response.added ?? 1} more, not in the cart yet: ${name}`, tone: "info" };
      return { text: `Added ${response.added ?? 1} more: ${name}`, tone: "success" };
    case "linked":
      return { text: `Linked to pantry: ${name}`, tone: "success" };
    case "have_it":
      return { text: `Have it: ${name}`, tone: "success" };
    case "in_cart":
      return { text: `Ordering: ${name}${response.quantity && response.quantity > 1 ? ` ×${response.quantity}` : ""}`, tone: "success" };
    case "ordered":
      return { text: `Ordering: ${name}`, tone: "success" };
    case "in_pantry":
      return { text: `In pantry: ${name}`, tone: "success" };
    case "waiting":
      return { text: `Still needs a decision: ${name}`, tone: "warning" };
    default:
      return { text: response.error || `Done: ${name}`, tone: response.error ? "error" : "info" };
  }
}

/** Result of "Order all not-in-pantry items". */
export function bulkLine(r: Record<string, any>): { text: string; tone: "success" | "info" | "warning" | "error" } {
  const count = Number(r.count ?? 0);
  if (!count) return { text: "Nothing waiting for a pantry link", tone: "info" };
  const waiting = Number(r.waiting ?? 0);
  const ordered = Number(r.ordered ?? 0);
  const text = `Ordered ${ordered} of ${count}` + (waiting ? ` · ${waiting} still need a product choice (Fix)` : "");
  return { text, tone: waiting ? "warning" : "success" };
}

export class RestockPantryDialog extends LitElement {
  static properties = {
    item: { attribute: false },
    mode: { attribute: false },
    found: { state: true },
    query: { state: true },
    busy: { state: true },
    error: { state: true },
    searched: { state: true },
    confirmBulk: { state: true },
    qty: { state: true },
  };

  item!: PantryItem;
  mode: PantryMode = "check";
  /** How many items wait for a pantry link (offers "Order all" when > 1). */
  bulkCount = 0;
  confirmBulk = false;
  qty = 1;
  callService!: CallService;
  progress?: { index: number; total: number };
  onDone?: (response: ScanResponse & Record<string, any>) => void;
  onSkip?: () => void;
  onClose?: () => void;

  found: PantryProduct[] = [];
  query = "";
  busy = false;
  error = "";
  searched = false;

  private keyHandler = (e: KeyboardEvent) => {
    if (e.key === "Escape") this.close();
  };

  connectedCallback(): void {
    super.connectedCallback();
    this.query = this.item.tandoor?.search || this.item.tandoor?.food || this.item.name;
    this.qty = Math.max(1, this.item.quantity ?? 1);
    document.addEventListener("keydown", this.keyHandler);
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    document.removeEventListener("keydown", this.keyHandler);
  }

  protected firstUpdated(): void {
    if (this.mode === "link" && this.query.trim()) void this.search();
  }

  close(): void {
    this.remove();
    this.onClose?.();
  }

  skipForNow(): void {
    this.remove();
    this.onSkip?.();
  }

  private finish(response: ScanResponse & Record<string, any>): void {
    this.remove();
    this.onDone?.(response);
  }

  async search(): Promise<void> {
    const query = this.query.trim();
    if (!query || this.busy) return;
    this.busy = true;
    this.error = "";
    try {
      const result = await this.callService("search_pantry", { query });
      this.found = (result.products ?? []).slice(0, 10);
      this.searched = true;
    } catch (err) {
      this.error = (err as any)?.message || String(err);
    } finally {
      this.busy = false;
    }
  }

  /** Bulk "Order all not-in-pantry items": first tap asks, second orders. */
  async orderAll(): Promise<void> {
    if (!this.confirmBulk) {
      this.confirmBulk = true;
      return;
    }
    this.confirmBulk = false;
    await this.run("order_not_in_pantry", {});
  }

  async link(product: PantryProduct): Promise<void> {
    await this.run("link_pantry", { item_id: this.item.item_id, grocy_product_id: product.id });
  }

  async decide(decision: "order" | "skip" | "have_it"): Promise<void> {
    if (this.mode === "cart") {
      await this.cart(decision === "skip" ? "skip" : "add_more");
      return;
    }
    await this.run("pantry_decision", { item_id: this.item.item_id, decision });
  }

  /** Add more / Skip for an item that's already in the cart. */
  async cart(decision: "add_more" | "skip"): Promise<void> {
    await this.run("already_in_cart_decision", { item_id: this.item.item_id, decision });
  }

  private async run(service: string, data: Record<string, unknown>): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    this.error = "";
    try {
      this.finish(await this.callService(service, data));
    } catch (err) {
      this.error = (err as any)?.message || String(err);
    } finally {
      this.busy = false;
    }
  }

  render() {
    const cart = this.mode === "cart" ? this.item.already_in_cart : undefined;
    const t = cart
      ? { food: cart.food, note: cart.note, pantry: cart.text, checked: null }
      : this.mode === "quantity"
        ? { ...(this.item.tandoor ?? {}), pantry: this.item.tandoor?.order, checked: null }
        : (this.item.tandoor ?? {});
    const title =
      this.mode === "link"
        ? "Link to pantry item"
        : this.mode === "cart"
          ? "Already in cart"
          : this.mode === "quantity"
            ? "How many?"
            : "Check pantry";
    const progress =
      this.progress && this.progress.total > 1
        ? html`<span class="progress">${this.progress.index} of ${this.progress.total}</span>`
        : nothing;
    return html`
      <div class="backdrop" @click=${this.close}></div>
      <div class="sheet" role="dialog" aria-modal="true" aria-labelledby="title">
        <header>
          <div>
            <h2 id="title">${title}${progress}</h2>
            <div class="for">for “${t.food || this.item.name}”${t.note ? html` · ${t.note}` : nothing}</div>
          </div>
          <button class="close" @click=${this.close} aria-label="Close">✕</button>
        </header>
        ${t.pantry
          ? html`<div class="pantry">
              ${t.pantry}${t.checked ? html`<div class="checked">${t.checked}</div>` : nothing}
            </div>`
          : nothing}
        ${this.error ? html`<div class="error" role="alert">${this.error}</div>` : nothing}
        ${this.mode === "link"
          ? this.renderLink()
          : this.mode === "cart"
            ? this.renderCart()
            : this.mode === "quantity"
              ? this.renderQuantity()
              : this.renderCheck()}
        <footer>
          <button class="skip-item" @click=${() => this.decide("skip")} ?disabled=${this.busy}>
            ${this.mode === "cart" ? "Skip" : "Skip item"}
          </button>
          <span class="right">
            ${this.progress && this.progress.index < this.progress.total
              ? html`<button class="later" @click=${this.skipForNow} ?disabled=${this.busy}>Next</button>`
              : nothing}
            <button class="cancel" @click=${this.close}>${this.progress ? "Done" : "Cancel"}</button>
          </span>
        </footer>
      </div>
    `;
  }

  private renderCheck() {
    return html`<div class="choices">
      <button class="primary" @click=${() => this.decide("order")} ?disabled=${this.busy}>Order</button>
      <button class="secondary" @click=${() => this.decide("have_it")} ?disabled=${this.busy}>Have it</button>
    </div>`;
  }

  private renderQuantity() {
    return html`<div class="choices qty">
      <button class="step" @click=${() => (this.qty = Math.max(1, this.qty - 1))} ?disabled=${this.qty <= 1 || this.busy} aria-label="One less">−</button>
      <span class="qty-value">${this.qty}</span>
      <button class="step" @click=${() => (this.qty = Math.min(99, this.qty + 1))} ?disabled=${this.qty >= 99 || this.busy} aria-label="One more">+</button>
      <button class="primary" @click=${this.confirm} ?disabled=${this.busy}>Order ${this.qty}</button>
    </div>`;
  }

  /** Order with the quantity shown (confirm_quantity). */
  async confirm(): Promise<void> {
    await this.run("confirm_quantity", { item_id: this.item.item_id, quantity: this.qty });
  }

  private renderCart() {
    const n = this.item.already_in_cart?.quantity ?? 1;
    return html`<div class="choices">
      <button class="primary" @click=${() => this.cart("add_more")} ?disabled=${this.busy}>
        Add ${n} more
      </button>
    </div>`;
  }

  private renderLink() {
    return html`
      <form
        class="search"
        @submit=${(e: Event) => {
          e.preventDefault();
          void this.search();
        }}
      >
        <input
          type="search"
          enterkeyhint="search"
          autocomplete="off"
          .value=${this.query}
          @input=${(e: Event) => (this.query = (e.target as HTMLInputElement).value)}
          placeholder="Search your pantry (Grocy)"
          aria-label="Search pantry"
        />
        <button type="submit" ?disabled=${!this.query.trim() || this.busy}>Search</button>
      </form>
      <div class="list" aria-busy=${this.busy ? "true" : "false"}>
        ${this.found.length
          ? this.found.map(
              (p) => html`<button class="match" @click=${() => this.link(p)} ?disabled=${this.busy}>
                <span class="text"
                  ><span class="name">${p.name}</span>${p.stock_unit
                    ? html`<span class="details">Counted in ${p.stock_unit}</span>`
                    : nothing}</span
                >
                <span class="pick">Link</span>
              </button>`,
            )
          : html`<div class="empty">
              ${this.searched ? "No pantry products found. Try other words." : "Searching your pantry…"}
            </div>`}
      </div>
      <div class="choices">
        <button class="secondary" @click=${() => this.decide("order")} ?disabled=${this.busy}>Order anyway</button>
      </div>
      ${this.bulkCount > 1 && this.item.status === "link_pantry"
        ? html`<div class="choices">
            <button class="bulk ${this.confirmBulk ? "primary" : "secondary"}" @click=${this.orderAll} ?disabled=${this.busy}>
              ${this.confirmBulk
                ? `Order all ${this.bulkCount} items? Tap again`
                : `Order all ${this.bulkCount} not-in-pantry items`}
            </button>
          </div>`
        : nothing}
    `;
  }

  static styles = css`
    :host {
      position: fixed;
      inset: 0;
      z-index: 9000;
      display: flex;
      align-items: center;
      justify-content: center;
      font-family: var(--ha-font-family-body, Roboto, sans-serif);
      color: var(--primary-text-color, #212121);
    }
    .backdrop {
      position: absolute;
      inset: 0;
      background: rgba(0, 0, 0, 0.45);
    }
    .sheet {
      position: relative;
      width: min(520px, 100% - 32px);
      max-height: min(720px, 100% - 48px);
      display: flex;
      flex-direction: column;
      background: var(--card-background-color, #fff);
      border-radius: var(--ha-dialog-border-radius, 24px);
      box-shadow: 0 12px 40px rgba(0, 0, 0, 0.3);
      overflow: hidden;
    }
    @media (max-width: 600px) {
      :host {
        align-items: flex-end;
      }
      .sheet {
        width: 100%;
        max-height: 88%;
        border-radius: 20px 20px 0 0;
        padding-bottom: env(safe-area-inset-bottom);
      }
    }
    header {
      display: flex;
      justify-content: space-between;
      gap: 8px;
      padding: 18px 16px 8px 20px;
    }
    h2 {
      margin: 0;
      font-size: 20px;
      font-weight: 500;
    }
    .progress {
      margin-left: 10px;
      font-size: 14px;
      font-weight: 400;
      color: var(--secondary-text-color, #727272);
    }
    .for,
    .checked,
    .details {
      color: var(--secondary-text-color, #727272);
      font-size: 13.5px;
      overflow-wrap: anywhere;
    }
    button {
      font: inherit;
      color: inherit;
      cursor: pointer;
    }
    .close {
      border: none;
      background: transparent;
      font-size: 18px;
      width: 40px;
      height: 40px;
      border-radius: 20px;
      color: var(--secondary-text-color, #727272);
    }
    .pantry {
      margin: 4px 16px 8px;
      padding: 10px 12px;
      border-radius: 10px;
      background: var(--secondary-background-color, #f5f5f5);
      font-size: 15px;
      line-height: 1.35;
    }
    .error {
      margin: 0 16px 8px;
      padding: 8px 12px;
      border-radius: 8px;
      border-left: 4px solid var(--error-color, #db4437);
      background: var(--secondary-background-color, #f5f5f5);
    }
    .choices.qty {
      align-items: center;
    }
    .choices.qty .step {
      flex: 0 0 44px;
      border: 1px solid var(--divider-color, rgba(0, 0, 0, 0.12));
      background: transparent;
      font-size: 20px;
    }
    .qty-value {
      min-width: 28px;
      text-align: center;
      font-size: 18px;
      font-weight: 500;
    }
    .choices {
      display: flex;
      gap: 8px;
      padding: 8px 16px 12px;
    }
    .choices button {
      flex: 1;
      min-height: 44px;
      border-radius: 22px;
      font-weight: 500;
    }
    .primary {
      border: none;
      background: var(--primary-color, #03a9f4);
      color: var(--text-primary-color, #fff);
    }
    .secondary {
      border: 1px solid var(--primary-color, #03a9f4);
      background: transparent;
      color: var(--primary-color, #03a9f4);
    }
    form.search {
      display: flex;
      gap: 8px;
      padding: 4px 16px 8px;
    }
    form.search input {
      flex: 1;
      min-width: 0;
      min-height: 42px;
      padding: 0 14px;
      font-size: 16px;
      color: inherit;
      background: var(--secondary-background-color, #f5f5f5);
      border: 1px solid var(--divider-color, rgba(0, 0, 0, 0.12));
      border-radius: 21px;
      outline: none;
    }
    form.search button {
      border: none;
      border-radius: 21px;
      padding: 0 16px;
      background: var(--primary-color, #03a9f4);
      color: var(--text-primary-color, #fff);
      font-weight: 500;
    }
    .list {
      overflow-y: auto;
      padding: 0 8px;
      flex: 1;
    }
    .empty {
      padding: 16px 12px;
      color: var(--secondary-text-color, #727272);
    }
    button.match {
      display: flex;
      align-items: center;
      gap: 12px;
      width: 100%;
      text-align: left;
      padding: 12px 8px;
      border: none;
      border-bottom: 1px solid var(--divider-color, rgba(0, 0, 0, 0.12));
      background: transparent;
    }
    .text {
      flex: 1;
      display: flex;
      flex-direction: column;
    }
    .name {
      font-size: 15px;
    }
    .pick {
      color: var(--primary-color, #03a9f4);
      font-weight: 500;
    }
    footer {
      display: flex;
      justify-content: space-between;
      padding: 10px 16px 14px;
      border-top: 1px solid var(--divider-color, rgba(0, 0, 0, 0.12));
    }
    footer button {
      border: none;
      background: transparent;
      min-height: 40px;
      padding: 0 12px;
      border-radius: 20px;
      font-weight: 500;
    }
    .skip-item {
      color: var(--error-color, #db4437);
    }
    .cancel,
    .later {
      color: var(--primary-color, #03a9f4);
    }
    .right {
      display: flex;
      gap: 4px;
    }
  `;
}

if (!customElements.get("kroger-restock-pantry")) {
  customElements.define("kroger-restock-pantry", RestockPantryDialog);
}
