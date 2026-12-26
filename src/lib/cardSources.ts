import { matchesQuery, nameWord, numberWords, plain, trimNumber } from "@/lib/cards";
import { FALLBACK_RATES_USD } from "@/lib/currency";
import { refreshFxIfStale } from "@/lib/liveApis";
import type { CardGame, CardQuote, CardRef } from "@/types/cards";

const TCGDEX = "https://api.tcgdex.net/v2/en";
const SCRYFALL = "https://api.scryfall.com";
/** Built once a day by scripts/riftbound-prices.mjs */
const RIFTBOUND = import.meta.env.DEV
  ? "/prices/riftbound.json"
  : "https://cynnity.github.io/Workstation/prices/riftbound.json";

const MAX_RESULTS = 80;

class NotFound extends Error {}

async function getJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { signal: AbortSignal.timeout(15_000), ...init });
  if (res.status === 404) throw new NotFound(url);
  if (!res.ok) throw new Error(`${new URL(url, location.href).host}: ${res.status}`);
  return (await res.json()) as T;
}

/** Remembers a download until it fails or gets old. */
function cached<T>(load: () => Promise<T>, maxAgeMs: number): () => Promise<T> {
  let at = 0;
  let current: Promise<T> | null = null;
  return () => {
    if (!current || Date.now() - at > maxAgeMs) {
      at = Date.now();
      current = load();
      current.catch(() => (current = null));
    }
    return current;
  };
}

const tcgplayerImage = (productId: number | string, size: string) =>
  `https://tcgplayer-cdn.tcgplayer.com/product/${productId}_${size}.jpg`;

// ======================= POKÉMON (TCGdex) =======================

interface TcgdexPrice {
  productId?: number;
  marketPrice?: number | null;
  midPrice?: number | null;
  lowPrice?: number | null;
}
interface TcgdexPricing {
  tcgplayer?: Record<string, TcgdexPrice | string> | null;
  cardmarket?: Record<string, number | string | null> | null;
}
export interface TcgdexCard {
  id: string;
  localId: string;
  name: string;
  image?: string | null;
  rarity?: string;
  set: { id: string; name: string; cardCount?: { official?: number } };
  variants?: Record<string, boolean>;
  pricing?: TcgdexPricing | null;
  variants_detailed?: { pricing?: TcgdexPricing | null }[];
}

const pokemonSets = cached(async () => {
  const [sets, pocket] = await Promise.all([
    getJson<{ id: string; name: string; cardCount: { official: number } }[]>(
      `${TCGDEX}/sets`,
    ),
    // Cards from the phone game Pokémon TCG Pocket can't be collected on paper
    getJson<{ sets: { id: string }[] }>(`${TCGDEX}/series/tcgp`),
  ]);
  const digital = new Set(pocket.sets.map((s) => s.id));
  return new Map(
    sets.map((set, age) => [set.id, { ...set, age, digital: digital.has(set.id) }]),
  );
}, 24 * 3_600_000);

async function searchPokemon(query: string): Promise<CardRef[]> {
  const name = nameWord(query);
  const byName = name ? await findPokemon({ name }, query) : [];
  const numbers = numberWords(query);
  if (byName.length > 0 || numbers.length === 0) return byName;
  // The code printed on newer cards, as in "MEW 025"
  const code = query.trim().split(/\s+/).find((w) => /^[a-z]{3}$/i.test(w));
  if (code) {
    const inSets = await Promise.all(
      (await findSets("pokemon", code)).map((id) => pokemonSetCards(id)),
    );
    const cards = inSets
      .flat()
      .filter((c) => numbers.some((n) => trimNumber(n) === trimNumber(c.number)));
    if (cards.length > 0) return cards;
  }
  // Only a number, or a set and a number. Sets write 4 as "4", "04" or "004".
  const spellings = numbers.flatMap((number) => {
    const [, prefix, digits, suffix] = /^(\D*)0*(\d+)(.*)$/.exec(number)!;
    return [1, 2, 3].map((length) => prefix + digits.padStart(length, "0") + suffix);
  });
  // The list needs two values or more to compare exactly
  return findPokemon({ localId: `eq:${spellings.join("|")}` }, query);
}

