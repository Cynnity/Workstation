import type { BudgetCategory, ExpenseEntry } from "@/types/budget";

/** Not a real category: the expense log labels unknown ids "Other". */
export const OTHER_CATEGORY = "other";

export type DateOrder = "ymd" | "mdy" | "dmy";
/** Which sign the bank gives to money going out */
export type SpendingSign = "negative" | "positive";

export interface CsvColumns {
  date: number;
  description: number;
  /** Signed amount, or the money-out column */
  amount: number;
  /** True when `amount` only holds money going out */
  debitOnly: boolean;
}

export interface CsvTable {
  headers: string[];
  rows: string[][];
}

export interface ImportRow {
  date: string;
  merchant: string;
  amount: number;
  categoryId: string;
  /** Same day and amount as an expense that is already logged */
  duplicate: boolean;
}

export interface ImportPreview {
  rows: ImportRow[];
  /** Deposits, payments and refunds */
  moneyIn: number;
  /** Lines without a readable date or amount */
  unreadable: number;
}

function detectDelimiter(text: string): string {
  const sample = text.split(/\r?\n/).slice(0, 10).join("\n");
  const count = (d: string) => sample.split(d).length;
  return [",", ";", "\t"].reduce((a, b) => (count(b) > count(a) ? b : a));
}

export function parseCsv(text: string): string[][] {
  const source = text.replace(/^\uFEFF/, "");
  const delimiter = detectDelimiter(source);
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;

  for (let i = 0; i < source.length; i++) {
    const char = source[i];
    if (quoted) {
      if (char !== '"') cell += char;
      else if (source[i + 1] === '"') {
        cell += '"';
        i++;
      } else quoted = false;
    } else if (char === '"' && cell.trim() === "") {
      quoted = true;
      cell = "";
    } else if (char === delimiter) {
      row.push(cell.trim());
      cell = "";
    } else if (char === "\n") {
      row.push(cell.trim());
      rows.push(row);
      row = [];
      cell = "";
    } else if (char !== "\r") cell += char;
  }
  if (cell || row.length > 0) rows.push([...row, cell.trim()]);
  return rows.filter((r) => r.some((c) => c !== ""));
}

