// "Restock scanner" card: scan or type items onto the Kroger Restock list and
// see (and fix) the most recently added items.

import { LitElement, css, html, nothing, type PropertyValues, type TemplateResult } from "lit";
import "./camera";
import type { RestockCameraScanner } from "./camera";
import { elsewhereStyles, renderElsewhere, type Elsewhere } from "./elsewhere";
import "./fix-dialog";
import type { Candidate, Need, RestockFixDialog } from "./fix-dialog";
import "./pantry-dialog";
import { bulkLine, decisionLine, type AlreadyInCart, type PantryMode, type RestockPantryDialog } from "./pantry-dialog";
import { NativeScanner, externalBus, nativeScannerAvailable } from "./native-scanner";
import { findOrderSensor, findUnloadSwitch, orderFlow } from "./order-flow";
import {
  classifyInput,
  quantityLine,
  relativeTime,
  resultLine,
  type ResultLine,
  type ScanResponse,
} from "./text";

export const CARD_TYPE = "kroger-restock-card";
const DOMAIN = "kroger_restock";
const REMOVE_CONFIRM_MS = 4000;
const SAME_CODE_MS = 3000;

export type ScannerMode = "auto" | "app" | "camera" | "off";

export interface CardConfig {
  type: string;
  entity?: string;
  title?: string;
  rows?: number;
  scanner?: ScannerMode;
  show_input?: boolean;
  show_actions?: boolean;
  shortcut?: string;
  /** Order progress at the top (default on); entities found automatically. */
  show_order?: boolean;
  order_entity?: string;
  unload_entity?: string;
}

export interface RecentItem {
  item_id: string;
  name: string;
  size?: string | null;
  quantity: number;
  status: string;
  status_text?: string;
  aisle?: string | null;
  result?: string;
  at?: string;
  added?: number;
  can_undo?: boolean;
  candidates?: Candidate[];
  tandoor?: {
    note?: string | null;
    pantry?: string | null;
    pantry_state?: string | null;
    checked?: string | null;
    food?: string | null;
    /** Cleaned search words (Grocy and Kroger pickers start with these). */
    search?: string | null;
    /** How the pantry product was found: remembered, name, auto, linked. */
    pantry_link?: string | null;
    /** While waiting on a pantry decision: the Kroger product it would use. */
    kroger?: { product_id: string; name: string; reason?: string } | null;
    /** How much to order and why, until it's in the cart. */
    order?: string | null;
    /** False: the package size couldn't be compared; 1 is a suggestion. */
    order_comparable?: boolean;
    /** What the picker's running total compares against. */
    need?: Need | null;
    /** The remembered combination, scaled to today's need. */
    usual?: { text: string; picks: Candidate[] } | null;
  } | null;
  /** Several products for one ingredient: one cart line each (this row first). */
  lines?: Array<{ item_id: string; name: string; size?: string | null; quantity: number; status: string }> | null;
  /** Kroger Restock already put this in the cart; a Tandoor need waits. */
  already_in_cart?: AlreadyInCart | null;
  /** Not in the Kroger catalog: the product's name and other stores. */
  elsewhere?: Elsewhere | null;
}

const PANTRY_MODES: Record<string, PantryMode> = {
  link_pantry: "link",
  check_pantry: "check",
  confirm_quantity: "quantity",
};

/** Where the card's own files (the .wasm reader) are served from. */
function assetBase(): { base: string; version: string } {
  try {
    const url = new URL(import.meta.url);
    return {
      base: url.href.slice(0, url.href.lastIndexOf("/") + 1).split("?")[0],
      version: url.searchParams.get("v") ?? "",
    };
  } catch {
    return { base: "/kroger_restock_frontend/", version: "" };
  }
}

function haptic(kind: "success" | "warning" | "failure" | "light"): void {
  window.dispatchEvent(new CustomEvent("haptic", { detail: kind }));
}

export class KrogerRestockCard extends LitElement {
  static properties = {
    hass: { attribute: false },
    _config: { state: true },
    _line: { state: true },
    _busy: { state: true },
    _text: { state: true },
    _confirmRemove: { state: true },
    _confirmBulk: { state: true },
    _scanning: { state: true },
    _unloadBusy: { state: true },
  };

  hass: any;
  _config!: CardConfig;
  _line?: ResultLine;
  _busy = false;
  _text = "";
  _confirmRemove?: string;
  _confirmBulk = false;
  _scanning = false;
  _unloadBusy = false;

  private native?: NativeScanner;
  private camera?: RestockCameraScanner;
  private queue: Promise<unknown> = Promise.resolve();
  private lastCode = "";
  private lastCodeAt = 0;
  private confirmTimer?: number;
  private clock?: number;

  static getConfigElement(): HTMLElement {
    return document.createElement(`${CARD_TYPE}-editor`);
  }

  static getStubConfig(hass: any): Partial<CardConfig> {
    return { entity: findRecentSensor(hass) ?? "", rows: 10 };
  }

  setConfig(config: CardConfig): void {
    if (!config) throw new Error("Invalid configuration");
    this._config = {
      rows: 10,
      scanner: "auto",
      show_input: true,
      show_actions: true,
      show_order: true,
      ...config,
    };
  }

