import type { Game, GamePrice, GameStatus } from "@/types/games";

const API = "https://www.cheapshark.com/api/1.0";
const MAX_IDS = 25;

export const STATUS_LABEL: Record<GameStatus, string> = {
  playing: "Playing",
  want: "Want to play",
  finished: "Finished",
  dropped: "Dropped",
};
export const GAME_STATUSES = Object.keys(STATUS_LABEL) as GameStatus[];

async function ask<T>(path: string): Promise<T> {
  const res = await fetch(`${API}${path}`);
  if (!res.ok) throw new Error(`CheapShark HTTP ${res.status}`);
  return (await res.json()) as T;
}

export type FoundGame = Pick<Game, "id" | "title" | "steamId" | "priceId" | "image"> & {
  price: number;
};

export async function searchGames(text: string): Promise<FoundGame[]> {
  const found = await ask<
    { gameID: string; steamAppID: string | null; external: string; thumb: string; cheapest: string }[]
  >(`/games?limit=12&title=${encodeURIComponent(text)}`);
  return found.map((g) => ({
    id: `game-${g.gameID}`,
    title: g.external,
    priceId: g.gameID,
    price: Number(g.cheapest),
    ...(g.steamAppID && { steamId: g.steamAppID }),
    ...(g.thumb && { image: g.thumb }),
  }));
}

export async function fetchPrices(ids: string[]): Promise<Record<string, GamePrice>> {
  const prices: Record<string, GamePrice> = {};
  for (let i = 0; i < ids.length; i += MAX_IDS) {
    const book = await ask<
      Record<
        string,
        {
          cheapestPriceEver: { price: string };
          deals: { dealID: string; price: string; retailPrice: string }[];
        }
      >
    >(`/games?ids=${ids.slice(i, i + MAX_IDS).join(",")}`);
    for (const [id, { cheapestPriceEver, deals }] of Object.entries(book)) {
      const best = [...deals].sort((a, b) => Number(a.price) - Number(b.price))[0];
      if (!best) continue;
      prices[id] = {
        price: Number(best.price),
        normal: Number(best.retailPrice),
        lowest: Number(cheapestPriceEver.price),
        // CheapShark asks apps to send people through its own address
        url: `https://www.cheapshark.com/redirect?dealID=${best.dealID}`,
      };
    }
  }
  return prices;
}

/** Percent off, or 0 for small differences that aren't a sale. */
export function discount(price: GamePrice | undefined): number {
  if (!price || price.normal <= 0) return 0;
  const off = Math.round((1 - price.price / price.normal) * 100);
  return off >= 10 ? off : 0;
}

export const coverUrl = (steamId: string) =>
  `https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/${steamId}/library_600x900.jpg`;

/** Games on sale first in the wish list, then the newest. */
export function sortGames(games: Game[], prices: Record<string, GamePrice>): Game[] {
  const sale = (g: Game) => (g.status === "want" ? discount(prices[g.priceId ?? ""]) : 0);
  return [...games].sort(
    (a, b) =>
      sale(b) - sale(a) ||
      (b.finishedOn ?? "").localeCompare(a.finishedOn ?? "") ||
      b.addedAt - a.addedAt,
  );
}
