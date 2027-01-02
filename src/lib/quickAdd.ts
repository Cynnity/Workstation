import { getTodayDateKey } from "@/config/widgets";
import { roundMoney, tripSymbol } from "@/lib/tripPlace";
import type { RepeatRule } from "@/types/records";

export interface QuickTask {
  kind: "task";
  title: string;
  date: string;
  time?: string;
  /** Minutes before `time` */
  remindBefore?: number;
  repeat?: RepeatRule;
}

export interface QuickExpense {
  kind: "expense";
  merchant: string;
  amount: number;
  /** Dollars go in the budget, the trip's own currency with the trip */
  currency: string;
  date: string;
}

export interface QuickNote {
  kind: "note";
  text: string;
}

export type QuickEntry = QuickTask | QuickExpense | QuickNote;

export interface QuickAddResult {
  /** Best guess first */
  entries: QuickEntry[];
  /** False when nothing but plain words was found, so it may be a search */
  confident: boolean;
}

const WEEKDAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
const MONTHS = [
  "jan",
  "feb",
  "mar",
  "apr",
  "may",
  "jun",
  "jul",
  "aug",
  "sep",
  "oct",
  "nov",
  "dec",
];
const LONG_DAY = "(?:sun|mon|tues|wednes|thurs|fri|satur)day";
/** "sat" and "sun" are ordinary words too, so short names need a clue nearby */
const SHORT_DAY = "(?:sun|mon|tues?|wed|thu(?:rs?)?|fri|sat)";
const MONTH =
  "(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)";
const NUM = "\\d+(?:,\\d{3})*(?:\\.\\d{1,2})?";
const DEFAULT_REMINDER_TIME = "09:00";
const DAY_PARTS: Record<string, string> = {
  morning: "09:00",
  afternoon: "14:00",
  evening: "18:00",
  night: "20:00",
};

const addDays = (from: Date, days: number) =>
  new Date(from.getFullYear(), from.getMonth(), from.getDate() + days);
const pad = (n: number) => String(n).padStart(2, "0");
const clock = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;

/** Consumes matched phrases so that what is left over becomes the title. */
class Reader {
  constructor(public text: string) {}

  take(pattern: string): RegExpExecArray | null {
    // Lookarounds instead of \b: "$" and "¥" are not word characters
    const match = new RegExp(`(?<![\\w$¥])(?:${pattern})(?![\\w])`, "i").exec(
      this.text,
    );
    if (match) this.remove(match);
    return match;
  }

  remove(match: RegExpExecArray) {
    this.text = `${this.text.slice(0, match.index)} ${this.text.slice(
      match.index + match[0].length,
    )}`.replace(/\s+/g, " ");
  }
}

function weekdayDate(name: string, now: Date, nextWeek: boolean): Date {
  const target = WEEKDAYS.indexOf(name.slice(0, 3).toLowerCase());
  if (nextWeek) {
    const sinceMonday = (now.getDay() + 6) % 7;
    return addDays(now, 7 - sinceMonday + ((target + 6) % 7));
  }
  return addDays(now, (target - now.getDay() + 7) % 7 || 7);
}

/** Month and day in this year, or next year when that is well in the past. */
function monthDate(month: number, day: number, now: Date): Date | null {
  for (const year of [now.getFullYear(), now.getFullYear() + 1]) {
    const date = new Date(year, month, day);
    if (date.getMonth() !== month) return null;
    if (date >= addDays(now, -60)) return date;
  }
  return null;
}

function readRepeat(r: Reader, now: Date) {
  const weekly = r.take(`every (${LONG_DAY}|${SHORT_DAY})`);
  if (weekly) {
    const isToday =
      WEEKDAYS.indexOf(weekly[1].slice(0, 3).toLowerCase()) === now.getDay();
    return {
      repeat: "weekly" as RepeatRule,
      date: isToday ? now : weekdayDate(weekly[1], now, false),
    };
  }
  const every = r.take(
    "every ?(day|weekday|week|month)|every (morning|night|evening)",
  );
  if (every) {
    const unit = (every[1] ?? "day").toLowerCase();
    if (every[2]) r.text += ` this ${every[2]}`;
    const rule: Record<string, RepeatRule> = {
      day: "daily",
      weekday: "weekdays",
      week: "weekly",
      month: "monthly",
    };
    return { repeat: rule[unit] };
  }
  // "Weekly review" is a title, "review weekly" is a schedule
  const adverb = r.take(
    "(?<=\\S\\s)(daily|weekly|monthly|weekdays)(?=\\s*(?:$|at |\\d))",
  );
  if (adverb) return { repeat: adverb[1].toLowerCase() as RepeatRule };
  return {};
}