  getCardSize(): number {
    return 2 + Math.min(this.items.length, this._config?.rows ?? 10);
  }

  getGridOptions() {
    return { columns: 12, min_columns: 6, rows: "auto" };
  }

  connectedCallback(): void {
    super.connectedCallback();
    // Keep "5 min ago" fresh.
    this.clock = window.setInterval(() => this.requestUpdate(), 30_000);
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    window.clearInterval(this.clock);
    window.clearTimeout(this.confirmTimer);
    this.native?.close();
    this.closeCamera();
  }

  protected shouldUpdate(changed: PropertyValues): boolean {
    if (!changed.has("hass") || changed.size > 1) return true;
    const old = changed.get("hass");
    const id = this.entityId;
    if (!old || !id) return true;
    return [id, this.orderEntityId, this.unloadEntityId].some((e) => !!e && old.states[e] !== this.hass.states[e]);
  }

  get orderEntityId(): string | undefined {
    if (this._config?.show_order === false) return undefined;
    return this._config?.order_entity || findOrderSensor(this.hass);
  }

  get unloadEntityId(): string | undefined {
    if (this._config?.show_order === false) return undefined;
    return this._config?.unload_entity || findUnloadSwitch(this.hass);
  }

  /** Turn Pantry Hub's Unload on or off. */
  async toggleUnload(): Promise<void> {
    const id = this.unloadEntityId;
    if (!id || this._unloadBusy) return;
    const on = this.hass.states[id]?.state === "on";
    this._unloadBusy = true;
    try {
      await this.hass.callService("switch", on ? "turn_off" : "turn_on", { entity_id: id });
      haptic("light");
    } catch (err: any) {
      this.show({ text: `Couldn't ${on ? "stop" : "start"} unloading: ${err?.message || err}`, tone: "error" });
    } finally {
      this._unloadBusy = false;
    }
  }

  private renderOrder() {
    const orderId = this.orderEntityId;
    if (!orderId) return nothing;
    const unloadId = this.unloadEntityId;
    const unloadState = unloadId ? this.hass.states[unloadId] : undefined;
    const unloading = unloadState?.state === "on";
    const flow = orderFlow(this.hass.states[orderId], unloading);
    if (!flow) return nothing;
    const available = !!unloadState && unloadState.state !== "unavailable";
    const toggle = unloadId
      ? html`<button
          class="unload ${unloading ? "on" : ""}"
          role="switch"
          aria-checked=${unloading ? "true" : "false"}
          @click=${this.toggleUnload}
          ?disabled=${!available || this._unloadBusy}
          title=${available ? "Pantry Hub Unload: scan everything you put away" : "Pantry Hub isn't reachable"}
        >
          <ha-icon icon="mdi:basket-unfill"></ha-icon><span>Unload</span><span class="knob" aria-hidden="true"></span>
        </button>`
      : nothing;
    return html`<section class="order" aria-label="Kroger order: ${flow.title}">
      <div class="order-head">
        <div class="order-title">
          <span>${flow.title}</span>
          ${flow.detail ? html`<span class="order-detail">${flow.detail}</span>` : nothing}
        </div>
        ${toggle}
      </div>
      <ol class="flow">
        ${flow.steps.map(
          (s) => html`<li class=${s.state} aria-current=${s.state === "current" ? "step" : "false"}>
            <span class="dot" aria-hidden="true"></span><span class="label">${s.label}</span>
          </li>`,
        )}
      </ol>
    </section>`;
  }

  // ------------------------------------------------------------------
  // Data

  get entityId(): string | undefined {
    return this._config?.entity || findRecentSensor(this.hass);
  }

  get stateObj(): any {
    const id = this.entityId;
    return id ? this.hass?.states?.[id] : undefined;
  }

  get items(): RecentItem[] {
    const items = this.stateObj?.attributes?.items;
    return Array.isArray(items) ? items : [];
  }

  /** Items waiting for "Link to pantry item" (bulk "Order all"). */
  get notInPantryCount(): number {
    return Number(this.stateObj?.attributes?.not_in_pantry_count ?? 0);
  }

  /** Every item waiting for a product pick, oldest first. */
  get needsFix(): RecentItem[] {
    const items = this.stateObj?.attributes?.needs_fix;
    return Array.isArray(items) ? items : [];
  }

  get entryId(): string | undefined {
    return this.stateObj?.attributes?.config_entry_id;
  }

  get scannerKind(): "app" | "camera" | null {
    const mode = this._config?.scanner ?? "auto";
    if (mode === "off") return null;
    const app = nativeScannerAvailable(this.hass);
    if (mode === "app") return app ? "app" : null;
    if (mode === "camera") return "camera";
    return app ? "app" : "camera";
  }

  async callService(service: string, data: Record<string, unknown>): Promise<ScanResponse> {
    const serviceData = { ...data };
    if (this.entryId) serviceData.config_entry_id = this.entryId;
    const result = await this.hass.connection.sendMessagePromise({
      type: "call_service",
      domain: DOMAIN,
      service,
      service_data: serviceData,
      return_response: true,
    });
    return (result?.response ?? {}) as ScanResponse;
  }

