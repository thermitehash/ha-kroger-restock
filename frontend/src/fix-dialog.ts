// "Fix" pop-up: pick the right product for an item that needs review (or
// wasn't found) from up to 5 closest matches, or search again.
// Appended to document.body so dashboard layouts can't clip it; it uses the
// page's Home Assistant theme variables.

import { LitElement, css, html, nothing } from "lit";
import { elsewhereStyles, renderElsewhere, type Elsewhere } from "./elsewhere";
import type { ScanResponse } from "./text";

export interface Candidate {
  product_id: string;
  name: string;
  brand?: string | null;
  size?: string | null;
  price?: number | null;
  image_url?: string | null;
  aisle?: string | null;
  in_stock?: boolean;
  /** Why it's ranked where it is, e.g. "Bought 4× · last Oct 12". */
  reason?: string;
  /** Preselected: the household's usual pick (in stock). */
  recommended?: boolean;
  /** One package in the ingredient's need unit (for the running total). */
  per_package?: number | null;
  /** Prefilled quantity ("Your usual"). */
  quantity?: number;
}

/** What a Tandoor ingredient needs, for the picker's running total. */
export interface Need {
  amount: number;
  unit: string;
  text: string;
}

/** "Selected 1 × Half Gallon + 1 × 1 qt = 12 cups · need 10 cups", and its colour. */
export function selectionLine(
  picked: Array<{ candidate: Candidate; quantity: number }>,
  need?: Need | null,
): { text: string; tone: "ok" | "short" | "plain" } | null {
  if (!picked.length) return null;
  const parts = picked.map(({ candidate, quantity }) => `${quantity} × ${candidate.size || candidate.name}`).join(" + ");
  const comparable = !!need && picked.every(({ candidate }) => typeof candidate.per_package === "number");
  if (!need || !comparable) return { text: `Selected ${parts}`, tone: "plain" };
  const total = picked.reduce((sum, { candidate, quantity }) => sum + quantity * (candidate.per_package as number), 0);
  const unit = need.text.replace(/^[\d.,\s/]+/, "") || need.unit;
  const round = (n: number) => `${Math.round(n * 100) / 100}`;
  return {
    text: `Selected ${parts} = ${round(total)} ${unit} · need ${round(need.amount)}`,
    tone: total + 1e-9 >= need.amount ? "ok" : "short",
  };
}

export interface FixItem {
  item_id: string;
  name: string;
  status: string;
  quantity: number;
  candidates?: Candidate[];
  /** Imported from Tandoor: how much to order ("Need 6 cups … → order 1"). */
  tandoor?: {
    order?: string | null;
    need?: Need | null;
    usual?: { text: string; picks: Candidate[] } | null;
  } | null;
  /** Not in the Kroger catalog: the product's name and other stores. */
  elsewhere?: Elsewhere | null;
}

export type CallService = (service: string, data: Record<string, unknown>) => Promise<ScanResponse & Record<string, any>>;

const MAX_MATCHES = 5;
const REMOVE_CONFIRM_MS = 4000;

/** Saved by a version before 0.14: no picture, price or aisle fields at all. */
export function isStale(candidate: Candidate): boolean {
  return !("price" in candidate) && !("image_url" in candidate) && !("aisle" in candidate);
}

export function money(value: number | null | undefined): string {
  return typeof value === "number" ? `$${value.toFixed(2)}` : "";
}

export class RestockFixDialog extends LitElement {
  static properties = {
    item: { attribute: false },
    results: { state: true },
    query: { state: true },
    busy: { state: true },
    error: { state: true },
    searched: { state: true },
    confirmRemove: { state: true },
    brokenImages: { state: true },
    picks: { state: true },
  };

  item!: FixItem;
  callService!: CallService;
  /** Walking several items ("Fix" button): position and a Skip button. */
  progress?: { index: number; total: number };
  onDone?: (response: ScanResponse, kind: "resolve" | "remove") => void;
  onSkip?: () => void;
  /** The user dismissed the pop-up (Cancel, close button, backdrop, Escape). */
  onClose?: () => void;

  results: Candidate[] = [];
  /** Product ID -> quantity (0 = not chosen). */
  picks: Record<string, number> = {};
  /** Every product shown so far, so a pick survives a new search. */
  private known: Record<string, Candidate> = {};
  /** The user changed a quantity (else a single pick lets the server size it). */
  touched = false;
  query = "";
  busy = false;
  error = "";
  searched = false;
  confirmRemove = false;
  brokenImages: Set<string> = new Set();

