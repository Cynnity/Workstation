import type { BookLanguage } from "@/types/shelf";

/**
 * Finds a book by the number in its barcode. openBD knows nearly all Japanese books, Open Library
 * most English ones. Both are free, need no account and allow calls from a browser. They only get
 * the number.
 */
export interface FoundBook {
  language: BookLanguage;
  title: string;
  /** The same title in other letters */
  other?: string;
  volume?: number;
}

/** 1, 3, 1, 3… times the digits, as every EAN barcode adds up */
const checkDigit = (twelve: string) =>
  String((10 - ([...twelve].reduce((sum, d, i) => sum + Number(d) * (i % 2 ? 3 : 1), 0) % 10)) % 10);

/** The 13 digits of a book, or null when it isn't a book's number or has a typing mistake. */
export function cleanIsbn(text: string): string | null {
  const code = text.normalize("NFKC").replace(/[\s-]/g, "").toUpperCase();
  if (/^\d{9}[\dX]$/.test(code)) {
    const sum = [...code].reduce((s, d, i) => s + (d === "X" ? 10 : Number(d)) * (10 - i), 0);
    return sum % 11 === 0 ? `978${code.slice(0, 9)}${checkDigit(`978${code.slice(0, 9)}`)}` : null;
  }
  // 979-0 is sheet music
  if (!/^97(8|9[1-9])\d{9,10}$/.test(code) || code.length !== 13) return null;
  return checkDigit(code.slice(0, 12)) === code[12] ? code : null;
}

const trimEnd = (title: string) => title.replace(/[\s.,:;]+$/, "");

/** "Jujutsu Kaisen, Vol. 18" as the series and the volume. Every source writes it in its own way. */
export function splitTitle(text: string): Pick<FoundBook, "title" | "other" | "volume"> {
  // Notes in brackets at the end, such as the imprint. "(11)" is a volume and stays.
  let rest = text.normalize("NFKC").trim().replace(/(\S)\s*[[(](?!\s*\d+\s*[\])])[^\])]*[\])]\s*(?:comic)?$/i, "$1");
  let volume: number | undefined;
  const end = /^(.*?[^\d\s.].*?)[\s.,:]*(?:\bvol(?:ume)?\.?|巻|第)?\s*\(?(\d{1,3}(?:\.5)?)\)?\s*巻?$/i.exec(rest);
  const middle = /^(.+?)\s(\d{1,3})\s*(~.+)$/.exec(rest);
  // "Expo 2025" isn't volume 25
  if (end && !/\d$/.test(end[1])) {
    rest = end[1];
    volume = Number(end[2]);
  } else if (middle) {
    rest = `${middle[1]} ${middle[3]}`;
    volume = Number(middle[2]);
  }
  const [title, other] = rest.split(/\s=\s/).map(trimEnd);
  return { title, ...(other && { other }), ...(volume !== undefined && { volume }) };
}

async function askJson(url: string): Promise<unknown> {
  const res = await fetch(url, { signal: AbortSignal.timeout(10_000) });
  if (!res.ok) throw new Error(`Book lookup HTTP ${res.status}`);
  return res.json();
}

async function fromOpenBd(isbn: string): Promise<string | undefined> {
  const books = (await askJson(`https://api.openbd.jp/v1/get?isbn=${isbn}`)) as ({ summary?: { title?: string } } | null)[];
  return books[0]?.summary?.title;
}

async function fromOpenLibrary(isbn: string): Promise<string | undefined> {
  const key = `ISBN:${isbn}`;
  const books = (await askJson(`https://openlibrary.org/api/books?bibkeys=${key}&format=json&jscmd=data`)) as Record<
    string,
    { title?: string } | undefined
  >;
  return books[key]?.title;
}

/** Null when neither knows it. Throws when one couldn't be asked and the other didn't know. */
export async function lookUpBook(isbn: string): Promise<FoundBook | null> {
  const japanese = isbn.startsWith("9784");
  let problem: unknown;
  for (const ask of japanese ? [fromOpenBd, fromOpenLibrary] : [fromOpenLibrary]) {
    try {
      const title = await ask(isbn);
      if (title?.trim()) return { language: japanese ? "ja" : "en", ...splitTitle(title) };
    } catch (err) {
      problem = err;
    }
  }
  if (problem) throw problem;
  return null;
}