  private show(line: ResultLine): void {
    this._line = line;
    haptic(line.tone === "success" ? "success" : line.tone === "error" ? "failure" : "warning");
  }

  private showError(err: unknown): ResultLine {
    const line: ResultLine = {
      text: (err as any)?.message || String(err),
      tone: "error",
    };
    this.show(line);
    return line;
  }

  /** Run actions one at a time, in order. */
  private enqueue<T>(job: () => Promise<T>): Promise<T> {
    const next = this.queue.then(job, job);
    this.queue = next.catch(() => undefined);
    return next;
  }

  // ------------------------------------------------------------------
  // Adding

  async scanCode(code: string): Promise<ResultLine | undefined> {
    const now = Date.now();
    if (code === this.lastCode && now - this.lastCodeAt < SAME_CODE_MS) return undefined;
    this.lastCode = code;
    this.lastCodeAt = now;
    return this.enqueue(async () => {
      this._busy = true;
      try {
        const line = resultLine(await this.callService("scan_upc", { upc: code, source: "card" }));
        this.show(line);
        return line;
      } catch (err) {
        return this.showError(err);
      } finally {
        this._busy = false;
      }
    });
  }

  async submitText(): Promise<void> {
    const raw = this._text;
    const input = classifyInput(raw);
    if (!input) return;
    // Clear now, so typing the next item while this one is added isn't lost.
    this._text = "";
    await this.enqueue(async () => {
      this._busy = true;
      try {
        let response: ScanResponse;
        if (input.kind === "url") {
          response = await this.callService("scan_upc", { url: input.value, source: "card" });
        } else if (input.kind === "upc") {
          response = await this.callService("scan_upc", { upc: input.value, source: "card" });
        } else {
          response = await this.callService("add_item", { name: input.value, source: "card" });
        }
        this.show(resultLine(response));
      } catch (err) {
        this.showError(err);
        if (!this._text) this._text = raw; // give it back to fix and retry
      } finally {
        this._busy = false;
      }
    });
  }

  // ------------------------------------------------------------------
  // Scanning

  startScan(): void {
    const kind = this.scannerKind;
    if (kind === "app") this.startNative();
    else if (kind === "camera") this.openCamera();
  }

  private startNative(): void {
    const bus = externalBus(this.hass);
    if (!bus) return;
    this.native ??= new NativeScanner(bus);
    this._scanning = true;
    this.native.start({
      title: "Scan groceries",
      description: "Aim at the barcode. Keep scanning; close when you're done.",
      alternativeLabel: "Type it instead",
      onCode: (code) => {
        void this.scanCode(code).then((line) => {
          if (line) this.native?.notify(line.text);
        });
      },
      onClose: (reason) => {
        this._scanning = false;
        if (reason === "alternative_options") {
          void this.updateComplete.then(() =>
            (this.renderRoot.querySelector("input") as HTMLInputElement | null)?.focus(),
          );
        }
      },
    });
  }

  private openCamera(): void {
    if (this.camera) return;
    const { base, version } = assetBase();
    const camera = document.createElement("kroger-restock-camera") as RestockCameraScanner;
    camera.wasmUrl = `${base}zxing_reader.wasm${version ? `?v=${version}` : ""}`;
    camera.onCode = (code) => {
      void this.scanCode(code).then((line) => {
        if (line && this.camera) this.camera.message = line;
      });
    };
    camera.onClose = () => this.closeCamera();
    document.body.appendChild(camera);
    this.camera = camera;
    this._scanning = true;
  }

  private closeCamera(): void {
    this.camera?.remove();
    this.camera = undefined;
    this._scanning = false;
  }

  // ------------------------------------------------------------------
  // Row actions

  async setQuantity(item: RecentItem, quantity: number): Promise<void> {
    if (quantity < 1 && this._confirmRemove !== item.item_id) {
      this._confirmRemove = item.item_id;
      window.clearTimeout(this.confirmTimer);
      this.confirmTimer = window.setTimeout(() => (this._confirmRemove = undefined), REMOVE_CONFIRM_MS);
      haptic("light");
      return;
    }
    this._confirmRemove = undefined;
    await this.enqueue(async () => {
      this._busy = true;
      try {
        this.show(quantityLine(await this.callService("set_quantity", { item_id: item.item_id, quantity })));
      } catch (err) {
        this.showError(err);
      } finally {
        this._busy = false;
      }
    });
  }

  undo(item: RecentItem): Promise<void> {
    return this.setQuantity(item, item.quantity - (item.added ?? 1));
  }

  /** Open the "Pick the right product" pop-up for one item. */
  openFix(item: RecentItem, progress?: { index: number; total: number }): RestockFixDialog {
    document.querySelector("kroger-restock-fix")?.remove();
    const dialog = document.createElement("kroger-restock-fix") as RestockFixDialog;
    dialog.item = item;
    dialog.progress = progress;
    dialog.callService = (service, data) => this.callService(service, data);
    dialog.onDone = (response, kind) =>
      this.show(kind === "remove" ? quantityLine(response) : resultLine(response));
    document.body.appendChild(dialog);
    return dialog;
  }

