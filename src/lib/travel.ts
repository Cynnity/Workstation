import { placeOf, zonedTime, type TripPlace } from "@/lib/tripPlace";
import type {
  TripBooking,
  TripDay,
  TripPackingItem,
  TripStop,
} from "@/types/trip";

/** First stop not ticked off yet, in the order of the itinerary. */
export function nextStop(day: TripDay): TripStop | null {
  return day.stops.find((s) => !s.visited) ?? null;
}

export function bookingsOn(
  bookings: TripBooking[],
  date: string,
): TripBooking[] {
  if (!date) return [];
  return bookings.filter((b) => {
    if (!b.date) return false;
    if (b.type === "Hotel" && b.endDate)
      return b.date <= date && date <= b.endDate;
    return b.date === date || b.endDate === date;
  });
}

/** Where the night of `date` is spent, so check-out day doesn't count. */
export function hotelFor(
  bookings: TripBooking[],
  date: string,
): TripBooking | null {
  const hotels = bookings.filter((b) => b.type === "Hotel" && b.date);
  // On a side trip the room at the base is still booked, so the latest check-in wins
  return hotels
    .filter((b) => b.date <= date && date < (b.endDate || "9999"))
    .reduce<TripBooking | null>((best, b) => (best && best.date > b.date ? best : b), null);
}

const MINUTE = 60_000;

/** When it leaves, as a timestamp. Trip days are dates over there, wherever the phone thinks it is. */
export function lastTrainAt(day: TripDay, timeZone = "Asia/Tokyo"): number | null {
  if (!day.lastTrain) return null;
  const at = zonedTime(day.date, day.lastTrain.time, timeZone);
  if (!Number.isFinite(at)) return null;
  return day.lastTrain.time < "05:00" ? at + 24 * 60 * MINUTE : at;
}

/** Tonight's, from six hours before it leaves. It can still belong to yesterday's date. */
export function tonightsLastTrain(days: TripDay[], now: number, timeZone?: string): { day: TripDay; minutes: number } | null {
  for (const day of days) {
    const at = lastTrainAt(day, timeZone);
    if (at !== null && at - now <= 360 * MINUTE && now - at < 30 * MINUTE) {
      return { day, minutes: Math.floor((at - now) / MINUTE) };
    }
  }
  return null;
}

export function directionsUrl(place: string): string {
  return `https://www.google.com/maps/dir/?api=1&travelmode=transit&destination=${encodeURIComponent(place)}`;
}

/** Budget left at the start of `date`, shared by the days still to come. */
export function dailyYen(
  totalJpy: number,
  expenses: { date: string; amountJpy: number }[],
  days: TripDay[],
  date: string,
): { spent: number; allowance: number } {
  const sum = (list: { amountJpy: number }[]) =>
    list.reduce((s, e) => s + e.amountJpy, 0);
  const spent = sum(expenses.filter((e) => e.date === date));
  const daysLeft = days.filter((d) => d.date >= date).length || 1;
  const left = totalJpy - sum(expenses.filter((e) => e.date !== date));
  return { spent, allowance: Math.max(0, Math.round(left / daysLeft)) };
}

const STARTER_PACKING: Record<string, string[]> = {
  Documents: [
    "Passport",
    "Flight and hotel confirmations",
    "Travel insurance details",
    "Bank and credit cards",
  ],
  Money: ["Some cash in yen", "Coin purse", "Transit card (Suica or PASMO)"],
  Electronics: [
    "Phone and charger",
    "Power bank",
    "eSIM or pocket Wi-Fi",
    "Plug adapter, if your plugs aren't type A",
  ],
  Clothes: [
    "Comfortable walking shoes",
    "Shoes that slip off easily",
    "Layers and a light rain jacket",
    "Socks without holes",
  ],
  Bag: [
    "Medication (check Japan's rules first)",
    "Small hand towel",
    "Bag for trash, as bins are rare",
    "Space for souvenirs",
  ],
};

const PACKING_ELSEWHERE: Record<string, string[]> = {
  ...STARTER_PACKING,
  Documents: ["ID or passport", ...STARTER_PACKING.Documents.slice(1)],
  Money: ["Some cash", "Coin purse"],
  Electronics: ["Phone and charger", "Power bank", "eSIM or roaming, if you need it", "Plug adapter, if the plugs differ"],
  Clothes: ["Comfortable walking shoes", "Layers and a light rain jacket", "Something for the evening"],
  Bag: ["Medication", "Toiletries", "Reusable bag", "Space for souvenirs"],
};

