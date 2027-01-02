import { hasPosition, isAtPlace, placeOf, roundMoney, type TripPlace } from "@/lib/tripPlace";
import { getTodayDateKey } from "@/config/widgets";
import { idFor, TRIP_PREFIX, type DueItem } from "@/lib/canvasImport";
import { makeId } from "@/lib/id";
import { budgetGroup } from "@/lib/tripBudget";
import type { ImportedExpense } from "@/lib/tripExpenses";
import {
  ALL_TRIP_CATEGORIES,
  TRIP_BOOKING_TYPES,
  TRIP_DAY_COLORS,
  type TripState,
  type TripBooking,
  type TripCategory,
  type TripDay,
  type TripPackingItem,
  type TripStop,
} from "@/types/trip";

/** Built-in coordinates for common Japan cities & landmarks (fallback when a .txt lacks lat/lng) */
const JAPAN_PLACES: [string, number, number][] = [
  ["narita", 35.772, 140.3929],
  ["haneda", 35.5494, 139.7798],
  ["senso-ji", 35.7148, 139.7967],
  ["sensoji", 35.7148, 139.7967],
  ["asakusa", 35.7119, 139.7983],
  ["skytree", 35.7101, 139.8107],
  ["akihabara", 35.6984, 139.7731],
  ["ueno", 35.7141, 139.7741],
  ["tsukiji", 35.6655, 139.7707],
  ["ginza", 35.6717, 139.765],
  ["tokyo station", 35.6812, 139.7671],
  ["imperial palace", 35.6852, 139.7528],
  ["tokyo tower", 35.6586, 139.7454],
  ["teamlab borderless", 35.6606, 139.7405],
  ["teamlab planets", 35.6491, 139.7898],
  ["teamlab", 35.6491, 139.7898],
  ["shibuya crossing", 35.6595, 139.7005],
  ["shibuya sky", 35.6585, 139.7023],
  ["shibuya", 35.6595, 139.7005],
  ["meiji", 35.6764, 139.6993],
  ["harajuku", 35.6702, 139.7027],
  ["takeshita", 35.6716, 139.7031],
  ["omotesando", 35.6652, 139.7123],
  ["shinjuku gyoen", 35.6852, 139.71],
  ["omoide yokocho", 35.6929, 139.6996],
  ["golden gai", 35.6939, 139.7048],
  ["shinjuku", 35.6896, 139.7006],
  ["nakano", 35.7082, 139.6657],
  ["roppongi", 35.6627, 139.731],
  ["odaiba", 35.6267, 139.7768],
  ["fushimi inari", 34.9671, 135.7727],
  ["kiyomizu", 34.9949, 135.785],
  ["gion", 35.0037, 135.7756],
  ["nishiki", 35.005, 135.7649],
  ["arashiyama", 35.0094, 135.6668],
  ["bamboo", 35.017, 135.6713],
  ["kinkaku", 35.0394, 135.7292],
  ["kyoto station", 34.9858, 135.7588],
  ["pontocho", 35.0061, 135.7709],
  ["kyoto", 35.0116, 135.7681],
  ["dotonbori", 34.6687, 135.5013],
  ["kuromon", 34.6652, 135.5063],
  ["shinsaibashi", 34.6751, 135.5014],
  ["osaka castle", 34.6873, 135.5262],
  ["universal", 34.6654, 135.4323],
  ["shinsekai", 34.6525, 135.5063],
  ["umeda", 34.7025, 135.4959],
  ["namba", 34.6659, 135.5011],
  ["osaka", 34.6937, 135.5023],
  ["nara", 34.6851, 135.8048],
  ["hakone", 35.2324, 139.1069],
  ["kawaguchiko", 35.498, 138.7689],
  ["fuji", 35.3606, 138.7274],
  ["hiroshima", 34.3853, 132.4553],
  ["miyajima", 34.296, 132.3199],
  ["kanazawa", 36.5613, 136.6562],
  ["tokyo", 35.6762, 139.6503],
];

export function guessCoords(
  text: string,
  fallbackCity = "Tokyo",
): [number, number] {
  const lower = text.toLowerCase();
  for (const [key, lat, lng] of JAPAN_PLACES) {
    if (lower.includes(key)) {
      return [lat, lng];
    }
  }
  const cityLower = fallbackCity.toLowerCase();
  for (const [key, lat, lng] of JAPAN_PLACES) {
    if (cityLower.includes(key)) {
      // Tiny deterministic jitter so stacked stops in same city don't sit on one exact pixel
      const hash = Array.from(lower).reduce((acc, c) => acc + c.charCodeAt(0), 0);
      return [
        lat + ((hash % 15) - 7) * 0.0022,
        lng + (((hash >> 2) % 15) - 7) * 0.0026,
      ];
    }
  }
  return [35.6762, 139.6503];
}