  /** Open the pantry pop-up (link a Grocy product, or Order / Skip / Have it). */
  openPantry(
    item: RecentItem,
    progress?: { index: number; total: number },
    mode?: PantryMode,
  ): RestockPantryDialog {
    document.querySelector("kroger-restock-pantry")?.remove();
    const dialog = document.createElement("kroger-restock-pantry") as RestockPantryDialog;
    dialog.item = item;
    dialog.mode = mode ?? (item.already_in_cart ? "cart" : (PANTRY_MODES[item.status] ?? "check"));
    dialog.progress = progress;
    dialog.bulkCount = this.notInPantryCount;
    dialog.callService = (service, data) => this.callService(service, data);
    dialog.onDone = (response) => this.show(decisionLine(response, item.name));
    document.body.appendChild(dialog);
    return dialog;
  }

  /** The right pop-up for an item that needs a decision. */
  openDecision(item: RecentItem, progress?: { index: number; total: number }) {
    return item.already_in_cart || item.status in PANTRY_MODES
      ? this.openPantry(item, progress)
      : this.openFix(item, progress);
  }

  /** "Have it" / "Order anyway" on an item the pantry already covers. */
  async pantryDecision(item: RecentItem, decision: "order" | "have_it"): Promise<void> {
    await this.enqueue(async () => {
      this._busy = true;
      try {
        this.show(decisionLine(await this.callService("pantry_decision", { item_id: item.item_id, decision }), item.name));
      } catch (err) {
        this.showError(err);
      } finally {
        this._busy = false;
      }
    });
  }

  /** "Order N" on a row whose package size couldn't be compared. */
  async confirmQuantity(item: RecentItem): Promise<void> {
    await this.enqueue(async () => {
      this._busy = true;
      try {
        const response = await this.callService("confirm_quantity", { item_id: item.item_id, quantity: item.quantity });
        this.show(resultLine(response));
      } catch (err) {
        this.showError(err);
      } finally {
        this._busy = false;
      }
    });
  }

  /** "Order all not-in-pantry items": first tap asks, second tap orders. */
  async orderAllNotInPantry(): Promise<void> {
    if (!this._confirmBulk) {
      this._confirmBulk = true;
      window.clearTimeout(this.confirmTimer);
      this.confirmTimer = window.setTimeout(() => (this._confirmBulk = false), REMOVE_CONFIRM_MS);
      return;
    }
    this._confirmBulk = false;
    await this.enqueue(async () => {
      this._busy = true;
      try {
        this.show(bulkLine(await this.callService("order_not_in_pantry", {})));
      } catch (err) {
        this.showError(err);
      } finally {
        this._busy = false;
      }
    });
  }

  /** "Add more" / "Skip" on a Tandoor item that's already in the cart. */
  async alreadyInCart(item: RecentItem, decision: "add_more" | "skip"): Promise<void> {
    await this.enqueue(async () => {
      this._busy = true;
      try {
        const response = await this.callService("already_in_cart_decision", { item_id: item.item_id, decision });
        this.show(decisionLine(response, item.name));
      } catch (err) {
        this.showError(err);
      } finally {
        this._busy = false;
      }
    });
  }

  /** "Fix" button: walk every item that needs a product pick, one by one. */
  fixAll(): void {
    const queue = this.needsFix.map((i) => i.item_id);
    const total = queue.length;
    let index = 0;
    const next = () => {
      const current = new Map(this.needsFix.map((i) => [i.item_id, i]));
      while (queue.length && !current.has(queue[0])) {
        queue.shift(); // fixed elsewhere meanwhile
        index += 1;
      }
      const id = queue.shift();
      if (id === undefined) return;
      index += 1;
      const item = current.get(id)!;
      if (item.already_in_cart || item.status in PANTRY_MODES) {
        const dialog = this.openPantry(item, { index, total });
        dialog.onDone = (response) => {
          this.show(decisionLine(response, item.name));
          next();
        };
        dialog.onSkip = next;
        return;
      }
      const dialog = this.openFix(item, { index, total });
      dialog.onDone = (response, kind) => {
        this.show(kind === "remove" ? quantityLine(response) : resultLine(response));
        next();
      };
      dialog.onSkip = next;
    };
    next();
  }

  // ------------------------------------------------------------------
  // Rendering