/** Reads "1,234.56", "1.234,56", "$12", "-12", "(12.00)" and "12.00-". */
export function parseAmount(raw: string): number | null {
  const text = raw.replace(/[\s'’]/g, "").replace(/−/g, "-");
  if (!/\d/.test(text)) return null;
  const negative = /^\(.*\)$/.test(text) || text.includes("-");
  let digits = text.replace(/[^\d.,]/g, "");
  const comma = digits.lastIndexOf(",");
  const dot = digits.lastIndexOf(".");
  // The last separator is the decimal one, unless three digits follow a comma
  const decimalComma =
    comma > dot && !(dot === -1 && /,\d{3}$/.test(digits));
  digits = decimalComma
    ? digits.replace(/\./g, "").replace(",", ".")
    : digits.replace(/,/g, "");
  const value = Number.parseFloat(digits);
  if (!Number.isFinite(value)) return null;
  return negative ? -value : value;
}

const MONTHS = "jan feb mar apr may jun jul aug sep oct nov dec".split(" ");

export function parseDate(raw: string, order: DateOrder): string | null {
  const text = raw.trim().toLowerCase();
  const named = text.match(/[a-z]{3,}/);
  const month = named ? MONTHS.indexOf(named[0].slice(0, 3)) + 1 : 0;
  const parts = (text.match(/\d+/g) ?? []).map(Number);
  let y: number, m: number, d: number;

  const compact = text.match(/^(\d{4})(\d{2})(\d{2})$/);
  if (compact) {
    [y, m, d] = compact.slice(1).map(Number);
  } else if (named) {
    if (month === 0 || parts.length < 2) return null;
    m = month;
    [d, y] = parts[0] > 31 ? [parts[1], parts[0]] : parts;
  } else {
    if (parts.length < 3) return null;
    if (parts[0] > 31) [y, m, d] = parts;
    else if (order === "dmy") [d, m, y] = parts;
    else [m, d, y] = parts;
  }
  if (y < 100) y += 2000;
  const date = new Date(Date.UTC(y, m - 1, d));
  if (
    y < 1970 ||
    y > 2200 ||
    date.getUTCMonth() !== m - 1 ||
    date.getUTCDate() !== d
  ) {
    return null;
  }
  return date.toISOString().slice(0, 10);
}

/** Only one order fits as soon as any day is above 12. */
export function guessDateOrder(values: string[]): {
  order: DateOrder;
  certain: boolean;
} {
  const fits = (order: DateOrder) =>
    values.filter((v) => parseDate(v, order)).length;
  if (values.every((v) => /^\s*\d{4}/.test(v) || /[a-z]{3}/i.test(v))) {
    return { order: "ymd", certain: true };
  }
  const mdy = fits("mdy");
  const dmy = fits("dmy");
  return { order: dmy > mdy ? "dmy" : "mdy", certain: mdy !== dmy };
}

/** Finds the heading row, which some banks put below account details. */
export function toTable(rows: string[][]): CsvTable {
  const looksLikeData = (row: string[]) =>
    row.some((c) => parseDate(c, "mdy") || parseDate(c, "dmy")) &&
    row.some((c) => parseAmount(c) !== null && !parseDate(c, "mdy"));
  const first = rows.findIndex(looksLikeData);
  if (first === -1) return { headers: [], rows: [] };
  const width = Math.max(...rows.slice(first).map((r) => r.length));
  const heading = first > 0 ? rows[first - 1] : [];
  return {
    headers: Array.from(
      { length: width },
      (_, i) => heading[i] || `Column ${i + 1}`,
    ),
    rows: rows.slice(first),
  };
}

export function guessColumns({ headers, rows }: CsvTable): CsvColumns {
  const named = (pattern: RegExp, not?: RegExp) =>
    headers.findIndex((h) => pattern.test(h) && !not?.test(h));
  const sample = rows.slice(0, 40);
  const share = (col: number, test: (cell: string) => boolean) =>
    sample.filter((r) => test(r[col] ?? "")).length / Math.max(sample.length, 1);
  const best = (score: (col: number) => number, skip: number[]) =>
    headers
      .map((_, i) => ({ i, score: skip.includes(i) ? -1 : score(i) }))
      .sort((a, b) => b.score - a.score)[0]?.i ?? 0;

  let date = named(/transaction date|trans\.? date/i);
  if (date === -1) date = named(/date|datum|fecha/i);
  if (date === -1) {
    date = best((c) => share(c, (v) => parseDate(v, "mdy") !== null), []);
  }

  const debit = named(/debit|withdrawal|money out|paid out/i, /card|credit/i);
  let amount = debit;
  if (amount === -1) amount = named(/amount|betrag|importe|value/i, /balance/i);
  if (amount === -1) {
    amount = best((c) => share(c, (v) => parseAmount(v) !== null), [date]);
  }

  let description = named(/description|merchant|payee/i);
  if (description === -1) description = named(/details|narrative|memo|name|reference/i);
  if (description === -1) {
    // The wordiest column
    description = best(
      (c) => sample.reduce((sum, r) => sum + (r[c]?.match(/[a-z]/gi)?.length ?? 0), 0),
      [date, amount],
    );
  }
  return { date, description, amount, debitOnly: debit !== -1 };
}

/** Purchases outnumber deposits, so the more common sign is spending. */
export function guessSpendingSign(
  table: CsvTable,
  columns: CsvColumns,
): SpendingSign {
  let balance = 0;
  for (const row of table.rows) {
    balance += Math.sign(parseAmount(row[columns.amount] ?? "") ?? 0);
  }
  return balance < 0 ? "negative" : "positive";
}

/** "SQ *BLUE BOTTLE #0234 OAKLAND" → "blue bottle" */
export function merchantKey(name: string): string {
  return name
    .toLowerCase()
    .replace(/^(sq|tst|pos|sp|paypal|pp)\s*\*\s*/, "")
    .replace(/[^\p{L}\s]/gu, " ")
    .split(/\s+/)
    .filter((w) => w.length > 1)
    .slice(0, 2)
    .join(" ");
}

const KEYWORDS: Record<string, RegExp> = {
  groceries:
    /grocer|supermarket|market|trader joe|whole foods|safeway|kroger|aldi|lidl|costco|publix|wegmans|h-?e-?b\b/i,
  dining:
    /restaurant|coffee|cafe|café|starbucks|pizza|burger|sushi|ramen|taco|grill|bakery|doordash|uber ?eats|grubhub|mcdonald|chipotle|dunkin/i,
  transport:
    /uber|lyft|transit|metro|parking|shell|chevron|exxon|\bbp\b|fuel|\bgas\b|amtrak|airline|toll/i,
  shopping: /amazon|amzn|target|walmart|ebay|etsy|ikea|best buy|\bnike\b|uniqlo/i,
  fun: /netflix|spotify|steam|cinema|theat|hulu|disney|nintendo|playstation|crunchyroll/i,
};

/** Uses what this merchant was filed under before, then common names. */
export function createCategoryGuesser(
  categories: BudgetCategory[],
  expenses: ExpenseEntry[],
): (merchant: string) => string {
  const known = new Set(categories.map((c) => c.id));
  const learned = new Map<string, string>();
  // Expenses are newest first, so the latest choice for a merchant wins
  for (const e of expenses) {
    const key = merchantKey(e.merchant);
    if (key && known.has(e.categoryId) && !learned.has(key)) {
      learned.set(key, e.categoryId);
    }
  }
  return (merchant) => {
    const before = learned.get(merchantKey(merchant));
    if (before) return before;
    for (const [id, pattern] of [
      // "Uber Eats" is food, so dining is checked before transport
      ["dining", KEYWORDS.dining] as const,
      ...Object.entries(KEYWORDS),
    ]) {
      if (known.has(id) && pattern.test(merchant)) return id;
    }
    return OTHER_CATEGORY;
  };
}

const sameSpend = (date: string, amount: number) =>
  `${date}|${amount.toFixed(2)}`;

export function buildImport(
  table: CsvTable,
  columns: CsvColumns,
  order: DateOrder,
  sign: SpendingSign,
  categories: BudgetCategory[],
  expenses: ExpenseEntry[],
): ImportPreview {
  const guessCategory = createCategoryGuesser(categories, expenses);
  // Counted, so two equal coffees on one day only match two logged ones
  const logged = new Map<string, number>();
  for (const e of expenses) {
    const key = sameSpend(e.date, e.amount);
    logged.set(key, (logged.get(key) ?? 0) + 1);
  }

  const preview: ImportPreview = { rows: [], moneyIn: 0, unreadable: 0 };
  for (const row of table.rows) {
    const cell = row[columns.amount] ?? "";
    const date = parseDate(row[columns.date] ?? "", order);
    const value = parseAmount(cell);
    if (date && columns.debitOnly && (value === null || value === 0)) {
      preview.moneyIn += 1;
      continue;
    }
    if (!date || value === null) {
      preview.unreadable += 1;
      continue;
    }
    const spent = columns.debitOnly
      ? Math.abs(value)
      : sign === "negative"
        ? -value
        : value;
    if (spent <= 0) {
      preview.moneyIn += 1;
      continue;
    }
    const amount = Math.round(spent * 100) / 100;
    const merchant =
      (row[columns.description] ?? "").replace(/\s+/g, " ").trim() || "Expense";
    const key = sameSpend(date, amount);
    const matches = logged.get(key) ?? 0;
    if (matches > 0) logged.set(key, matches - 1);
    preview.rows.push({
      date,
      merchant,
      amount,
      categoryId: guessCategory(merchant),
      duplicate: matches > 0,
    });
  }
  return preview;
}