async function findPokemon(
  filter: Record<string, string>,
  query: string,
): Promise<CardRef[]> {
  const [found, sets] = await Promise.all([
    getJson<Omit<TcgdexCard, "set">[]>(
      `${TCGDEX}/cards?${new URLSearchParams(filter)}`,
    ),
    pokemonSets(),
  ]);
  return found
    .flatMap((card) => {
      const set = sets.get(card.id.slice(0, -(card.localId.length + 1)));
      if (!set || set.digital) return [];
      return { ...toPokemonRef({ ...card, set }), age: set.age };
    })
    .filter((card) => matchesQuery(card, query))
    // Promos have no set size, so "4/102" can't be one
    .filter((card) => !query.includes("/") || card.number.includes("/"))
    .sort((a, b) => b.age - a.age)
    .map(({ age: _, ...card }) => card);
}

function toPokemonRef(card: TcgdexCard): CardRef {
  const official = card.set.cardCount?.official;
  return {
    game: "pokemon",
    cardId: card.id,
    name: card.name,
    setName: card.set.name,
    number: official ? `${card.localId}/${official}` : card.localId,
    rarity: card.rarity && card.rarity !== "None" ? card.rarity : "",
    image: card.image ? `${card.image}/low.webp` : undefined,
    imageLarge: card.image ? `${card.image}/high.webp` : undefined,
  };
}

export function toPokemonQuote(card: TcgdexCard, eurPerUsd: number): CardQuote {
  const usd: Record<string, number> = {};
  let productId: number | undefined;
  for (const pricing of [
    card.pricing,
    ...(card.variants_detailed ?? []).map((v) => v.pricing),
  ]) {
    for (const [finish, price] of Object.entries(pricing?.tcgplayer ?? {})) {
      if (typeof price !== "object" || price === null) continue;
      productId ??= price.productId;
      const value = price.marketPrice ?? price.midPrice ?? price.lowPrice;
      if (value) usd[finish] ??= value;
    }
  }

  const priced = Object.keys(usd);
  const has = (text: string) => priced.some((f) => f.includes(text));
  const { normal, holo, reverse, firstEdition } = card.variants ?? {};
  const finishes = [
    ...new Set([
      ...priced,
      ...(normal && !has("unlimited") ? ["normal"] : []),
      ...(holo && !has("unlimited") ? ["holofoil"] : []),
      ...(reverse ? ["reverse-holofoil"] : []),
      ...(firstEdition && !has("1st-edition") ? ["1st-edition"] : []),
    ]),
  ];
  if (finishes.length === 0) finishes.push("normal");
  // The first one is preselected, so start with the most common
  const rank = (finish: string) =>
    finish.startsWith("1st") ? 4 : { normal: 0, holofoil: 1 }[finish] ?? (/reverse/.test(finish) ? 3 : 2);
  finishes.sort((a, b) => rank(a) - rank(b));

  let approx = false;
  if (priced.length === 0) {
    const market = card.pricing?.cardmarket;
    const eur = Number(market?.trend || market?.avg30 || market?.avg);
    if (eur > 0) {
      usd[finishes[0]] = Math.round((eur / eurPerUsd) * 100) / 100;
      approx = true;
    }
  }

  const ref = toPokemonRef(card);
  if (!ref.image && productId) {
    ref.image = tcgplayerImage(productId, "200w");
    ref.imageLarge = tcgplayerImage(productId, "in_1000x1000");
  }
  return { card: ref, finishes, usd, ...(approx && { approx }) };
}

async function quotePokemon(cardId: string): Promise<CardQuote> {
  const [card, fx] = await Promise.all([
    getJson<TcgdexCard>(`${TCGDEX}/cards/${encodeURIComponent(cardId)}`),
    refreshFxIfStale(),
  ]);
  return toPokemonQuote(card, fx?.rates.EUR ?? FALLBACK_RATES_USD.EUR);
}

