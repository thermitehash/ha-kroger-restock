// Other stores for a barcode that isn't in the Kroger catalog: the product's
// name (from free barcode databases, when found) and one link per store.
// A link is the product's own page ("product") or the store's search
// ("search"); the chip's icon says which.

import { css, html, nothing } from "lit";

export interface StoreLink {
  store: string;
  label: string;
  kind: "product" | "search";
  /** What a search looks for: the barcode or the product's name. */
  query?: "barcode" | "name";
  url: string;
}

export interface Elsewhere {
  upc: string;
  /** The product's name, or null when no database knew the barcode. */
  name?: string | null;
  size?: string | null;
  /** Where the name came from, e.g. "Open Food Facts". */
  source?: string | null;
  stores: StoreLink[];
}

/** One line saying what was found and what the links do. */
export function elsewhereLine(e: Elsewhere): string {
  if (e.name) return `Not at Kroger. Found as “${e.name}”${e.source ? ` (${e.source})` : ""}.`;
  return "Not at Kroger, and the barcode isn't in the free product databases.";
}

export function linkTitle(link: StoreLink): string {
  if (link.kind === "product") return `Open the product page on ${link.label}`;
  return `Search ${link.label} for the ${link.query === "name" ? "product name" : "barcode"}`;
}

export function renderElsewhere(e: Elsewhere | null | undefined, compact = false) {
  if (!e || !e.stores?.length) return nothing;
  return html`<div class="elsewhere ${compact ? "compact" : ""}">
    ${compact ? nothing : html`<div class="elsewhere-line">${elsewhereLine(e)}</div>`}
    <div class="stores" role="list" aria-label="Other stores">
      ${e.stores.map(
        (s) => html`<a
          class="store ${s.kind}"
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