function readDate(r: Reader, now: Date): Date | undefined {
  const lead = "(?:(?:on|by|due|for|this|until) )?";
  let m = r.take(`${lead}(\\d{4})-(\\d{2})-(\\d{2})`);
  if (m) {
    const date = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    if (date.getDate() === Number(m[3])) return date;
  }
  if (r.take(`${lead}(?:the )?day after tomorrow`)) return addDays(now, 2);
  if (r.take(`${lead}(?:tomorrow|tmrw|tmr)`)) return addDays(now, 1);
  if (r.take(`${lead}yesterday`)) return addDays(now, -1);
  if (r.take(`${lead}today`)) return now;

  m = r.take("in (\\d{1,3}|an?) (day|week)s?");
  if (m) {
    const count = Number(m[1]) || 1;
    return addDays(now, count * (m[2].toLowerCase() === "week" ? 7 : 1));
  }
  m = r.take(`(?:on |by )?next (${LONG_DAY}|${SHORT_DAY})`);
  if (m) return weekdayDate(m[1], now, true);
  if (r.take("next week")) return weekdayDate("mon", now, true);
  m = r.take(`last (${LONG_DAY}|${SHORT_DAY})`);
  if (m) return addDays(weekdayDate(m[1], now, false), -7);
  m =
    r.take(`${lead}(${LONG_DAY})`) ??
    r.take(`(?:on|by|this) (${SHORT_DAY})`) ??
    r.take(
      `(${SHORT_DAY})(?=\\s*(?:$|,|at |@|\\d|morning|afternoon|evening|night|noon))`,
    );
  if (m) return weekdayDate(m[1], now, false);

  m = r.take(`${lead}(${MONTH})\\.? (\\d{1,2})(?:st|nd|rd|th)?`);
  let month = m?.[1];
  let day = m?.[2];
  if (!m) {
    m = r.take(`${lead}(\\d{1,2})(?:st|nd|rd|th)? (?:of )?(${MONTH})`);
    day = m?.[1];
    month = m?.[2];
  }
  if (month && day) {
    const index = MONTHS.indexOf(month.slice(0, 3).toLowerCase());
    return monthDate(index, Number(day), now) ?? undefined;
  }
  m = r.take(`${lead}(1[0-2]|0?[1-9])/(3[01]|[12]\\d|0?[1-9])`);
  if (m) return monthDate(Number(m[1]) - 1, Number(m[2]), now) ?? undefined;
  return undefined;
}

function readTime(r: Reader): string | undefined {
  const lead = "(?:(?:at|@|by|from) ?)?";
  let m = r.take(`${lead}(1[0-2]|0?[1-9])(?:[:.]([0-5]\\d))? ?([ap])\\.?m\\.?`);
  if (m) {
    const hour = (Number(m[1]) % 12) + (m[3].toLowerCase() === "p" ? 12 : 0);
    return `${pad(hour)}:${m[2] ?? "00"}`;
  }
  m = r.take(`${lead}([01]?\\d|2[0-3]):([0-5]\\d)`);
  if (m) return `${pad(Number(m[1]))}:${m[2]}`;
  if (r.take(`${lead}noon`)) return "12:00";
  if (r.take(`${lead}midnight`)) return "23:59";
  m = r.take("(?:at|@) ?(1[0-2]|[1-9])");
  if (m) {
    // "at 6" is far more likely to be the evening, "at 9" the morning
    const hour = Number(m[1]);
    return `${pad(hour < 8 ? hour + 12 : hour)}:00`;
  }
  return undefined;
}

const MONEY_WORDS: Record<string, string> = {
  JPY: "yen|円", EUR: "euros?", GBP: "pounds?|quid", KRW: "won", THB: "baht", CNY: "yuan|rmb", INR: "rupees?", CHF: "francs?",
  MXN: "pesos?", PHP: "pesos?", VND: "dong", IDR: "rupiah", TRY: "lira", ZAR: "rand",
};

function tripPatterns(currency: string): [string, string][] {
  if (currency === "USD") return [];
  const sign = currency === "JPY" ? "[¥￥]" : tripSymbol(currency).replace(/[$.*+?^()[\]{}|\\]/g, "\\$&");
  const words = [MONEY_WORDS[currency], currency, currency === "JPY" ? "" : sign].filter(Boolean).join("|");
  return [
    [`(?:for )?(?:${currency === "JPY" ? sign : `${sign}|${currency}`}) ?(${NUM})`, currency],
    [`(?:for )?(${NUM}) ?(?:${words})`, currency],
  ];
}