// ======================= MAGIC (Scryfall) =======================

interface ScryfallImages {
  small: string;
  normal: string;
}
export interface ScryfallCard {
  id: string;
  set?: string;
  name: string;
  set_name: string;
  collector_number: string;
  rarity: string;
  finishes: string[];
  prices: Record<string, string | null>;
  image_uris?: ScryfallImages;
  card_faces?: { image_uris?: ScryfallImages }[];
}

export function toMagicQuote(card: ScryfallCard): CardQuote {
  const images = card.image_uris ?? card.card_faces?.[0]?.image_uris;
  const finishes = card.finishes.map((f) => (f === "nonfoil" ? "normal" : f));
  const usd: Record<string, number> = {};
  for (const finish of finishes) {
    const price = Number(card.prices[finish === "normal" ? "usd" : `usd_${finish}`]);
    if (price > 0) usd[finish] = price;
  }
  return {
    card: {
      game: "magic",
      cardId: card.id,
      name: card.name,
      setName: card.set_name,
      number: card.collector_number,
      rarity: card.rarity,
      image: images?.small,
      imageLarge: images?.normal,
    },
    finishes,
    usd,
  };
}

async function searchMagic(query: string): Promise<CardQuote[]> {
  const search = async (q: string) => {
    const params = new URLSearchParams({
      q: `${q} game:paper`,
      unique: "prints",
      order: "released",
    });
    try {
      const page = await getJson<{ data: ScryfallCard[] }>(
        `${SCRYFALL}/cards/search?${params}`,
      );
      return page.data.map(toMagicQuote);
    } catch (err) {
      if (err instanceof NotFound) return [];
      throw err;
    }
  };
  const words = query.trim().split(/\s+/);
  const exact = await search(
    words
      .map((w) => (/^#?\d+(\/\d+)?$/.test(w) ? `cn:${w.replace(/^#?0*(?=\d)|\/.*/g, "")}` : w))
      .join(" "),
  );
  if (exact.length > 0 || words.length === 1) return exact;
  // A set's code and a number, as printed in the card's corner
  const [number] = words.filter((w) => /^#?\d+(\/\d+)?$/.test(w));
  const code = words.find((w) => w !== number && /^[a-z0-9]{3,5}$/i.test(w));
  if (words.length === 2 && number && code) {
    const cn = number.replace(/^#?0*(?=\d)|\/.*/g, "");
    const printed = await search(`set:${code} cn:${cn}`);
    if (printed.length > 0) return printed;
  }
  // The rest may be the name of a set
  const loose = await search(nameWord(query));
  return loose.filter((q) => matchesQuery(q.card, query));
}

type ScryfallId =
  | { id: string }
  | { set: string; collector_number: string }
  | { name: string; set: string };

async function getCollection(identifiers: ScryfallId[]): Promise<ScryfallCard[]> {
  const { data } = await getJson<{ data: ScryfallCard[] }>(
    `${SCRYFALL}/cards/collection`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ identifiers }),
    },
  );
  return data;
}

// ======================= RIFTBOUND (TCGplayer via TCGCSV) =======================

interface RiftboundCard {
  id: string;
  name: string;
  set: string;
  /** As printed on the card: "OGN" */
  code?: string;
  number: string;
  rarity: string;
  usd: Record<string, number | null>;
}

const riftboundCards = cached(async () => {
  const { cards } = await getJson<{ cards: RiftboundCard[] }>(RIFTBOUND);
  return {
    quotes: new Map(cards.map((card) => [card.id, toRiftboundQuote(card)])),
    codes: new Map(cards.map((card) => [card.id, card.code ?? ""])),
    sets: [...new Map(cards.map((c) => [c.set, c.code ?? ""]))],
  };
}, 6 * 3_600_000);

function toRiftboundQuote(card: RiftboundCard): CardQuote {
  const finishes = Object.keys(card.usd);
  return {
    card: {
      game: "riftbound",
      cardId: card.id,
      name: card.name,
      setName: card.set,
      number: card.number,
      rarity: card.rarity,
      image: tcgplayerImage(card.id, "200w"),
      imageLarge: tcgplayerImage(card.id, "in_1000x1000"),
    },
    finishes: finishes.length > 0 ? finishes : ["normal", "foil"],
    usd: Object.fromEntries(
      Object.entries(card.usd).filter(([, price]) => price),
    ) as Record<string, number>,
  };
}

async function searchRiftbound(query: string): Promise<CardQuote[]> {
  const { quotes, codes } = await riftboundCards();
  return [...quotes.values()].filter(({ card }) =>
    matchesQuery(
      { ...card, setName: `${card.setName} ${codes.get(card.cardId)}` },
      query,
    ),
  );
}

// ======================= SETS =======================

export interface CardSet {
  id: string;
  name: string;
  code: string;
}

const magicSets = cached(async () => {
  const { data } = await getJson<{
    data: { code: string; name: string; digital: boolean }[];
  }>(`${SCRYFALL}/sets`);
  return data.filter((set) => !set.digital);
}, 24 * 3_600_000);

/** Sets to pick from, newest first. */
export async function listSets(game: CardGame): Promise<CardSet[]> {
  if (game === "pokemon") {
    return [...(await pokemonSets()).values()]
      .filter((set) => !set.digital)
      .reverse()
      .map(({ id, name }) => ({ id, name, code: "" }));
  }
  if (game === "magic") {
    return (await magicSets()).map(({ code, name }) => ({ id: code, name, code }));
  }
  return (await riftboundCards()).sets.map(([name, code]) => ({ id: name, name, code }));
}

const setText = (text: string) =>
  plain(text)
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

/** Spellings of a set's name in other apps: "SWSH07: Evolving Skies" */
export function setNames(text: string): string[] {
  const short = text.replace(/^[A-Za-z0-9.]+(:| -) */, "");
  const era = /^(scarlet violet|sword shield|sun moon|xy) (?=.)/;
  const name = setText(short);
  const bare = name.replace(era, "");
  // "SV01: Scarlet & Violet Base Set" is not the Base Set of 1999
  const last = bare === "base set" ? name.replace(/ base set$/, "") : bare;
  return [...new Set([setText(text), name, last])].filter(
    (n) => n && (n !== "base set" || setText(text) === n),
  );
}

const pokemonCodes = new Map<string, Promise<string[]>>();

/** The ids of the sets that a name or code stands for. */
async function findSets(game: CardGame, text: string): Promise<string[]> {
  const labelled = /^(.*) \(([\w-]+)\)$/.exec(text);
  const names = setNames(labelled ? labelled[1] : text);
  const code = plain(labelled ? labelled[2] : text.trim());
  const sets = await listSets(game);
  const byCode = sets.filter((s) => plain(s.code || s.id) === code);
  if (byCode.length > 0) return byCode.map((s) => s.id);
  for (const name of names) {
    const found = sets.filter((s) => setText(s.name) === name);
    if (found.length > 0) return found.map((s) => s.id);
  }
  if (game !== "pokemon" || !/^[a-z0-9]{3}$/.test(code)) return [];
  if (!pokemonCodes.has(code)) {
    const load = getJson<{ id: string }[]>(
      `${TCGDEX}/sets?abbreviation.official=eq:${code.toUpperCase()}`,
    ).then((found) => found.map((s) => s.id));
    pokemonCodes.set(code, load);
    load.catch(() => pokemonCodes.delete(code));
  }
  return pokemonCodes.get(code)!;
}

const pokemonSetLists = new Map<string, Promise<CardRef[]>>();

function pokemonSetCards(setId: string): Promise<CardRef[]> {
  let list = pokemonSetLists.get(setId);
  if (!list) {
    list = getJson<TcgdexCard["set"] & { cards: Omit<TcgdexCard, "set">[] }>(
      `${TCGDEX}/sets/${encodeURIComponent(setId)}`,
    ).then((set) => set.cards.map((card) => toPokemonRef({ ...card, set })));
    pokemonSetLists.set(setId, list);
    list.catch(() => pokemonSetLists.delete(setId));
  }
  return list;
}

// ======================= LOOKING UP A LIST =======================

export interface WantedCard {
  game: CardGame;
  /** A name or code. Without a match its words are searched for instead. */
  set?: string;
  number?: string;
  name?: string;
  /** Scryfall's id for Magic, TCGplayer's for Riftbound */
  cardId?: string;
}

/** "Charizard ex - 199/165 (Special Art)" → "Charizard ex" */
const bareName = (name: string) =>
  name.replace(/\s+-\s+\S*\d.*$/, "").replace(/\s*[([].*$/, "").trim();

const sameName = (a: string, b: string) => {
  const [x, y] = [setText(a), setText(bareName(b))];
  return x.startsWith(y) || y.startsWith(x);
};

function pickFrom(cards: CardRef[], want: WantedCard): CardRef[] {
  const number = want.number && trimNumber(want.number.replace(/^#/, ""));
  return cards.filter(
    (c) =>
      (!number || trimNumber(c.number) === number) &&
      (!want.name || sameName(c.name, want.name)),
  );
}

async function lookupOne(want: WantedCard): Promise<SearchResult[]> {
  const sets = want.set ? await findSets(want.game, want.set) : [];
  if (want.game === "pokemon" && sets.length > 0) {
    const cards = (await Promise.all(sets.map(pokemonSetCards))).flat();
    const found = pickFrom(cards, want);
    if (found.length > 0) return found.map((card) => ({ card }));
  }
  if (want.game === "riftbound") {
    const { quotes } = await riftboundCards();
    const byId = want.cardId && quotes.get(want.cardId);
    if (byId) return [{ card: byId.card, quote: byId }];
    if (sets.length > 0) {
      const inSet = [...quotes.values()].filter((q) => sets.includes(q.card.setName));
      const refs = new Set(pickFrom(inSet.map((q) => q.card), want));
      const found = inSet.filter((q) => refs.has(q.card));
      if (found.length > 0) return found.map((quote) => ({ card: quote.card, quote }));
    }
  }
  if (want.game === "magic" && sets.length > 0 && !want.number && !want.name) return [];

  // In a known set nothing matched, so don't offer the number from other sets
  if (sets.length > 0 && !want.name) return [];
  const name = want.name && bareName(want.name);
  const words = [sets.length > 0 || name ? "" : want.set, name, want.number];
  return searchCards(want.game, words.filter(Boolean).join(" "));
}

/**
 * Finds cards by set and number or by name. Reports each one as it is found:
 * several results when it isn't clear which is meant, null when the source
 * couldn't be reached.
 */
export async function lookupCards(
  wanted: WantedCard[],
  onFound: (index: number, results: SearchResult[] | null) => void,
): Promise<void> {
  const one = async (index: number) => {
    let results: SearchResult[] | null = null;
    try {
      results = await lookupOne(wanted[index]);
      if (results.length === 1 && !results[0].quote) {
        const quote = await fetchQuote(results[0].card);
        results = [{ card: quote.card, quote }];
      }
    } catch {
      results = null;
    }
    onFound(index, results);
  };

  const magic: number[] = [];
  const queue: number[] = [];
  wanted.forEach((w, i) => (w.game === "magic" ? magic : queue).push(i));
  const worker = async () => {
    for (let i = queue.shift(); i !== undefined; i = queue.shift()) await one(i);
  };

  async function lookupMagic() {
    const batch: { index: number; id: ScryfallId }[] = [];
    const rest: number[] = [];
    for (const index of magic) {
      const { cardId, set, number, name } = wanted[index];
      const [code] = set ? await findSets("magic", set).catch(() => []) : [];
      if (cardId) batch.push({ index, id: { id: cardId } });
      else if (code && number) {
        const collector_number = number.replace(/^#?0*(?=\d)|\/.*/g, "");
        batch.push({ index, id: { set: code, collector_number } });
      } else if (code && name) {
        batch.push({ index, id: { name: bareName(name), set: code } });
      } else rest.push(index);
    }
    for (let i = 0; i < batch.length; i += 75) {
      const part = batch.slice(i, i + 75);
      const found = await getCollection(part.map((p) => p.id)).catch(() => null);
      for (const { index, id } of part) {
        const card = found?.find((c) =>
          "id" in id
            ? c.id === id.id
            : c.set === id.set &&
              ("collector_number" in id
                ? plain(c.collector_number) === plain(id.collector_number)
                : sameName(c.name, id.name)),
        );
        const quote = card && toMagicQuote(card);
        onFound(index, found && (quote ? [{ card: quote.card, quote }] : []));
      }
      await new Promise((next) => setTimeout(next, 150));
    }
    // Scryfall asks for a pause between searches
    for (const index of rest) {
      await one(index);
      await new Promise((next) => setTimeout(next, 120));
    }
  }

  await Promise.all([lookupMagic(), worker(), worker(), worker(), worker()]);
}

// ======================= ALL GAMES =======================

export interface SearchResult {
  card: CardRef;
  quote?: CardQuote;
}

/** Matching printings, newest first. Pokémon prices need `fetchQuote`. */
export async function searchCards(
  game: CardGame,
  query: string,
): Promise<SearchResult[]> {
  if (game === "pokemon") {
    return (await searchPokemon(query)).slice(0, MAX_RESULTS).map((card) => ({ card }));
  }
  const quotes =
    game === "magic"
      ? await searchMagic(query)
      : await searchRiftbound(query);
  return quotes.slice(0, MAX_RESULTS).map((quote) => ({ card: quote.card, quote }));
}

export async function fetchQuote(card: CardRef): Promise<CardQuote> {
  const { quotes } = await fetchQuotes([card]);
  if (!quotes[0]) throw new Error("No price found");
  return quotes[0];
}

/** Prices for many cards. Whatever can't be fetched is counted, not thrown. */
export async function fetchQuotes(
  cards: CardRef[],
  onProgress?: (done: number) => void,
): Promise<{ quotes: CardQuote[]; failed: number }> {
  const ids = (game: CardGame) => [
    ...new Set(cards.filter((c) => c.game === game).map((c) => c.cardId)),
  ];
  const quotes: CardQuote[] = [];

  let done = 0;
  const step = (count: number) => onProgress?.((done += count));

  const pokemon = ids("pokemon");
  const total = pokemon.length + ids("magic").length + ids("riftbound").length;
  const queue = [...pokemon];
  async function pokemonWorker() {
    for (let id = queue.shift(); id; id = queue.shift()) {
      try {
        quotes.push(await quotePokemon(id));
      } catch {
        // Counted below
      }
      step(1);
    }
  }

  async function magic() {
    const all = ids("magic");
    for (let i = 0; i < all.length; i += 75) {
      const batch = all.slice(i, i + 75);
      if (i > 0) await new Promise((next) => setTimeout(next, 600));
      try {
        quotes.push(
          ...(await getCollection(batch.map((id) => ({ id })))).map(toMagicQuote),
        );
      } catch {
        // Counted below
      }
      step(batch.length);
    }
  }

  async function riftbound() {
    const all = ids("riftbound");
    if (all.length === 0) return;
    try {
      const { quotes: known } = await riftboundCards();
      quotes.push(...all.flatMap((id) => known.get(id) ?? []));
    } catch {
      // Counted below
    }
    step(all.length);
  }

  await Promise.all([...Array.from({ length: 4 }, pokemonWorker), magic(), riftbound()]);

  return { quotes, failed: total - quotes.length };
}