  render() {
    if (!this._config || !this.hass) return nothing;
    const config = this._config;
    const stateObj = this.stateObj;
    const scanner = this.scannerKind;
    const rows = this.items.slice(0, config.rows ?? 10);
    return html`
      <ha-card .header=${config.title || undefined}>
        ${this.renderOrder()}
        <div class="controls">
          ${scanner
            ? html`<button
                class="scan"
                @click=${this.startScan}
                ?disabled=${this._scanning}
                aria-label="Scan a barcode"
              >
                <ha-icon icon="mdi:barcode-scan"></ha-icon><span>Scan</span>
              </button>`
            : nothing}
          ${this.renderFixButton()} ${this.renderBulkButton()}
          ${config.shortcut
            ? html`<a
                class="scan secondary"
                href=${`shortcuts://run-shortcut?name=${encodeURIComponent(config.shortcut)}`}
                aria-label="Run the iPhone Shortcut"
                ><ha-icon icon="mdi:apple-ios"></ha-icon><span>Shortcut</span></a
              >`
            : nothing}
          ${config.show_input
            ? html`<form
                class="add"
                @submit=${(e: Event) => {
                  e.preventDefault();
                  void this.submitText();
                }}
              >
                <input
                  type="text"
                  enterkeyhint="send"
                  autocomplete="off"
                  .value=${this._text}
                  @input=${(e: Event) => (this._text = (e.target as HTMLInputElement).value)}
                  placeholder="Barcode, name or link"
                  aria-label="Barcode, item name or Kroger link"
                />
                <button type="submit" ?disabled=${!this._text.trim() || this._busy} aria-label="Add">
                  <ha-icon icon="mdi:plus"></ha-icon>
                </button>
              </form>`
            : nothing}
        </div>
        ${this._line
          ? html`<div class="line ${this._line.tone}" role="status">${this._line.text}</div>`
          : nothing}
        ${!stateObj
          ? html`<div class="empty warn">
              Pick the Kroger Restock "Recently scanned" sensor in the card settings.
            </div>`
          : rows.length === 0
            ? html`<div class="empty">Nothing scanned yet.</div>`
            : html`<ul class="rows">
                ${rows.map((item) => this.renderRow(item))}
              </ul>`}
        ${this.renderConnections()}
      </ha-card>
    `;
  }

