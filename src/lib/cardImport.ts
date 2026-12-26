import type { WantedCard } from "@/lib/cardSources";
import { isNumberWord, plain } from "@/lib/cards";
import { parseAmount, parseCsv } from "@/lib/csvImport";
import type { CardCondition, CardGame } from "@/types/cards";

/** A card as someone typed it or another app wrote it, before it is found. */
export interface CardRequest {
  want: WantedCard;
  /** What to call it until then */
  label: string;
  qty: number;
  finish?: string;
  condition: CardCondition;
  paidUsd?: number;
  notes?: string;
}

/**
 * Reads quick entry: "25", "4/102 x3", "MEW 25 r", "OGN 30 f".
 * With a `set` chosen, words are the card's name; otherwise they name the set.
 */
export function parseQuickEntry(
  text: string,
  game: CardGame,
  set: string,
): CardRequest | null {
  let qty = 1;
  let finish: string | undefined;
  let number: string | undefined;
  const words: string[] = [];
  for (const word of text.trim().split(/\s+/).filter(Boolean)) {
    const times = /^(?:x(\d{1,3})|(\d{1,3})x)$/i.exec(word);
    if (times) qty = Math.max(1, Number(times[1] ?? times[2]));
    else if (/^(f|foil|h|holo)$/i.test(word)) finish = "foil";
    else if (/^(r|rev|reverse)$/i.test(word)) finish = "reverse";
    else if (isNumberWord(word)) {
      // In "151 25" the first number is a set
      if (number) words.push(number);
      number = word;
    } else words.push(word);
  }
  if (!number && words.length === 0) return null;
  const rest = words.join(" ") || undefined;
  return {
    want: set.trim()
      ? { game, set: set.trim(), name: rest, number }
      : { game, set: rest, number },
    label: text.trim(),
    qty,
    finish,
    condition: "NM",
  };
}

/** The finish a source offers that fits what another app calls it. */
export function matchFinish(hint: string | undefined, finishes: string[]): string {
  const text = plain(hint ?? "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const having = (part: string, not = "~") =>
    finishes.find((f) => f.includes(part) && !f.includes(not));
  const found =
    finishes.find((f) => f === text) ??
    (/1st|first/.test(text) ? having("1st") : undefined) ??
    (/reverse/.test(text) ? having("reverse") : undefined) ??
    (/etched/.test(text) ? having("etched") : undefined) ??
    (/^(true|yes|1)$|foil|holo/.test(text) && !/non-?foil/.test(text)
      ? having("foil", "reverse")
      : undefined) ??
    (/^(normal|false|no|0|regular|non-?foil)$/.test(text) ? having("normal") : undefined);
  return found ?? finishes[0] ?? "normal";
}

export function matchCondition(text: string): CardCondition {
  const t = plain(text).replace(/[^a-z]+/g, " ").trim();
  if (/^(dmg|damaged|poor|d|po)\b/.test(t)) return "DMG";
  if (/^(hp|heavily|heavy|played|pl)\b/.test(t)) return "HP";
  if (/^(mp|moderately|moderate|good|gd)\b/.test(t)) return "MP";
  if (/^(lp|lightly|light|slightly|excellent|ex|sp)\b/.test(t)) return "LP";
  return "NM";
}

const HEADERS = {
  game: ["game", "category", "product line", "tcg"],
  name: ["name", "card name", "product name", "card", "simple name", "title"],
  set: ["set name", "edition name", "set", "edition", "group name", "expansion"],
  code: ["set code", "edition code"],
  number: ["collector number", "card number", "number", "card no", "no"],
  qty: ["quantity", "count", "qty", "total quantity", "amount", "owned", "add to quantity"],
  finish: ["foil", "printing", "finish", "variance", "variant", "version"],
  condition: ["condition", "card condition"],
  paid: ["purchase price", "average cost paid", "price bought", "cost", "price paid", "paid"],
  currency: ["purchase price currency", "currency"],
  grade: ["grade"],
  grader: ["grading company", "grader"],
  notes: ["notes", "note", "comment"],
  scryfall: ["scryfall id"],
  tcgplayer: ["tcgplayer id", "product id", "tcgplayer product id"],
};

export interface CardFile {
  requests: CardRequest[];
  /** Lines for other games or without a name or number */
  skipped: number;
}

/**
 * Reads a collection file from another app by its column names. `game` is used
 * when the file doesn't say which game a card belongs to.
 */
export function readCardFile(text: string, game: CardGame): CardFile {
  const [headers = [], ...rows] = parseCsv(text);
  const names = headers.map((h) => plain(h).replace(/[^a-z]+/g, " ").trim());
  const columns = Object.fromEntries(
    Object.entries(HEADERS).map(([key, options]) => [
      key,
      // Prefix matches allow for "Average Cost Paid (USD)"
      [
        ...options.map((o) => names.indexOf(o)),
        ...options.filter((o) => o.length > 4).map((o) => names.findIndex((n) => n.startsWith(`${o} `))),
      ].find((i) => i !== -1) ?? -1,
    ]),
  ) as Record<keyof typeof HEADERS, number>;
  if (columns.name === -1 && columns.number === -1) {
    throw new Error("No column with card names or numbers was found.");
  }

  const requests: CardRequest[] = [];
  let skipped = 0;
  for (const row of rows) {
    if (row.every((cell) => !cell.trim())) continue;
    const get = (key: keyof typeof HEADERS) => row[columns[key]]?.trim() ?? "";
    const gameText = plain(get("game"));
    const rowGame: CardGame | null = /pokemon/.test(gameText)
      ? "pokemon"
      : /magic|mtg/.test(gameText)
        ? "magic"
        : /riftbound|league/.test(gameText)
          ? "riftbound"
          : columns.scryfall !== -1
            ? "magic"
            : gameText
              ? null
              : game;
    const qty = get("qty") ? Number.parseInt(get("qty"), 10) : 1;
    if (!rowGame || (!get("name") && !get("number")) || !(qty > 0)) {
      skipped += 1;
      continue;
    }
    const grade = get("grade");
    const graded = /\d/.test(grade) && Number.parseFloat(grade) !== 0;
    const paid = get("paid") ? parseAmount(get("paid")) : null;
    const inUsd = !get("currency") || /usd|\$/i.test(get("currency"));
    requests.push({
      want: {
        game: rowGame,
        // A Pokémon set code from another app may not be the printed one
        set: (rowGame !== "pokemon" && get("code")) || get("set") || get("code") || undefined,
        number: get("number") || undefined,
        name: get("name") || undefined,
        cardId:
          (rowGame === "magic" && get("scryfall")) ||
          (rowGame === "riftbound" && get("tcgplayer")) ||
          undefined,
      },
      label: [get("name"), get("set") || get("code"), get("number")].filter(Boolean).join(" · "),
      qty,
      // TCGplayer writes "Near Mint Reverse Holofoil"
      finish: get("finish") || (/foil|holo/i.test(get("condition")) ? get("condition") : undefined),
      condition: graded ? "Graded" : matchCondition(get("condition")),
      paidUsd: paid !== null && paid > 0 && inUsd ? paid : undefined,
      notes:
        [graded && `${get("grader")} ${grade}`.trim(), get("notes")]
          .filter(Boolean)
          .join(", ") || undefined,
    });
  }
  return { requests, skipped };
}
