// Other stores for a barcode that isn't in the Kroger catalog: the product's
// name (from free barcode databases, when found) and one link per store.
// A link is the product's own page ("product") or the store's search
// ("search"); the chip's icon says which. Stores known to sell this exact
// barcode are lit and listed first; the rest are dimmed (not hidden: the
// store data is often incomplete). It isn't live stock.

import { css, html, nothing } from "lit";

export interface StoreLink {
  store: string;
  label: string;
  kind: "product" | "search";
  /** What a search looks for: the barcode or the product's name. */
  query?: "barcode" | "name";
  url: string;
  /** True: known to sell this barcode. False: not listed. Null: no store data. */
  carried?: boolean | null;
}

export interface Elsewhere {
  upc: string;
  /** The product's name, or null when no database knew the barcode. */
  name?: string | null;
  size?: string | null;
  /** Where the name came from, e.g. "Open Food Facts". */
  source?: string | null;
  /** Store keys known to sell it; null when there's no store data. */
  carried?: string[] | null;
  stores: StoreLink[];
}

/** One line saying what was found and what the links do. */
function list(labels: string[]): string {
  return labels.length < 3 ? labels.join(" and ") : `${labels.slice(0, -1).join(", ")} and ${labels.at(-1)}`;
}

/** Labels of the stores known to sell it, in the order shown. */
export function carriedLabels(e: Elsewhere): string[] {
  return e.stores.filter((s) => s.carried).map((s) => s.label);
}

export function elsewhereLine(e: Elsewhere): string {
  const sold = carriedLabels(e);
  if (e.name && sold.length) return `Not at Kroger. Found as “${e.name}”, sold at ${list(sold)}.`;
  if (e.name) return `Not at Kroger. Found as “${e.name}”${e.source ? ` (${e.source})` : ""}.`;
  return "Not at Kroger, and the barcode isn't in the free product databases.";
}

export function linkTitle(link: StoreLink): string {
  const base =
    link.kind === "product"
      ? `Open the product page on ${link.label}`
      : `Search ${link.label} for the ${link.query === "name" ? "product name" : "barcode"}`;
  if (link.carried === true) return `${base} (sells this item)`;
  if (link.carried === false) return `${base} (not known to sell it)`;
  return base;
}

function carriedClass(link: StoreLink): string {
  return link.carried === true ? "carried" : link.carried === false ? "dim" : "";
}

export function renderElsewhere(e: Elsewhere | null | undefined, compact = false) {
  if (!e || !e.stores?.length) return nothing;
  return html`<div class="elsewhere ${compact ? "compact" : ""}">
    ${compact ? nothing : html`<div class="elsewhere-line">${elsewhereLine(e)}</div>`}
    <div class="stores" role="list" aria-label="Other stores">
      ${e.stores.map(
        (s) => html`<a
          class="store ${s.kind} ${carriedClass(s)}"
          role="listitem"
          href=${s.url}
          target="_blank"
          rel="noopener noreferrer"
          title=${linkTitle(s)}
          aria-label=${linkTitle(s)}
          @click=${(ev: Event) => ev.stopPropagation()}
        >
          <ha-icon icon=${s.kind === "product" ? "mdi:open-in-new" : "mdi:magnify"}></ha-icon>${s.label}
        </a>`,
      )}
    </div>
    ${compact
      ? nothing
      : html`<div class="legend">
          ${e.stores.some((s) => s.carried != null)
            ? html`<span class="key-carried">Highlighted</span> stores sell this item (not live stock) ·`
            : nothing}
          <ha-icon icon="mdi:open-in-new"></ha-icon> product page ·
          <ha-icon icon="mdi:magnify"></ha-icon> store search, so check it's the same item
        </div>`}
  </div>`;
}

export const elsewhereStyles = css`
  .elsewhere {
    margin-top: 6px;
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .elsewhere-line {
    font-size: 13px;
    color: var(--secondary-text-color);
  }
  .stores {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }
  .store {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    min-height: 32px;
    padding: 0 10px;
    border-radius: 16px;
    border: 1px solid var(--divider-color, #e0e0e0);
    color: var(--primary-color);
    background: var(--card-background-color, #fff);
    font-size: 13px;
    font-weight: 500;
    text-decoration: none;
    white-space: nowrap;
  }
  .store.carried {
    border-color: var(--primary-color);
    background: rgba(var(--rgb-primary-color, 3, 169, 244), 0.14);
    font-weight: 600;
  }
  .store.dim {
    color: var(--secondary-text-color);
    opacity: 0.7;
  }
  .key-carried {
    color: var(--primary-color);
    font-weight: 600;
  }
  .store:hover,
  .store:focus-visible {
    background: var(--secondary-background-color, #f5f5f5);
  }
  .store ha-icon {
    --mdc-icon-size: 16px;
  }
  .compact .stores {
    gap: 4px;
  }
  .compact .store {
    min-height: 28px;
    padding: 0 8px;
    font-size: 12px;
    gap: 3px;
  }
  .compact .store ha-icon {
    --mdc-icon-size: 14px;
  }
  .legend {
    font-size: 11px;
    color: var(--secondary-text-color);
  }
  .legend ha-icon {
    --mdc-icon-size: 12px;
    vertical-align: -1px;
  }
`;
