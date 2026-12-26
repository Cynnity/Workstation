// Builds public/prices/riftbound.json, the list of Riftbound cards with prices.
//
// TCGCSV republishes TCGplayer's prices once a day and asks apps to download
// them on a schedule instead of from each visitor's browser, so the Pages
// workflow runs this once a day.
import { mkdir, writeFile } from "node:fs/promises";

const SOURCE = "https://tcgcsv.com/tcgplayer/89";
const LIVE = "https://cynnity.github.io/Workstation/prices/riftbound.json";
const OUT = new URL("../public/prices/riftbound.json", import.meta.url);
/** Raise it when the file's format changes, to rebuild it right away */
const VERSION = 2;
const pause = (ms) => new Promise((done) => setTimeout(done, ms));

async function get(url) {
  const res = await fetch(url, {
    headers: { "User-Agent": "CynnityWorkstation/1.0" },
    signal: AbortSignal.timeout(20_000),
  });
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  return res;
}

async function getResults(url) {
  await pause(150);
  return (await (await get(url)).json()).results;
}

async function build(updated) {
  const groups = await getResults(`${SOURCE}/groups`);
  groups.sort((a, b) => b.publishedOn.localeCompare(a.publishedOn));
  const cards = [];
  for (const group of groups) {
    const products = await getResults(`${SOURCE}/${group.groupId}/products`);
    const prices = await getResults(`${SOURCE}/${group.groupId}/prices`);
    const byProduct = new Map();
    for (const p of prices) {
      const usd = p.marketPrice ?? p.midPrice ?? p.lowPrice;
      const entry = byProduct.get(p.productId) ?? {};
      entry[p.subTypeName.toLowerCase()] = usd;
      byProduct.set(p.productId, entry);
    }
    for (const product of products) {
      const field = (name) =>
        product.extendedData.find((e) => e.name === name)?.value ?? "";
      const number = field("Number");
      if (!number) continue; // Booster packs and other sealed products
      cards.push({
        id: String(product.productId),
        name: product.name,
        set: group.name,
        code: group.abbreviation,
        number,
        rarity: field("Rarity"),
        usd: byProduct.get(product.productId) ?? {},
      });
    }
  }
  if (cards.length < 500) throw new Error(`Only ${cards.length} cards found`);
  return { version: VERSION, updated, cards };
}

const live = await get(LIVE)
  .then((res) => res.json())
  .catch(() => null);

let result = live;
try {
  const updated = (await (await get("https://tcgcsv.com/last-updated.txt")).text()).trim();
  if (live?.updated !== updated || live.version !== VERSION) result = await build(updated);
} catch (err) {
  console.warn("Prices could not be refreshed, keeping the last ones:", err.message);
}

if (result) {
  await mkdir(new URL(".", OUT), { recursive: true });
  await writeFile(OUT, JSON.stringify(result));
  console.log(`${result.cards.length} Riftbound cards, prices from ${result.updated}`);
} else {
  console.warn("No Riftbound prices available");
}