/** Checked in order; `\b` keeps "eat" from matching "theatre" or "bar" "barber". */
const CATEGORY_KEYWORDS: [TripCategory, RegExp][] = [
  ["Food", /\b(food|ramen|sushi|eat|lunch|dinner|breakfast|brunch|caf[eé]|coffee|matcha|izakaya|market|restaurant|konbini|yakiniku|tempura|udon|soba|okonomiyaki|takoyaki)\b/],
  ["Hotel", /\b(hotel|check.?in|ryokan|stay|hostel|airbnb)\b/],
  ["Transit", /\b(train|shinkansen|flight|airport|narita|haneda|bus|subway|metro|jr|transit|ferry|nex|express)\b/],
  ["Shopping", /\b(shop|shops|shopping|mall|don quijote|uniqlo|akihabara|souvenirs?|vintage|store|stores|harajuku|takeshita)\b/],
  ["Activity", /\b(teamlab|universal|disney\w*|onsen|karaoke|museum|zoo|aquarium|tour|sky|workshop|bar|golden gai)\b/],
];

function normalizeCategory(raw: string, title: string): TripCategory {
  // An explicit category always wins over guessing from the title
  const explicit = raw.trim().toLowerCase();
  const exact = ALL_TRIP_CATEGORIES.find((c) => c.toLowerCase() === explicit);
  if (exact) return exact;

  const text = `${raw} ${title}`.toLowerCase();
  return (
    CATEGORY_KEYWORDS.find(([, pattern]) => pattern.test(text))?.[0] ??
    "Sightseeing"
  );
}

/** Reads "¥1,600", "1600 JPY", "~1600" or "1600円". */
function parseCost(raw: string, currency: string): number {
  // Elsewhere cents count, and the sign may be in front or behind
  if (currency !== "JPY") {
    const other = raw.match(/^\s*~?\s*(?:[A-Z]{0,3}\p{Sc}|[A-Z]{3})?\s*(\d[\d,]*(?:\.\d+)?)\s*(?:\p{Sc}|[A-Za-z]{3})?\s*$/u);
    return other ? roundMoney(Number(other[1].replace(/,/g, "")), currency) : 0;
  }
  const match =
    raw.match(/[¥￥]\s*([\d,]+)/) ??
    raw.match(/([\d,]+)\s*(?:円|yen\b|jpy\b)/i) ??
    raw.match(/^\s*~?\s*([\d,]+)\s*$/);
  return match ? Number.parseInt(match[1].replace(/,/g, ""), 10) || 0 : 0;
}