  private confirmTimer?: number;
  private keyHandler = (e: KeyboardEvent) => {
    if (e.key === "Escape") this.close();
  };

  /** The preselected (recommended) match, confirmed with one tap. */
  get recommended(): Candidate | undefined {
    return this.results.find((m) => m.recommended && m.in_stock !== false);
  }

  /** Several products per ingredient (Tandoor); one product for scans. */
  get multi(): boolean {
    return !!this.item.tandoor;
  }

  get picked(): Array<{ candidate: Candidate; quantity: number }> {
    return Object.entries(this.picks)
      .filter(([, q]) => q > 0)
      .map(([id, quantity]) => ({ candidate: this.known[id], quantity }))
      .filter((p) => p.candidate);
  }

  quantityOf(c: Candidate): number {
    return this.picks[c.product_id] ?? 0;
  }

  /** Tap on a product: choose it (a scan keeps its quantity; else 1). */
  select(c: Candidate): void {
    if (this.quantityOf(c)) return;
    this.setQuantity(c, this.multi ? 1 : Math.max(1, this.item.quantity || 1), false);
  }

  setQuantity(c: Candidate, quantity: number, touched = true): void {
    const q = Math.min(99, Math.max(0, quantity));
    this.known[c.product_id] = c;
    this.picks = !this.multi && q > 0 ? { [c.product_id]: q } : { ...this.picks, [c.product_id]: q };
    if (touched) this.touched = true;
  }

  connectedCallback(): void {
    super.connectedCallback();
    this.results = (this.item.candidates ?? []).slice(0, MAX_MATCHES);
    for (const c of this.results) this.known[c.product_id] = c;
    const usual = this.item.tandoor?.usual?.picks ?? [];
    if (usual.length) {
      // "Your usual", scaled to today's need: prefilled and listed first.
      const ids = new Set(usual.map((u) => u.product_id));
      this.results = [...usual, ...this.results.filter((c) => !ids.has(c.product_id))];
      for (const u of usual) this.known[u.product_id] = u;
      this.picks = Object.fromEntries(usual.map((u) => [u.product_id, Math.max(1, u.quantity ?? 1)]));
      this.touched = true; // quantities come from the remembered combination
    } else if (this.recommended) {
      this.picks = { [this.recommended.product_id]: Math.max(1, this.item.quantity || 1) };
    }
    // A barcode that wasn't found is named after the code: not a useful search.
    this.query = this.item.status === "unmatched" && /^\d+$/.test(this.item.name) ? "" : this.item.name;
    document.addEventListener("keydown", this.keyHandler);
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    document.removeEventListener("keydown", this.keyHandler);
    window.clearTimeout(this.confirmTimer);
  }

  protected firstUpdated(): void {
    // With nothing to pick from, start typing a search right away.
    if (!this.results.length) (this.renderRoot.querySelector("input") as HTMLElement | null)?.focus();
    else if (this.query.trim() && this.results.some(isStale)) void this.refreshStale();
  }

  /** Matches saved by older versions have no picture, price or aisle: fetch them fresh. */
  private async refreshStale(): Promise<void> {
    this.busy = true;
    try {
      const result = await this.callService("search_products", { query: this.query.trim(), limit: MAX_MATCHES });
      const fresh: Candidate[] = (result.products ?? []).slice(0, MAX_MATCHES);
      if (fresh.length && this.isConnected) this.results = fresh;
    } catch {
      // Keep the saved matches; the user can still pick or search.
    } finally {
      this.busy = false;
    }
  }

  private imageFailed(url: string): void {
    this.brokenImages = new Set([...this.brokenImages, url]);
  }

  close(): void {
    this.remove();
    this.onClose?.();
  }

  /** Leave quietly after a pick or remove (onDone decides what's next). */
  private finish(): void {
    this.remove();
  }

  skip(): void {
    this.remove();
    this.onSkip?.();
  }