export function starterPacking(place: TripPlace = placeOf({})): Omit<TripPackingItem, "id">[] {
  return Object.entries(place.japan ? STARTER_PACKING : PACKING_ELSEWHERE).flatMap(([group, items]) =>
    items.map((text) => ({ text, group, packed: false })),
  );
}

export interface Phrase {
  english: string;
  japanese: string;
}

export const PHRASES: Phrase[] = [
  { english: "Where is the toilet?", japanese: "トイレはどこですか？" },
  {
    english: "Do you take credit cards?",
    japanese: "クレジットカードは使えますか？",
  },
  {
    english: "Do you have an English menu?",
    japanese: "英語のメニューはありますか？",
  },
  { english: "The bill, please", japanese: "お会計をお願いします" },
  { english: "Tax-free, please", japanese: "免税でお願いします" },
  {
    english: "Could you hold my luggage?",
    japanese: "荷物を預かってもらえますか？",
  },
  {
    english: "Could you take our photo?",
    japanese: "写真を撮っていただけますか？",
  },
  { english: "Please call an ambulance", japanese: "救急車を呼んでください" },
  { english: "Please call the police", japanese: "警察を呼んでください" },
];

export const TAXI_PHRASE = "こちらまでお願いします";

export const ALLERGENS: Phrase[] = [
  { english: "Shrimp", japanese: "えび" },
  { english: "Crab", japanese: "かに" },
  { english: "Shellfish", japanese: "貝類" },
  { english: "Fish", japanese: "魚" },
  { english: "Egg", japanese: "卵" },
  { english: "Dairy", japanese: "乳製品" },
  { english: "Wheat", japanese: "小麦" },
  { english: "Buckwheat (soba)", japanese: "そば" },
  { english: "Peanuts", japanese: "落花生（ピーナッツ）" },
  { english: "Tree nuts", japanese: "ナッツ類" },
  { english: "Soy", japanese: "大豆" },
  { english: "Sesame", japanese: "ごま" },
  { english: "Pork", japanese: "豚肉" },
  { english: "Beef", japanese: "牛肉" },
];

export function allergyText(foods: string[]): string {
  return `食物アレルギーがあります。\n次のものは食べられません。\n\n${foods.join("、")}\n\nこの料理に入っていますか？`;
}

/** "Tsukiji Outer Market Lunch" → "Tsukiji Outer Market", which a map can find. */
export function placeName(title: string): string {
  const first = title.split(/\s*(?:&|\+|→|->|\/|,|\bthen\b)\s*/i)[0];
  const plain = first
    .replace(
      /\b(?:breakfast|brunch|lunch|dinner|snacks?|izakaya|drinks|sunrise|sunset|neon|walk|stroll|visit|tour|shopping|check[- ]?in)\b/gi,
      " ",
    )
    .replace(/\s+/g, " ")
    .trim();
  return plain || title.trim();
}

interface PlaceHit {
  name?: string;
  display_name: string;
  address?: Record<string, string>;
}

export interface JapanesePlace {
  name: string;
  address: string;
}

/**
 * Nominatim lists an address from small to large ("1, 歌舞伎町一丁目, 新宿区, 東京").
 * Japanese addresses run the other way round, without separators.
 */
export function toJapanesePlace(hit: PlaceHit): JapanesePlace | null {
  const name = hit.name ?? "";
  // A place mapped only in Latin letters is no help to a driver
  if (!/[\u3040-\u30ff\u3400-\u9fff]/.test(name)) return null;
  const { postcode, country } = hit.address ?? {};
  const skip = new Set([name, postcode, country]);
  const parts = hit.display_name.split(", ").filter((part) => !skip.has(part));
  const address = parts
    // "神宮前" is already part of "神宮前一丁目"
    .filter(
      (part) =>
        !parts.some(
          (p) => p !== part && p.startsWith(part) && !/^\d/.test(part),
        ),
    )
    .reverse()
    .join("");
  return { name, address: postcode ? `〒${postcode}\n${address}` : address };
}