  /** Tandoor / Grocy status lines (only when set up). */
  private renderConnections() {
    const c = this.stateObj?.attributes?.connections;
    if (!c || (!c.tandoor?.configured && !c.grocy?.configured)) return nothing;
    const clock = (iso?: string | null) => {
      if (!iso) return "never";
      const d = new Date(iso);
      return Number.isNaN(d.getTime()) ? "never" : d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    };
    const lines: TemplateResult[] = [];
    if (c.tandoor?.configured) {
      const n = c.tandoor.last_counts;
      const counts = n ? ` · ${n.imported} new, ${n.in_pantry} in pantry, ${n.ordered} ordered, ${n.waiting} waiting` : "";
      lines.push(
        html`<div class=${c.tandoor.error ? "conn error" : "conn"}>
          Tandoor: ${c.tandoor.error ? `can't connect (${c.tandoor.error})` : `imported ${clock(c.tandoor.last_import)}${counts}`}
        </div>`,
      );
    }
    if (c.grocy?.configured) {
      lines.push(
        html`<div class=${c.grocy.error ? "conn error" : "conn"}>
          Pantry: ${c.grocy.error ? `Grocy didn't answer (${c.grocy.error})` : `checked ${clock(c.grocy.last_check)}`}
        </div>`,
      );
    }
    return html`<div class="connections">${lines}</div>`;
  }

  private renderBulkButton() {
    const count = this.notInPantryCount;
    if (!count) return nothing;
    return html`<button
      class="bulk ${this._confirmBulk ? "confirm" : ""}"
      @click=${this.orderAllNotInPantry}
      ?disabled=${this._busy}
      title="Order every item still waiting for a pantry link"
    >
      <ha-icon icon="mdi:cart-arrow-down"></ha-icon>
      <span>${this._confirmBulk ? `Order ${count} item${count === 1 ? "" : "s"}?` : `Order all not in pantry (${count})`}</span>
    </button>`;
  }

  private renderFixButton() {
    const count = this.needsFix.length;
    return html`<button
      class="fixall"
      @click=${this.fixAll}
      ?disabled=${count === 0}
      aria-label=${count ? `Fix ${count} item${count === 1 ? "" : "s"} that need a product picked` : "Nothing to fix"}
      title=${count ? "Pick the right product for items that need review" : "Nothing needs fixing"}
    >
      <ha-icon icon="mdi:auto-fix"></ha-icon><span>Fix</span>${count
        ? html`<span class="badge">${count > 99 ? "99+" : count}</span>`
        : nothing}
    </button>`;
  }

  private renderRow(item: RecentItem) {
    const actions = this._config.show_actions;
    const review = item.status === "needs_review" || item.status === "unmatched";
    const t = item.tandoor;
    const incart = item.already_in_cart;
    const waitingOnPantry = ["link_pantry", "check_pantry", "in_pantry"].includes(item.status);
    // A pantry product found automatically (or none at all) can be linked later.
    const canLink = !!t && (t.pantry_state === "not_in_pantry" || t.pantry_link === "auto");
    const pantryAction = item.status === "link_pantry" ? "Link" : item.status === "check_pantry" ? "Check" : "";
    const confirming = this._confirmRemove === item.item_id;
    const grouped = !!item.lines?.length;
    // An ingredient with several products is titled by the ingredient.
    const name = grouped
      ? t?.search || t?.food || item.name
      : [item.name, item.size ? `(${item.size})` : ""].filter(Boolean).join(" ");
    const outNow = item.status === "in_cart" && /out of stock/i.test(item.status_text ?? "");
    return html`<li class="row status-${item.status} ${outNow ? "out-now" : ""}">
      <div class="main">
        <div class="name">
          <span>${name}</span>${item.quantity > 1 && !grouped ? html`<span class="qty">×${item.quantity}</span>` : nothing}
        </div>
        ${grouped
          ? html`<ul class="lines">
              ${item.lines!.map(
                (l) => html`<li>
                  <span class="line-name">${l.name}</span>${l.size ? html` <span class="line-size">${l.size}</span>` : nothing}
                  <span class="line-qty">×${l.quantity}</span>
                </li>`,
              )}
            </ul>`
          : nothing}
        <div class="sub">
          ${item.status_text ?? item.status}${item.at ? html` · ${relativeTime(item.at)}` : nothing}
        </div>
        ${item.status === "unmatched" ? renderElsewhere(item.elsewhere, true) : nothing}
        ${t
          ? html`<div class="tandoor">
              <span class="chip">Tandoor</span>${t.note ? html`<span class="note">${t.note}</span>` : nothing}${t.checked
                ? html`<span class="checked">${t.checked}</span>`
                : nothing}
            </div>`
          : nothing}
        ${t && t.pantry && !waitingOnPantry
          ? html`<div class="pantry-line">
              <span class="pantry-text">${t.pantry}</span>${canLink
                ? html`<button class="link" @click=${() => this.openPantry(item, undefined, "link")}>Link</button>`
                : nothing}
            </div>`
          : nothing}
        ${t?.order
          ? html`<div class="order-line ${t.order_comparable === false ? "guess" : ""}">${t.order}</div>`
          : nothing}
        ${actions && item.status === "confirm_quantity"
          ? html`<div class="inline-actions">
              <button class="text" @click=${() => this.confirmQuantity(item)} ?disabled=${this._busy}>
                Order ${item.quantity}
              </button>
            </div>`
          : nothing}
        ${t?.kroger && waitingOnPantry
          ? html`<div class="recommended">
              <span class="label">Recommended:</span> ${t.kroger.name}${t.kroger.reason
                ? html` <span class="reason">· ${t.kroger.reason}</span>`
                : nothing}
            </div>`
          : nothing}
        ${incart
          ? html`<div class="incart">
              <span class="chip">Tandoor</span><span class="incart-text">${incart.text}</span>${incart.note
                ? html`<span class="note">${incart.note}</span>`
                : nothing}
            </div>`
          : nothing}
        ${actions && incart
          ? html`<div class="inline-actions">
              <button class="text" @click=${() => this.alreadyInCart(item, "add_more")} ?disabled=${this._busy}>
                Add more
              </button>
              <button class="text" @click=${() => this.alreadyInCart(item, "skip")} ?disabled=${this._busy}>
                Skip
              </button>
            </div>`
          : nothing}
        ${actions && item.status === "in_pantry"
          ? html`<div class="inline-actions">
              <button class="text" @click=${() => this.pantryDecision(item, "have_it")} ?disabled=${this._busy}>
                Have it
              </button>
              <button class="text" @click=${() => this.pantryDecision(item, "order")} ?disabled=${this._busy}>
                Order anyway
              </button>
            </div>`
          : nothing}
      </div>
      ${actions
        ? html`<div class="actions">
            ${item.can_undo
              ? html`<button class="text" @click=${() => this.undo(item)} ?disabled=${this._busy}>
                  Undo +${item.added ?? 1}
                </button>`
              : nothing}
            ${review
              ? html`<button class="text" @click=${() => this.openFix(item)}>
                  ${item.status === "needs_review" && t ? "Choose" : "Fix"}
                </button>`
              : nothing}
            ${pantryAction
              ? html`<button class="text" @click=${() => this.openPantry(item)}>${pantryAction}</button>`
              : nothing}

            <button
              class="icon ${confirming ? "confirm" : ""}"
              @click=${() => this.setQuantity(item, item.quantity - 1)}
              ?disabled=${this._busy}
              aria-label=${item.quantity > 1 ? `One less ${item.name}` : `Remove ${item.name}`}
            >
              ${confirming
                ? html`<span>Remove?</span>`
                : html`<ha-icon icon=${item.quantity > 1 ? "mdi:minus" : "mdi:delete-outline"}></ha-icon>`}
            </button>
            <button
              class="icon"
              @click=${() => this.setQuantity(item, item.quantity + 1)}
              ?disabled=${this._busy || item.quantity >= 99}
              aria-label=${`One more ${item.name}`}
            >
              <ha-icon icon="mdi:plus"></ha-icon>
            </button>
          </div>`
        : nothing}
    </li>`;
  }

  static styles = [
    elsewhereStyles,
    css`
    ha-card {
      overflow: hidden;
    }
    .order {
      padding: 12px 16px 4px;
      border-bottom: 1px solid var(--divider-color);
    }
    .order-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
    }
    .order-title {
      display: flex;
      flex-direction: column;
      min-width: 0;
      font-weight: 500;
    }
    .order-detail {
      font-weight: 400;
      font-size: 0.875em;
      color: var(--secondary-text-color);
    }
    .unload {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      flex-shrink: 0;
      min-height: 44px;
      padding: 0 8px 0 12px;
      border-radius: 22px;
      border: 1px solid var(--divider-color);
      background: none;
      color: var(--primary-text-color);
      font: inherit;
      cursor: pointer;
    }
    .unload .knob {
      width: 36px;
      height: 22px;
      border-radius: 11px;
      background: var(--disabled-color, #bdbdbd);
      position: relative;
      transition: background 0.15s;
    }
    .unload .knob::after {
      content: "";
      position: absolute;
      top: 3px;
      left: 3px;
      width: 16px;
      height: 16px;
      border-radius: 50%;
      background: #fff;
      transition: transform 0.15s;
    }
    .unload.on {
      border-color: var(--primary-color);
    }
    .unload.on .knob {
      background: var(--primary-color);
    }
    .unload.on .knob::after {
      transform: translateX(14px);
    }
    .unload:disabled {
      opacity: 0.5;
      cursor: default;
    }
    .flow {
      list-style: none;
      display: flex;
      margin: 12px 0 8px;
      padding: 0;
    }
    .flow li {
      flex: 1;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 4px;
      position: relative;
      min-width: 0;
      font-size: 0.75em;
      color: var(--secondary-text-color);
      text-align: center;
    }
    .flow li::before {
      content: "";
      position: absolute;
      top: 6px;
      right: 50%;
      width: 100%;
      height: 2px;
      background: var(--divider-color);
    }
    .flow li:first-child::before {
      display: none;
    }
    .flow li.done::before,
    .flow li.current::before {
      background: var(--primary-color);
    }
    .flow .dot {
      width: 14px;
      height: 14px;
      border-radius: 50%;
      border: 2px solid var(--divider-color);
      background: var(--card-background-color, #fff);
      box-sizing: border-box;
      position: relative;
    }
    .flow li.done .dot {
      background: var(--primary-color);
      border-color: var(--primary-color);
    }
    .flow li.current .dot {
      border-color: var(--primary-color);
      box-shadow: 0 0 0 3px color-mix(in srgb, var(--primary-color) 25%, transparent);
    }
    .flow li.current {
      color: var(--primary-text-color);
      font-weight: 500;
    }
    .flow .label {
      overflow-wrap: anywhere;
    }
    .controls {
      display: flex;
      gap: 8px;
      padding: 12px 12px 4px;
      flex-wrap: wrap;
    }
    button,
    input,
    a.scan {
      font: inherit;
      color: inherit;
    }
    .scan {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      min-height: 44px;
      padding: 0 16px;
      border: none;
      border-radius: 22px;
      background: var(--primary-color);
      color: var(--text-primary-color, #fff);
      font-weight: 500;
      cursor: pointer;
      text-decoration: none;
    }
    .scan.secondary {
      background: transparent;
      color: var(--primary-color);
      border: 1px solid var(--primary-color);
    }
    .scan:disabled {
      opacity: 0.6;
    }
    .fixall {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      min-height: 44px;
      padding: 0 14px;
      border-radius: 22px;
      border: 1px solid var(--warning-color, #ffa600);
      background: transparent;
      color: var(--warning-color, #ffa600);
      font-weight: 500;
      cursor: pointer;
    }
    .fixall .badge {
      min-width: 22px;
      height: 22px;
      padding: 0 6px;
      box-sizing: border-box;
      border-radius: 11px;
      background: var(--warning-color, #ffa600);
      color: #fff;
      font-size: 13px;
      line-height: 22px;
      text-align: center;
    }
    .fixall:disabled {
      border-color: var(--divider-color);
      color: var(--disabled-text-color, #bdbdbd);
      cursor: default;
    }
    form.add {
      flex: 1 1 200px;
      display: flex;
      min-width: 0;
      border: 1px solid var(--divider-color);
      border-radius: 22px;
      overflow: hidden;
      background: var(--card-background-color);
    }
    form.add input {
      flex: 1;
      min-width: 0;
      border: none;
      background: transparent;
      padding: 0 14px;
      min-height: 42px;
      font-size: 16px; /* no zoom on iOS */
      outline: none;
    }
    form.add button {
      border: none;
      background: transparent;
      color: var(--primary-color);
      width: 44px;
      cursor: pointer;
    }
    form.add button:disabled {
      color: var(--disabled-text-color);
    }
    .line {
      margin: 8px 12px 0;
      padding: 8px 12px;
      border-radius: 8px;
      border-left: 4px solid var(--info-color, #039be5);
      background: var(--secondary-background-color);
      font-size: 14px;
      line-height: 1.35;
      overflow-wrap: anywhere;
    }
    .line.success {
      border-left-color: var(--success-color, #43a047);
    }
    .line.warning {
      border-left-color: var(--warning-color, #ffa600);
    }
    .line.error {
      border-left-color: var(--error-color, #db4437);
    }
    .empty {
      padding: 16px 12px 20px;
      color: var(--secondary-text-color);
    }
    .empty.warn {
      color: var(--warning-color, #ffa600);
    }
    ul.rows {
      list-style: none;
      margin: 8px 0 4px;
      padding: 0;
    }
    li.row {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 8px 12px;
      border-top: 1px solid var(--divider-color);
    }
    li.row:first-child {
      border-top: none;
    }
    .main {
      flex: 1;
      min-width: 0;
    }
    .name {
      display: flex;
      gap: 6px;
      align-items: baseline;
      font-size: 15px;
      line-height: 1.3;
    }
    .name span:first-child {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .qty {
      flex: none;
      font-weight: 600;
      color: var(--primary-color);
    }
    .sub {
      font-size: 12.5px;
      color: var(--secondary-text-color);
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    ul.lines {
      list-style: none;
      margin: 2px 0 0;
      padding: 0 0 0 10px;
      border-left: 2px solid var(--divider-color);
      font-size: 13px;
    }
    ul.lines .line-size {
      color: var(--secondary-text-color);
    }
    ul.lines .line-qty {
      margin-left: 6px;
      font-weight: 500;
    }
    .order-line {
      margin-top: 2px;
      font-size: 13px;
      color: var(--primary-text-color);
    }
    .order-line.guess {
      color: var(--warning-color, #ffa600);
    }
    .pantry-line,
    .recommended {
      display: flex;
      flex-wrap: wrap;
      align-items: baseline;
      gap: 6px;
      margin-top: 2px;
      font-size: 13px;
      color: var(--secondary-text-color);
    }
    .recommended .label {
      color: var(--primary-color);
      font-weight: 500;
    }
    .pantry-line button.link {
      border: none;
      background: transparent;
      color: var(--primary-color);
      font: inherit;
      font-weight: 500;
      padding: 0 4px;
      cursor: pointer;
    }
    .bulk {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      min-height: 40px;
      padding: 0 14px;
      border-radius: 20px;
      border: 1px solid var(--primary-color);
      background: transparent;
      color: var(--primary-color);
      font: inherit;
      font-weight: 500;
      cursor: pointer;
    }
    .bulk.confirm {
      background: var(--primary-color);
      color: var(--text-primary-color, #fff);
    }
    .incart {
      display: flex;
      flex-wrap: wrap;
      align-items: baseline;
      gap: 6px;
      margin-top: 2px;
      font-size: 13px;
      color: var(--warning-color, #ffa600);
    }
    .incart .chip {
      font-size: 11px;
      padding: 0 6px;
      border-radius: 8px;
      background: var(--secondary-background-color, #f5f5f5);
      color: var(--secondary-text-color);
    }
    .incart .note {
      color: var(--secondary-text-color);
    }
    .tandoor {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      align-items: center;
      margin-top: 2px;
      font-size: 12.5px;
      color: var(--secondary-text-color);
    }
    .tandoor .chip {
      font-size: 11px;
      font-weight: 600;
      padding: 0 6px;
      border-radius: 6px;
      border: 1px solid var(--divider-color);
      color: var(--primary-text-color);
    }
    .tandoor .note {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      max-width: 100%;
    }
    .inline-actions {
      display: flex;
      gap: 4px;
      margin: 2px 0 0 -8px;
    }
    .inline-actions button {
      border: none;
      background: transparent;
      color: var(--primary-color);
      font-weight: 500;
      min-height: 36px;
      padding: 0 8px;
      border-radius: 18px;
      cursor: pointer;
    }
    .connections {
      padding: 6px 12px 10px;
      border-top: 1px solid var(--divider-color);
      font-size: 12px;
      color: var(--secondary-text-color);
    }
    .connections .error {
      color: var(--error-color, #db4437);
    }
    .status-in_pantry .sub {
      color: var(--success-color, #43a047);
    }
    .status-check_pantry .sub,
    .status-link_pantry .sub,
    .out-now .sub,
    .status-needs_review .sub,
    .status-unmatched .sub,
    .status-check_cart .sub {
      color: var(--warning-color, #ffa600);
    }
    .actions {
      flex: none;
      display: flex;
      align-items: center;
      gap: 2px;
    }
    .actions button {
      border: none;
      background: transparent;
      cursor: pointer;
      min-height: 40px;
      border-radius: 20px;
      color: var(--secondary-text-color);
    }
    .actions button.icon {
      min-width: 40px;
    }
    .actions button.text {
      color: var(--primary-color);
      font-weight: 500;
      padding: 0 8px;
    }
    .actions button.confirm {
      color: var(--error-color, #db4437);
      font-weight: 600;
      padding: 0 8px;
    }
    .actions button:disabled {
      opacity: 0.5;
    }
  `,
  ];
}

/** The first "Recently scanned" sensor of this integration. */
export function findRecentSensor(hass: any): string | undefined {
  if (!hass?.states) return undefined;
  return Object.keys(hass.states).find((id) => {
    const attrs = hass.states[id]?.attributes;
    return id.startsWith("sensor.") && Array.isArray(attrs?.items) && "todo_entity_id" in (attrs ?? {});
  });
}