  async search(): Promise<void> {
    const query = this.query.trim();
    if (!query || this.busy) return;
    this.busy = true;
    this.error = "";
    try {
      const data: Record<string, unknown> = { query, limit: MAX_MATCHES };
      if (this.item.tandoor) data.item_id = this.item.item_id;
      const result = await this.callService("search_products", data);
      this.results = (result.products ?? []).slice(0, MAX_MATCHES);
      this.searched = true;
    } catch (err) {
      this.error = (err as any)?.message || String(err);
    } finally {
      this.busy = false;
    }
  }

  /** Pick one product (its current or a quantity of 1) and confirm. */
  async pick(match: Candidate): Promise<void> {
    if (!this.quantityOf(match)) this.setQuantity(match, 1, false);
    if (this.multi) this.picks = { [match.product_id]: this.quantityOf(match) };
    await this.confirm();
  }

  /** "Add to cart": every picked product at once. */
  async confirm(): Promise<void> {
    const picked = this.picked;
    if (this.busy || !picked.length) return;
    this.busy = true;
    this.error = "";
    try {
      let response;
      if (picked.length === 1) {
        const data: Record<string, unknown> = { item_id: this.item.item_id, product_id: picked[0].candidate.product_id };
        if (this.touched || !this.multi) data.quantity = picked[0].quantity;
        response = await this.callService("resolve_item", data);
      } else {
        response = await this.callService("choose_products", {
          item_id: this.item.item_id,
          picks: picked.map((p) => ({ product_id: p.candidate.product_id, quantity: p.quantity })),
        });
      }
      this.finish();
      this.onDone?.(response, "resolve");
    } catch (err) {
      this.error = (err as any)?.message || String(err);
    } finally {
      this.busy = false;
    }
  }

  async removeItem(): Promise<void> {
    if (!this.confirmRemove) {
      this.confirmRemove = true;
      window.clearTimeout(this.confirmTimer);
      this.confirmTimer = window.setTimeout(() => (this.confirmRemove = false), REMOVE_CONFIRM_MS);
      return;
    }
    this.busy = true;
    try {
      const response = await this.callService("set_quantity", { item_id: this.item.item_id, quantity: 0 });
      this.finish();
      this.onDone?.(response, "remove");
    } catch (err) {
      this.error = (err as any)?.message || String(err);
    } finally {
      this.busy = false;
    }
  }

  private renderSummary() {
    const t = this.item.tandoor;
    const line = selectionLine(this.picked, t?.need);
    return html`
      ${t?.order ? html`<div class="qty-line">${t.order}</div>` : nothing}
      ${t?.usual ? html`<div class="usual">${t.usual.text}</div>` : nothing}
      ${line ? html`<div class="total ${line.tone}" role="status">${line.text}</div>` : nothing}
    `;
  }

  render() {
    const item = this.item;
    return html`
      <div class="backdrop" @click=${this.close}></div>
      <div class="sheet" role="dialog" aria-modal="true" aria-labelledby="title">
        <header>
          <div>
            <h2 id="title">
              Pick the right product${this.progress && this.progress.total > 1
                ? html`<span class="progress">${this.progress.index} of ${this.progress.total}</span>`
                : nothing}
            </h2>
            <div class="for">
              for “${item.name}”${item.quantity > 1 && !item.tandoor ? html` ×${item.quantity}` : nothing}
            </div>
            ${this.renderSummary()}
          </div>
          <button class="close" @click=${this.close} aria-label="Close">✕</button>
        </header>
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
            placeholder="Search by name, e.g. 2% milk"
            aria-label="Search products"
          />
          <button type="submit" ?disabled=${!this.query.trim() || this.busy}>Search</button>
        </form>
        ${this.error ? html`<div class="error" role="alert">${this.error}</div>` : nothing}
        <div class="list" aria-busy=${this.busy ? "true" : "false"}>
          ${this.results.length
            ? this.results.map((m) => this.renderMatch(m))
            : html`<div class="empty">
                ${this.searched
                  ? "No products found. Try other words."
                  : item.status === "unmatched"
                    ? "This barcode isn't in the Kroger catalog. Search by name to pick the product."
                    : "No matches yet. Search by name."}
              </div>`}
        </div>
        ${item.status === "unmatched" ? renderElsewhere(item.elsewhere) : nothing}
        <div class="confirm-row">
          <button class="use" @click=${this.confirm} ?disabled=${this.busy || !this.picked.length}>
            ${this.addLabel()}
          </button>
        </div>
        <footer>
          <button class="remove ${this.confirmRemove ? "confirm" : ""}" @click=${this.removeItem} ?disabled=${this.busy}>
            ${this.confirmRemove ? "Tap again to remove" : "Remove item"}
          </button>
          <span class="right">
            ${this.progress && this.progress.index < this.progress.total
              ? html`<button class="skip" @click=${this.skip} ?disabled=${this.busy}>Skip</button>`
              : nothing}
            <button class="cancel" @click=${this.close}>${this.progress ? "Done" : "Cancel"}</button>
          </span>
        </footer>
      </div>
    `;
  }