/** Normalizes "7:30 PM" or "7:30" to 24-hour "19:30" / "07:30"; "" if invalid. */
export function parseTime24h(raw: string): string {
  const match = raw.match(/(\d{1,2}):(\d{2})\s*([ap])?\.?m?/i);
  if (!match) return "";
  let hour = Number(match[1]);
  const minute = Number(match[2]);
  const meridiem = match[3]?.toLowerCase();
  if (meridiem === "p" && hour < 12) hour += 12;
  if (meridiem === "a" && hour === 12) hour = 0;
  if (hour > 23 || minute > 59) return "";
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

const MONTHS = "jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec";
const WRITTEN_DATE = new RegExp(
  `(?:\\b(?:mon|tue|wed|thu|fri|sat|sun)[a-z]*\\.?,?\\s+)?\\b(${MONTHS})[a-z]*\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b(?:,?\\s+(\\d{4}))?`,
  "i",
);

/**
 * Finds "Friday, April 10" in a heading. Without a year it's the next time that
 * date comes around, since trips are planned ahead.
 */
function takeWrittenDate(text: string): { date: string; rest: string } {
  const match = text.match(WRITTEN_DATE);
  if (!match) return { date: "", rest: text };
  const month = MONTHS.split("|").indexOf(match[1].toLowerCase());
  const day = Number(match[2]);
  const today = getTodayDateKey();
  let year = Number(match[3] ?? today.slice(0, 4));
  let date = getTodayDateKey(new Date(year, month, day));
  if (!match[3] && date < today) date = getTodayDateKey(new Date(++year, month, day));
  const rest = text
    .replace(match[0], " ")
    .replace(/\(\s*\)|\[\s*\]/g, " ")
    .replace(/\s{2,}/g, " ")
    .replace(/^[\s:|,\-–—]+|[\s:|,\-–—]+$/g, "");
  return { date, rest };
}

/** Accepts ISO dates or anything with an explicit year ("April 10, 2027"). */
function parseTripDate(raw: string): string {
  const iso = raw.match(/\d{4}-\d{2}-\d{2}/)?.[0];
  if (iso) return iso;
  if (!/\b\d{4}\b/.test(raw)) return "";
  const parsed = new Date(raw);
  return Number.isNaN(parsed.getTime()) ? "" : getTodayDateKey(parsed);
}

function parseLatLng(raw: string): [number, number] | null {
  const match = raw.match(/(-?\d{1,2}\.\d+)\s*,\s*(-?\d{1,3}\.\d+)/);
  if (!match) return null;
  const lat = Number.parseFloat(match[1]);
  const lng = Number.parseFloat(match[2]);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  return [lat, lng];
}

/**
 * Exact copy-paste prompt for Gemini so it outputs a 100% structured .txt file
 * ready to import straight into Workstation's Japan Trip module.
 */
export const GEMINI_PROMPT_TEMPLATE = `Create my Japan trip itinerary and output it as plain text ONLY in this exact format so I can import it into my travel app (do not add markdown code fences or extra chatter):

TRIP: Japan Trip
BUDGET_USD: 3500

DAY 1 | 2027-04-10 | Tokyo (Asakusa & Akihabara)
09:00 | Senso-ji Temple | Sightseeing | 0 | 35.7148,139.7967 | Go early for photos and Nakamise street snacks
12:00 | Ramen Lunch in Asakusa | Food | 1600 | 35.7119,139.7983 | Cash-friendly ticket machine spot
14:30 | Akihabara Electric Town | Shopping | 5000 | 35.6984,139.7731 | Arcades, retro games, tech shops
19:00 | Check-in Hotel Shinjuku | Hotel | 0 | 35.6896,139.7006 | Drop bags and grab dinner nearby

Rules:
- Each DAY line: DAY <number> | <YYYY-MM-DD> | <City / Area>
- Each stop line: <HH:MM> | <Title> | <Category> | <Cost in JPY integer> | <lat,lng> | <Short note> | <Name in Japanese> | <Address in Japanese>
- After the days, list any flights, hotels, trains, buses and event tickets: BOOKING | <Flight, Hotel, Train, Bus, Event or Other> | <Title> | <Confirmation code> | <YYYY-MM-DD> | <HH:MM> | <End date> | <Note> | <Name in Japanese> | <Address in Japanese> | <Car and seat> | <"not booked" if it still has to be bought>
- Below a day's stops, if you know it for sure, the last train back to the hotel: LAST_TRAIN | <HH:MM> | <Station it leaves from>
- Then things to pack: PACK | <Group> | <Item>
- Then things to do before and during the trip: TASK | <YYYY-MM-DD> | <HH:MM> | <Title> | <Details>
- Then anything already paid: EXPENSE | <YYYY-MM-DD> | <Title> | <Category> | <Amount in yen, or in dollars with a $ in front>
- Then how to divide the budget, in dollars and including what is already paid: BUDGET | <Hotel, Transit, Food, Fun, Shopping or Emergency> | <Amount>
- Then rules and ideas: NOTE | <Group> | <Text>
- Keep days without plans as a DAY line with no stops.
- Leave a field empty when you don't know it. Never make up a confirmation code.
- Allowed categories: Sightseeing, Food, Transit, Hotel, Shopping, Activity
- Use accurate real-world GPS coordinates (lat,lng) for every stop in Japan.

Here are my trip dates, cities, and things I want to do:
[PASTE YOUR DATES, INTERESTS, AND MUST-SEE SPOTS HERE]`;

/** The same prompt for a trip somewhere else. */
export function buildPrompt(place: TripPlace): string {
  if (place.japan) return GEMINI_PROMPT_TEMPLATE;
  return `Create my trip itinerary for ${place.name} and output it as plain text ONLY in this exact format so I can import it into my travel app (do not add markdown code fences or extra chatter):

TRIP: <Name of the trip>
BUDGET_USD: <Amount>

DAY 1 | <YYYY-MM-DD> | <City (area)>
09:00 | <Title> | Sightseeing | 0 | 12.3456,12.3456 | <Short note>

Rules:
- Each DAY line: DAY <number> | <YYYY-MM-DD> | <City / Area>
- Each stop line: <HH:MM> | <Title> | <Category> | <Cost in ${place.currency}, number only> | <lat,lng> | <Short note>
- After the days, list any flights, hotels, trains, buses and event tickets: BOOKING | <Flight, Hotel, Train, Bus, Event or Other> | <Title> | <Confirmation code> | <YYYY-MM-DD> | <HH:MM> | <End date> | <Note> | | | <Seat> | <"not booked" if it still has to be bought>
- Then things to pack: PACK | <Group> | <Item>
- Then things to do before and during the trip: TASK | <YYYY-MM-DD> | <HH:MM> | <Title> | <Details>
- Then anything already paid: EXPENSE | <YYYY-MM-DD> | <Title> | <Category> | <Amount in ${place.currency}${place.currency === "USD" ? "" : ", or in US dollars with a $ in front"}>
- Then how to divide the budget, in US dollars and including what is already paid: BUDGET | <Hotel, Transit, Food, Fun, Shopping or Emergency> | <Amount>
- Then rules and ideas: NOTE | <Group> | <Text>
- Keep days without plans as a DAY line with no stops.
- Leave a field empty when you don't know it. Never make up a confirmation code.
- Allowed categories: Sightseeing, Food, Transit, Hotel, Shopping, Activity
- Use accurate real-world GPS coordinates (lat,lng) for every stop.

Here are my trip dates, cities, and things I want to do:
[PASTE YOUR DATES, INTERESTS, AND MUST-SEE SPOTS HERE]`;
}

/** Dollars start with "$", anything else is the trip's currency. */
function parseExpense(line: string, currency: string): ImportedExpense | { unreadable: string } | null {
  const [, date = "", title = "", category = "", amount = ""] = line.split("|").map((p) => p.trim());
  if (!title) return null;
  const value = Number.parseFloat(amount.replace(/[$¥,\s]/g, ""));
  if (!(value > 0)) return { unreadable: title };
  return {
    date: parseTripDate(date),
    title,
    category: /^emergency$/i.test(category) ? "Emergency" : normalizeCategory(category, title),
    ...(amount.startsWith("$") ? { amountUsd: value } : { amountJpy: roundMoney(value, currency) }),
  };
}

export interface ParsedTripResult {
  tripName?: string;
  budgetUsd?: number;
  /** USD for each part of the trip */
  categoryBudgets: NonNullable<TripState["categoryBudgets"]>;
  days: TripDay[];
  totalStops: number;
  bookings: TripBooking[];
  packing: TripPackingItem[];
  tasks: DueItem[];
  /** Already paid */
  expenses: ImportedExpense[];
  /** Same format as `TripState.notes` */
  notes: string;
  /** Things worth a look before importing */
  warnings: string[];
}

const names = (titles: string[]) =>
  titles.slice(0, 3).join(", ") +
  (titles.length > 3 ? ` and ${titles.length - 3} more` : "");

/** The export writes line breaks as "\n" */
const withBreaks = (text: string) => text.replace(/\\n/g, "\n");

function parseBooking(line: string): TripBooking | null {
  const [, type = "", title = "", confirmation = "", date = "", time = "", endDate = "", notes = "", nameJa = "", addressJa = "", seat = "", status = ""] =
    line.split("|").map((p) => p.trim());
  if (!title) return null;
  return {
    id: makeId("booking"),
    type: TRIP_BOOKING_TYPES.find((t) => t.toLowerCase() === type.toLowerCase()) ?? "Other",
    title,
    confirmation,
    date: parseTripDate(date),
    time: parseTime24h(time),
    ...(parseTripDate(endDate) && { endDate: parseTripDate(endDate) }),
    ...(seat && { seat }),
    ...(/^not booked/i.test(status) && { pending: true }),
    ...(notes && { notes: withBreaks(notes) }),
    ...(nameJa && { nameJa }),
    ...(addressJa && { addressJa: withBreaks(addressJa) }),
  };
}

/**
 * Smart parser for both Gemini pipe-delimited .txt itineraries and relaxed
 * bulleted text itineraries.
 */
export function parseTripTxt(rawText: string, place: TripPlace = placeOf({})): ParsedTripResult {
  // Without a position a stop in Japan goes near its city. Elsewhere there is no list to guess from.
  const guess = (text: string, city: string): [number, number] => (place.japan ? guessCoords(text, city) : [0, 0]);
  const lines = rawText
    .replace(/^\uFEFF/, "") // Google Docs starts its .txt files with one
    .replace(/\r\n?|\u000B/g, "\n")
    .split("\n")
    .map((l) => l.replace(/\*\*|__/g, "").trim()) // bold markers
    // Keep "### Day 1" style headings, drop section titles such as "### Morning"
    .filter((l) => !l.startsWith("#") || /^#+\s*(day\s*\d|trip\s*:|budget)/i.test(l))
    .map((l) => l.replace(/^#+\s*/, ""))
    .filter(
      (l) =>
        l.length > 0 &&
        !l.startsWith("```") &&
        !/^[-*_|:\s]+$/.test(l), // horizontal rules & table separators
    );

  let tripName: string | undefined;
  let budgetUsd: number | undefined;
  const days: TripDay[] = [];
  const bookings: TripBooking[] = [];
  const packing: TripPackingItem[] = [];
  const tasks: DueItem[] = [];
  const expenses: ImportedExpense[] = [];
  const unreadable: string[] = [];
  const categoryBudgets: ParsedTripResult["categoryBudgets"] = {};
  const badBudgets: string[] = [];
  const noteGroups = new Map<string, string[]>();
  const guessed: string[] = [];
  const outside: string[] = [];
  let currentDay: TripDay | null = null;

  function ensureDay(dayNum?: number, date = "", city = "Tokyo"): TripDay {
    const n = dayNum ?? days.length + 1;
    const day: TripDay = {
      id: makeId("day"),
      dayNumber: n,
      date,
      city: city.trim() || "Tokyo",
      color: TRIP_DAY_COLORS[(n - 1) % TRIP_DAY_COLORS.length],
      stops: [],
    };
    days.push(day);
    currentDay = day;
    return day;
  }

  // Chat replies often open with a sentence or two before the itinerary
  const hasDayHeaders = lines.some((l) => /^DAY\s*\d+/i.test(l));

  for (const line of lines) {
    if (/^BOOKING\s*\|/i.test(line)) {
      const booking = parseBooking(line);
      if (booking) bookings.push(booking);
      continue;
    }
    const part = line.match(/^BUDGET\s*\|\s*([^|]*)\|\s*(.*)$/i);
    if (part) {
      const group = budgetGroup(part[1]);
      const usd = Number.parseFloat(part[2].replace(/[$,\s]/g, ""));
      if (group && usd >= 0) categoryBudgets[group] = usd;
      else badBudgets.push(part[1].trim());
      continue;
    }
    if (/^EXPENSE\s*\|/i.test(line)) {
      const expense = parseExpense(line, place.currency);
      if (expense && "unreadable" in expense) unreadable.push(expense.unreadable);
      else if (expense) expenses.push(expense);
      continue;
    }
    const last = line.match(/^LAST[ _]TRAIN\s*\|(.*)$/i);
    if (last) {
      const [time = "", from = "", notes = ""] = last[1].split("|").map((p) => p.trim());
      const day: TripDay | undefined = days[days.length - 1];
      if (day && from && parseTime24h(time)) {
        day.lastTrain = { time: parseTime24h(time), from, ...(notes && { notes }) };
      }
      continue;
    }
    const pack = line.match(/^PACK\s*\|\s*([^|]*)\|\s*(.+)$/i);
    if (pack) {
      packing.push({
        id: makeId("pack"),
        group: pack[1].trim() || "Other",
        text: pack[2].trim(),
        packed: false,
      });
      continue;
    }
    const task = line.match(/^TASK\s*\|(.*)$/i);
    if (task) {
      const [date = "", time = "", title = "", details = ""] = task[1].split("|").map((p) => p.trim());
      if (title) {
        tasks.push({
          id: idFor(title, TRIP_PREFIX),
          title,
          // The planner has no place for a task without a date
          date: parseTripDate(date) || getTodayDateKey(),
          ...(parseTime24h(time) && { time: parseTime24h(time) }),
          details,
        });
      }
      continue;
    }
    const note = line.match(/^NOTE\s*\|\s*([^|]*)\|\s*(.+)$/i);
    if (note) {
      const group = note[1].trim() || "Notes";
      noteGroups.set(group, [...(noteGroups.get(group) ?? []), `- ${note[2].trim()}`]);
      continue;
    }
    // Optional metadata
    const nameMatch = line.match(/^TRIP\s*:\s*(.+)$/i);
    if (nameMatch) {
      tripName = nameMatch[1].trim();
      continue;
    }
    const budgetMatch = line.match(/^BUDGET(?:_USD)?\s*:\s*\$?\s*([\d,.]+)/i);
    if (budgetMatch) {
      const parsed = Number.parseFloat(budgetMatch[1].replace(/,/g, ""));
      if (Number.isFinite(parsed) && parsed > 0) budgetUsd = parsed;
      continue;
    }

    // Ignore rules/template noise
    if (/^rules\s*:|^-\s*(each|allowed|use accurate)/i.test(line)) continue;

    // Structured DAY line: DAY 1 | 2027-04-10 | Tokyo
    // Or natural Day line: Day 1: Tokyo / **Day 2 - Kyoto (April 11)**
    const dayPipe = line.match(/^DAY\s*(\d+)\s*\|\s*([^|]*)\|\s*(.+)$/i);
    if (dayPipe) {
      ensureDay(Number.parseInt(dayPipe[1], 10), parseTripDate(dayPipe[2]), dayPipe[3].trim());
      continue;
    }
    const dayNatural = line.match(
      /^DAY\s*(\d+)\s*[:\-–—]?\s*(\d{4}-\d{2}-\d{2})?\s*[:\-–—]?\s*(.*)$/i,
    );
    if (dayNatural) {
      const written = takeWrittenDate(dayNatural[3]);
      ensureDay(
        Number.parseInt(dayNatural[1], 10),
        dayNatural[2] || written.date,
        written.rest || place.name,
      );
      continue;
    }

    if (!currentDay) {
      if (hasDayHeaders) continue;
      ensureDay(1, "", place.japan ? "Tokyo" : place.name);
    }
    const targetDay = currentDay!;

    // Pipe-delimited stop line:
    // 09:00 | Senso-ji Temple | Sightseeing | 0 | 35.7148,139.7967 | Notes
    if (line.includes("|")) {
      // Tolerate Markdown tables, which wrap each row in outer pipes
      const parts = line
        .replace(/^\||\|$/g, "")
        .split("|")
        .map((p) => p.trim());
      if (/^time$/i.test(parts[0])) continue; // table header row
      // "| To Kyoto | Transit" is a stop without a time, not a table row
      const isCategory = (text = "") => ALL_TRIP_CATEGORIES.some((c) => c.toLowerCase() === text.toLowerCase());
      if (line.startsWith("|") && isCategory(parts[1]) && !parseTime24h(parts[0])) parts.unshift("");
      const [rawTime = "", rawTitle = "", rawCat = "", rawCost = "", rawCoords = "", rawNotes = "", nameJa = "", addressJa = ""] = parts;
      const title = rawTitle || parts[0];
      if (!title) continue;
      const exact = parseLatLng(rawCoords);
      const coords = exact ?? guess(`${title} ${rawNotes}`, targetDay.city);
      if (!exact || !hasPosition({ lat: exact[0], lng: exact[1] })) guessed.push(title);
      else if (!isAtPlace(place, { lat: exact[0], lng: exact[1] })) outside.push(title);
      const stop: TripStop = {
        id: makeId("stop"),
        time: parseTime24h(rawTime),
        title,
        category: normalizeCategory(rawCat, title),
        costJpy: parseCost(rawCost, place.currency),
        lat: coords[0],
        lng: coords[1],
        notes: withBreaks(rawNotes) || undefined,
        visited: false,
        ...(nameJa && { nameJa }),
        ...(addressJa && { addressJa: withBreaks(addressJa) }),
      };
      targetDay.stops.push(stop);
      continue;
    }

    // Relaxed natural bullet line: "- 10:00 AM Ramen at Ichiran (¥1,500) - Shibuya"
    const stripped = line.replace(/^[-*•]\s*/, "").replace(/^\d+\.\s*/, "");
    if (stripped.length < 3) continue;

    const timeMatch = stripped.match(
      /^(\d{1,2}:\d{2}(?:\s*[ap]\.?m\b\.?)?)\s*[:\-–—]?\s*/i,
    );
    const time = timeMatch ? parseTime24h(timeMatch[1]) : "";
    let body = timeMatch ? stripped.slice(timeMatch[0].length) : stripped;

    const priced = body.match(/\(?\s*([A-Z]{0,3}\p{Sc}\s*\d[\d,]*(?:\.\d+)?)\s*\)?/u);
    const costJpy = parseCost(place.japan ? body : (priced?.[1] ?? ""), place.currency);
    if (!place.japan && priced) body = body.replace(priced[0], " ");
    const coords = parseLatLng(body);
    body = body.replace(/\(?[¥￥]\s*[\d,]+\)?/g, "").replace(/\(?\-?\d{2}\.\d+\s*,\s*-?\d{2,3}\.\d+\)?/g, "").trim();

    const [titlePart, ...noteParts] = body.split(/\s+[-–—]\s+/);
    const title = titlePart.trim() || "Stop";
    const notes = noteParts.join(" - ").trim() || undefined;
    if (!coords) guessed.push(title);
    const finalCoords = coords ?? guess(`${title} ${notes ?? ""}`, targetDay.city);

    targetDay.stops.push({
      id: makeId("stop"),
      time,
      title,
      category: normalizeCategory("", `${title} ${notes ?? ""}`),
      costJpy,
      lat: finalCoords[0],
      lng: finalCoords[1],
      notes,
      visited: false,
    });
  }

  // A dated day without stops is a free day, not a mistake
  const nonEmptyDays = days.filter((d) => d.stops.length > 0 || d.date);
  const totalStops = nonEmptyDays.reduce((sum, d) => sum + d.stops.length, 0);

  const warnings: string[] = [];
  if (badBudgets.length > 0) warnings.push(`Budget line not understood: ${names(badBudgets)}.`);
  if (unreadable.length > 0) warnings.push(`No amount found for ${names(unreadable)}.`);
  const undated = nonEmptyDays.filter((d) => !d.date);
  if (undated.length > 0) {
    warnings.push(
      undated.length === nonEmptyDays.length
        ? "No dates found, so Today and travel mode can’t follow along."
        : `No date for ${names(undated.map((d) => `Day ${d.dayNumber}`))}.`,
    );
  }
  const dates = nonEmptyDays.map((d) => d.date).filter(Boolean);
  if (dates.some((d, i) => i > 0 && d <= dates[i - 1])) {
    warnings.push("Some days are out of order or share a date.");
  }
  if (outside.length > 0) {
    warnings.push(`Map position outside Japan: ${names(outside)}.`);
  }
  if (guessed.length > 0) {
    warnings.push(place.japan ? `Map position is a guess for ${names(guessed)}.` : `No map position for ${names(guessed)}.`);
  }

  return {
    tripName,
    budgetUsd,
    days: nonEmptyDays,
    totalStops,
    bookings,
    packing,
    tasks,
    expenses,
    categoryBudgets,
    notes: [...noteGroups].map(([group, list]) => [group, ...list].join("\n")).join("\n\n"),
    warnings,
  };
}

export function guessTripCategory(title: string): TripCategory {
  return normalizeCategory("", title);
}

export function createStarterJapanTrip(): TripState {
  return {
    version: 1,
    tripName: "Japan 2027 · Tokyo → Kyoto → Osaka",
    totalBudgetUsd: 3200,
    jpyPerUsd: 151.5,
    days: [
      {
        id: "day-tokyo-1",
        dayNumber: 1,
        date: "2027-04-10",
        city: "Tokyo · Asakusa & Akihabara",
        color: "#e07a8f",
        stops: [
          {
            id: "jp-1",
            time: "09:00",
            title: "Senso-ji Temple",
            category: "Sightseeing",
            costJpy: 0,
            lat: 35.7148,
            lng: 139.7967,
            notes: "Walk Nakamise-dori early before crowds peak.",
            visited: false,
          },
          {
            id: "jp-2",
            time: "12:00",
            title: "Tsukiji Outer Market Lunch",
            category: "Food",
            costJpy: 3200,
            lat: 35.6655,
            lng: 139.7707,
            notes: "Fresh sushi, tamagoyaki, and matcha ice cream.",
            visited: false,
          },
          {
            id: "jp-3",
            time: "15:00",
            title: "Akihabara Electric Town",
            category: "Shopping",
            costJpy: 6000,
            lat: 35.6984,
            lng: 139.7731,
            notes: "Arcades, figures, and retro game shops.",
            visited: false,
          },
          {
            id: "jp-4",
            time: "19:30",
            title: "Omoide Yokocho Izakaya",
            category: "Food",
            costJpy: 3800,
            lat: 35.6929,
            lng: 139.6996,
            notes: "Yakitori alleyway dinner in Shinjuku.",
            visited: false,
          },
        ],
      },
      {
        id: "day-tokyo-2",
        dayNumber: 2,
        date: "2027-04-11",
        city: "Tokyo · Shibuya & Harajuku",
        color: "#5fa8c9",
        stops: [
          {
            id: "jp-5",
            time: "09:30",
            title: "Meiji Jingu Shrine",
            category: "Sightseeing",
            costJpy: 0,
            lat: 35.6764,
            lng: 139.6993,
            notes: "Peaceful forested shrine walk.",
            visited: false,
          },
          {
            id: "jp-6",
            time: "11:30",
            title: "Harajuku & Omotesando",
            category: "Shopping",
            costJpy: 7500,
            lat: 35.6702,
            lng: 139.7027,
            notes: "Streetwear, vintage stores, and coffee stop.",
            visited: false,
          },
          {
            id: "jp-7",
            time: "17:00",
            title: "Shibuya Sky Sunset",
            category: "Activity",
            costJpy: 2500,
            lat: 35.6585,
            lng: 139.7023,
            notes: "Book sunset slot 4 weeks in advance!",
            visited: false,
          },
          {
            id: "jp-8",
            time: "19:30",
            title: "Shibuya Crossing & Ramen",
            category: "Food",
            costJpy: 1800,
            lat: 35.6595,
            lng: 139.7005,
            notes: "Late-night ramen after crossing photos.",
            visited: false,
          },
        ],
      },
      {
        id: "day-kyoto-3",
        dayNumber: 3,
        date: "2027-04-12",
        city: "Kyoto",
        color: "#d99b43",
        stops: [
          {
            id: "jp-9",
            time: "08:00",
            title: "Shinkansen Tokyo → Kyoto",
            category: "Transit",
            costJpy: 14170,
            lat: 35.6812,
            lng: 139.7671,
            notes: "Sit on right side (seat E) for Mt. Fuji view.",
            visited: false,
          },
          {
            id: "jp-10",
            time: "12:00",
            title: "Nishiki Market",
            category: "Food",
            costJpy: 2800,
            lat: 35.005,
            lng: 135.7649,
            notes: "Street skewers, sweets, and tea.",
            visited: false,
          },
          {
            id: "jp-11",
            time: "15:00",
            title: "Kiyomizu-dera & Gion",
            category: "Sightseeing",
            costJpy: 500,
            lat: 34.9949,
            lng: 135.785,
            notes: "Walk down Ninenzaka into Gion at dusk.",
            visited: false,
          },
        ],
      },
      {
        id: "day-osaka-4",
        dayNumber: 4,
        date: "2027-04-13",
        city: "Osaka",
        color: "#62b587",
        stops: [
          {
            id: "jp-12",
            time: "10:00",
            title: "Osaka Castle Park",
            category: "Sightseeing",
            costJpy: 600,
            lat: 34.6873,
            lng: 135.5262,
            notes: "Great morning stroll around the moat.",
            visited: false,
          },
          {
            id: "jp-13",
            time: "13:30",
            title: "Kuromon Market",
            category: "Food",
            costJpy: 3500,
            lat: 34.6652,
            lng: 135.5063,
            notes: "Wagyu skewers, scallops, and takoyaki.",
            visited: false,
          },
          {
            id: "jp-14",
            time: "18:30",
            title: "Dotonbori Neon Walk",
            category: "Activity",
            costJpy: 4000,
            lat: 34.6687,
            lng: 135.5013,
            notes: "Glico sign, canal lights, okonomiyaki dinner.",
            visited: false,
          },
        ],
      },
    ],
    expenses: [
      {
        id: "jpx-1",
        date: "2027-04-10",
        title: "Suica Transit Card Load",
        category: "Transit",
        amountJpy: 5000,
        dayId: "day-tokyo-1",
        createdAt: Date.now() - 86_400_000,
      },
      {
        id: "jpx-2",
        date: "2027-04-10",
        title: "Shibuya Sky Advance Ticket",
        category: "Activity",
        amountJpy: 2500,
        dayId: "day-tokyo-2",
        createdAt: Date.now() - 3_600_000,
      },
    ],
    updatedAt: Date.now(),
  };
}