function readMoney(
  r: Reader,
  tripCurrency: string,
): Pick<QuickExpense, "amount" | "currency"> | null {
  const patterns: [string, string][] = [
    ...tripPatterns(tripCurrency),
    [`(?:for )?\\$ ?(${NUM})`, "USD"],
    [`(?:for )?(${NUM}) ?(?:\\$|dollars?|bucks|usd)`, "USD"],
    [`(?<=^\\s*(?:i )?(?:spent|paid) )(${NUM})`, "USD"],
  ];
  for (const [pattern, currency] of patterns) {
    const match = new RegExp(
      `(?<![\\w.])(?:${pattern})(?![\\w.]*\\d)`,
      "i",
    ).exec(r.text);
    if (!match) continue;
    const amount = Number(match[1].replace(/,/g, ""));
    if (amount <= 0) continue;
    r.remove(match);
    return {
      amount: currency === "USD" ? amount : roundMoney(amount, currency),
      currency,
    };
  }
  return null;
}

function tidy(text: string): string {
  const clean = text
    .replace(/\s+/g, " ")
    .replace(/^[\s,.;:–-]+|[\s,;:–-]+$/g, "")
    .replace(/\s+(?:at|on|by|for|in|@|and)$/i, "")
    .trim();
  return clean.charAt(0).toUpperCase() + clean.slice(1);
}

/** Turns one typed line into a task, expense or note. Dates are local. */
export function parseQuickAdd(input: string, now = new Date(), tripCurrency = "JPY"): QuickAddResult {
  const text = input.replace(/\s+/g, " ").trim();
  if (text.length < 2) return { entries: [], confident: false };

  const note = /^(?:note|journal|idea)\s*[:-]\s*(.+)$/i.exec(text);
  if (note) {
    return {
      entries: [{ kind: "note", text: tidy(note[1]) }],
      confident: true,
    };
  }

  const r = new Reader(text);
  const remind = r.take("^(?:please )?remind me(?: to| about)?");
  const asked =
    remind ?? r.take("^(?:(?:add )?(?:task|todo|to-do)\\s*:?|add)(?= )");

  const lead = r.take(
    "(?:remind me )?(10|30) ?min(?:ute)?s? before|(?:remind me )?(?:(?:1|an) ?h(?:ou)?r before|((?:1|a) day before))",
  );
  const leadMinutes = lead
    ? lead[1]
      ? Number(lead[1])
      : lead[2]
        ? 1440
        : 60
    : 0;

  const { repeat, date: repeatDate } = readRepeat(r, now);
  let date: Date | undefined = repeatDate;
  let time: string | undefined;

  const soon = r.take("in (\\d{1,3}|an?|half an) ?(min(?:ute)?|hour|hr)s?");
  if (soon) {
    const count = /half/i.test(soon[1]) ? 0.5 : Number(soon[1]) || 1;
    const at = new Date(
      now.getTime() + count * (/^m/i.test(soon[2]) ? 60_000 : 3_600_000),
    );
    date = at;
    time = clock(at);
  } else {
    time = readTime(r);
    const tonight = r.take("tonight");
    const part = r.take(
      `(?<=(?:this|tomorrow|tmrw?|${LONG_DAY}|${SHORT_DAY}) )(morning|afternoon|evening|night)`,
    );
    if (tonight) date = now;
    date ??= readDate(r, now);
    if (part) {
      if (r.take("this")) date ??= now;
      time ??= DAY_PARTS[part[1].toLowerCase()];
    }
    if (tonight) time ??= DAY_PARTS.night;
  }

  const dateKey = getTodayDateKey(date ?? now);
  const withMoney = r.text;
  const money = readMoney(r, tripCurrency);

  const task: QuickTask = {
    kind: "task",
    title: tidy(withMoney),
    date: dateKey,
    ...(time && { time }),
    ...(repeat && { repeat }),
  };
  if (remind || lead) {
    if (!task.time) {
      task.time = DEFAULT_REMINDER_TIME;
      // 9 AM has already gone by today, so use the next full hour
      if (dateKey === getTodayDateKey(now) && clock(now) >= task.time) {
        const next = new Date(now.getTime());
        next.setHours(now.getHours() + 1, 0, 0, 0);
        task.date = getTodayDateKey(next);
        task.time = clock(next);
      }
    }
    task.remindBefore = leadMinutes;
  }

  const entries: QuickEntry[] = task.title ? [task] : [];
  if (money) {
    const merchant = tidy(
      r.text
        .replace(
          /^\s*(?:i )?(?:spent|paid|bought|got)\b\s*(?:on|for|at)?\s*/i,
          "",
        )
        .replace(/^\s*(?:on|for|at)\s+/i, ""),
    );
    const expense: QuickExpense = {
      kind: "expense",
      merchant: merchant || "Expense",
      ...money,
      date: dateKey,
    };
    // Nobody logs money before it is spent: "$50 to Sam on Friday" is a task
    const planned = asked || repeat || time || dateKey > getTodayDateKey(now);
    if (planned) entries.push(expense);
    else entries.unshift(expense);
  }
  if (entries.length === 1 && entries[0].kind === "task") {
    entries.push({ kind: "note", text });
  }
  return {
    entries,
    confident: Boolean(money || asked || date || time || repeat || lead),
  };
}