  private addLabel(): string {
    const picked = this.picked;
    if (!picked.length) return "Pick a product";
    const units = picked.reduce((n, p) => n + p.quantity, 0);
    return picked.length === 1 && units === 1 ? `Add ${picked[0].candidate.name} to cart` : `Add ${units} to cart`;
  }

  private renderMatch(m: Candidate) {
    const details = [m.brand && !m.name.toLowerCase().includes(m.brand.toLowerCase()) ? m.brand : "", m.size]
      .filter(Boolean)
      .join(" · ");
    const meta = [money(m.price), m.aisle].filter(Boolean).join(" · ");
    const quantity = this.quantityOf(m);
    const classes = [
      "match",
      m.recommended ? "recommended" : "",
      m.in_stock === false ? "unavailable" : "",
      quantity ? "chosen" : "",
    ].join(" ");
    return html`<div class="match-row ${quantity ? "chosen" : ""}">
      <button class=${classes} @click=${() => this.select(m)} ?disabled=${this.busy}>
      ${m.image_url && !this.brokenImages.has(m.image_url)
        ? html`<img
            src=${m.image_url}
            alt=""
            loading="lazy"
            referrerpolicy="no-referrer"
            @error=${() => this.imageFailed(m.image_url!)}
          />`
        : html`<span class="noimg" aria-hidden="true"></span>`}
      <span class="text">
        ${m.recommended ? html`<span class="badge">Recommended</span>` : nothing}
        <span class="name">${m.name}</span>
        ${details ? html`<span class="details">${details}</span>` : nothing}
        ${m.reason ? html`<span class="reason">${m.reason}</span>` : nothing}
        <span class="meta">
          ${meta}${m.in_stock === false ? html`<span class="oos">Out of stock</span>` : nothing}
        </span>
      </span>
    </button>
      <span class="stepper">
        <button class="step" @click=${() => this.setQuantity(m, this.quantityOf(m) - 1)} ?disabled=${this.busy || quantity <= 0} aria-label=${`One less ${m.name}`}>−</button>
        <span class="qty-value">${quantity}</span>
        <button class="step" @click=${() => this.setQuantity(m, this.quantityOf(m) + 1)} ?disabled=${this.busy || quantity >= 99} aria-label=${`One more ${m.name}`}>+</button>
      </span>
    </div>`;
  }

