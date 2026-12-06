import { beforeEach, describe, expect, it } from "vitest";
import "../src/index";
import type { KrogerRestockCard, RecentItem } from "../src/card";
import { elsewhereLine, linkTitle, type Elsewhere } from "../src/elsewhere";
import type { RestockFixDialog } from "../src/fix-dialog";

const SENSOR = "sensor.kroger_restock_recently_scanned";

const named: Elsewhere = {
  upc: "049000028911",
  name: "Diet Coke Soda Soft Drink, 12 fl oz, 12 Pack",
  source: "UPCitemdb",
  carried: ["target", "walmart", "amazon"],
  stores: [
    { store: "target", label: "Target", kind: "search", query: "barcode", carried: true, url: "https://www.target.com/s?searchTerm=049000028911" },
    { store: "walmart", label: "Walmart", kind: "search", query: "name", carried: true, url: "https://www.walmart.com/search?q=Diet+Coke" },
    { store: "amazon", label: "Amazon", kind: "product", carried: true, url: "https://www.amazon.com/dp/B00HZYDYYI" },
    { store: "cvs", label: "CVS", kind: "search", query: "barcode", carried: false, url: "https://www.cvs.com/search?searchTerm=049000028911" },
    { store: "walgreens", label: "Walgreens", kind: "search", query: "name", carried: false, url: "https://www.walgreens.com/search/results.jsp?Ntt=Diet+Coke" },
  ],
};

function row(overrides: Partial<RecentItem>): RecentItem {
  return {
    item_id: "a",
    name: named.name!,
    quantity: 1,
    status: "unmatched",
    status_text: "Not found in the Kroger catalog · tap Fix in the scanner card (other stores listed there)",
    at: new Date().toISOString(),
    result: "unmatched",
    elsewhere: named,
    ...overrides,
  };
}

async function mount(items: RecentItem[]): Promise<KrogerRestockCard> {
  const card = document.createElement("kroger-restock-card") as KrogerRestockCard;
  card.setConfig({ type: "custom:kroger-restock-card", entity: SENSOR });
  card.hass = {
    states: { [SENSOR]: { state: "x", attributes: { items, config_entry_id: "e1" } } },
    auth: {},
    connection: { sendMessagePromise: async () => ({ response: {} }) },
  } as any;
  document.body.appendChild(card);
  await card.updateComplete;
  return card;
}

beforeEach(() => {
  document.body.innerHTML = "";
});

describe("other stores", () => {
  it("describes what was found", () => {
    expect(elsewhereLine(named)).toBe(
      "Not at Kroger. Found as “Diet Coke Soda Soft Drink, 12 fl oz, 12 Pack”, sold at Target, Walmart and Amazon.",
    );
    const unknownStores = { ...named, carried: null, stores: named.stores.map((s) => ({ ...s, carried: null })) };
    expect(elsewhereLine(unknownStores)).toBe("Not at Kroger. Found as “Diet Coke Soda Soft Drink, 12 fl oz, 12 Pack” (UPCitemdb).");
    expect(elsewhereLine({ ...unknownStores, name: null })).toContain("isn't in the free product databases");
    expect(linkTitle(named.stores[0])).toBe("Search Target for the barcode (sells this item)");
    expect(linkTitle(named.stores[1])).toBe("Search Walmart for the product name (sells this item)");
    expect(linkTitle(named.stores[2])).toBe("Open the product page on Amazon (sells this item)");
    expect(linkTitle(named.stores[3])).toBe("Search CVS for the barcode (not known to sell it)");
    expect(linkTitle(unknownStores.stores[0])).toBe("Search Target for the barcode");
  });

  it("shows store links on an unmatched row, opening in a new tab", async () => {
    const card = await mount([row({})]);
    const links = [...card.shadowRoot!.querySelectorAll("a.store")] as HTMLAnchorElement[];
    expect(links.map((a) => a.textContent!.trim())).toEqual(["Target", "Walmart", "Amazon", "CVS", "Walgreens"]);
    expect(links[2].getAttribute("href")).toBe("https://www.amazon.com/dp/B00HZYDYYI");
    expect(links[2].classList.contains("product")).toBe(true);
    expect(links[0].classList.contains("search")).toBe(true);
    expect(links.every((a) => a.target === "_blank" && a.rel === "noopener noreferrer")).toBe(true);
    // Stores that sell it are lit; the rest are dimmed, not hidden.
    expect(links.map((a) => (a.classList.contains("carried") ? "lit" : a.classList.contains("dim") ? "dim" : "-"))).toEqual([
      "lit",
      "lit",
      "lit",
      "dim",
      "dim",
    ]);
  });

  it("neither lights nor dims without store data", async () => {
    const card = await mount([row({ elsewhere: { ...named, carried: null, stores: named.stores.map((s) => ({ ...s, carried: null })) } })]);
    const links = [...card.shadowRoot!.querySelectorAll("a.store")];
    expect(links.some((a) => a.classList.contains("carried") || a.classList.contains("dim"))).toBe(false);
  });

  it("shows nothing for matched rows", async () => {
    const card = await mount([row({ status: "in_cart", elsewhere: null })]);
    expect(card.shadowRoot!.querySelector(".elsewhere")).toBeNull();
  });

  it("shows the found name and links in the Fix pop-up", async () => {
    const dialog = document.createElement("kroger-restock-fix") as RestockFixDialog;
    dialog.item = { item_id: "a", name: named.name!, status: "unmatched", quantity: 1, elsewhere: named };
    dialog.callService = async () => ({}) as any;
    document.body.appendChild(dialog);
    await dialog.updateComplete;
    const root = dialog.shadowRoot!;
    expect(root.querySelector(".elsewhere-line")?.textContent).toContain("Found as “Diet Coke");
    expect(root.querySelectorAll("a.store")).toHaveLength(5);
    expect(root.querySelector(".legend")?.textContent).toContain("product page");
    expect(root.querySelector(".legend")?.textContent).toContain("stores sell this item (not live stock)");
    // The search starts from the found name.
    expect((root.querySelector("input") as HTMLInputElement).value).toBe(named.name);
  });
});