  static styles = [
    elsewhereStyles,
    css`
    .qty {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px;
      margin-top: 6px;
      font-size: 14px;
    }
    .qty .step {
      width: 32px;
      height: 32px;
      border-radius: 16px;
      border: 1px solid var(--divider-color, rgba(0, 0, 0, 0.12));
      background: transparent;
      font-size: 18px;
      line-height: 1;
    }
    .qty-value {
      min-width: 20px;
      text-align: center;
      font-weight: 500;
    }
    .qty-line {
      flex-basis: 100%;
      color: var(--secondary-text-color, #727272);
      font-size: 13px;
    }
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
      align-items: flex-start;
      justify-content: space-between;
      gap: 8px;
      padding: 18px 16px 8px 20px;
    }
    h2 {
      margin: 0;
      font-size: 20px;
      font-weight: 500;
    }
    .for {
      color: var(--secondary-text-color, #727272);
      font-size: 14px;
      margin-top: 2px;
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
    form.search button:disabled {
      opacity: 0.5;
    }
    .error {
      margin: 0 16px 8px;
      padding: 8px 12px;
      border-radius: 8px;
      border-left: 4px solid var(--error-color, #db4437);
      background: var(--secondary-background-color, #f5f5f5);
      font-size: 14px;
    }
    .list {
      overflow-y: auto;
      padding: 0 8px;
      flex: 1;
    }
    .list[aria-busy="true"] {
      opacity: 0.6;
    }
    .empty {
      padding: 20px 12px;
      color: var(--secondary-text-color, #727272);
    }
    .match-row {
      display: flex;
      align-items: center;
      border-bottom: 1px solid var(--divider-color, rgba(0, 0, 0, 0.12));
    }
    .match-row.chosen {
      background: var(--secondary-background-color, #f5f5f5);
    }
    .stepper {
      display: flex;
      align-items: center;
      gap: 4px;
      padding-right: 6px;
    }
    .stepper .step {
      width: 32px;
      height: 32px;
      border-radius: 16px;
      border: 1px solid var(--divider-color, rgba(0, 0, 0, 0.12));
      background: transparent;
      font-size: 18px;
      line-height: 1;
    }
    .total {
      margin-top: 6px;
      padding: 6px 10px;
      border-radius: 8px;
      font-size: 13.5px;
      background: var(--secondary-background-color, #f5f5f5);
    }
    .total.ok {
      color: var(--success-color, #43a047);
    }
    .total.short {
      color: var(--warning-color, #ffa600);
    }
    .usual {
      margin-top: 4px;
      font-size: 13px;
      color: var(--primary-color, #03a9f4);
    }
    button.match {
      display: flex;
      align-items: center;
      gap: 12px;
      width: 100%;
      text-align: left;
      padding: 10px 8px;
      border: none;
      background: transparent;
      border-radius: 0;
      flex: 1;
      min-width: 0;
    }
    button.match:last-child {
      border-bottom: none;
    }
    button.match:hover,
    button.match:focus-visible {
      background: var(--secondary-background-color, #f5f5f5);
      outline: none;
    }
    img,
    .noimg {
      flex: none;
      width: 52px;
      height: 52px;
      border-radius: 8px;
      object-fit: contain;
      background: #fff;
    }
    .noimg {
      background: var(--secondary-background-color, #f5f5f5);
    }
    .text {
      flex: 1;
      min-width: 0;
      display: flex;
      flex-direction: column;
      gap: 1px;
    }
    .name {
      font-size: 15px;
      line-height: 1.3;
    }
    .details,
    .meta {
      font-size: 13px;
      color: var(--secondary-text-color, #727272);
    }
    .oos {
      margin-left: 6px;
      color: var(--warning-color, #ffa600);
      font-weight: 500;
    }
    .badge {
      align-self: flex-start;
      font-size: 11.5px;
      font-weight: 600;
      letter-spacing: 0.02em;
      color: var(--text-primary-color, #fff);
      background: var(--success-color, #43a047);
      border-radius: 6px;
      padding: 1px 6px;
      margin-bottom: 2px;
    }
    .reason {
      font-size: 13px;
      color: var(--success-color, #43a047);
    }
    button.match.recommended {
      background: var(--secondary-background-color, #f5f5f5);
      border-radius: 10px;
    }
    button.match.unavailable .name,
    button.match.unavailable img {
      opacity: 0.55;
    }
    .confirm-row {
      padding: 8px 16px 0;
    }
    .elsewhere {
      padding: 8px 16px 0;
      margin-top: 0;
    }
    .confirm-row .use {
      width: 100%;
      min-height: 44px;
      border: none;
      border-radius: 22px;
      background: var(--primary-color, #03a9f4);
      color: var(--text-primary-color, #fff);
      font-weight: 500;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      padding: 0 16px;
    }
    .pick {
      flex: none;
      color: var(--primary-color, #03a9f4);
      font-weight: 500;
      padding: 0 6px;
    }
    footer {
      display: flex;
      justify-content: space-between;
      gap: 8px;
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
    .remove {
      color: var(--error-color, #db4437);
    }
    .remove.confirm {
      background: var(--error-color, #db4437);
      color: #fff;
    }
    .cancel,
    .skip {
      color: var(--primary-color, #03a9f4);
    }
    .right {
      display: flex;
      gap: 4px;
    }
    .progress {
      margin-left: 10px;
      font-size: 14px;
      font-weight: 400;
      color: var(--secondary-text-color, #727272);
      white-space: nowrap;
    }
  `,
  ];
}

if (!customElements.get("kroger-restock-fix")) {
  customElements.define("kroger-restock-fix", RestockFixDialog);
}
