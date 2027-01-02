import { FALLBACK_RATES_USD } from "@/lib/currency";
import { isInJapan, type TripState } from "@/types/trip";

export interface TripPlace {
  /** Two letters, such as "JP" */
  country: string;
  name: string;
  currency: string;
  timeZone: string;
  /** Japan has its own cards, phrases and map area */
  japan: boolean;
}

interface Country {
  code: string;
  name: string;
  currency: string;
  /** The most likely one first */
  timeZones: string[];
}

const c = (code: string, name: string, currency: string, ...timeZones: string[]): Country => ({ code, name, currency, timeZones });

export const COUNTRIES: Country[] = [
  c("AR", "Argentina", "ARS", "America/Argentina/Buenos_Aires"),
  c("AW", "Aruba", "AWG", "America/Aruba"),
  c("AU", "Australia", "AUD", "Australia/Sydney", "Australia/Brisbane", "Australia/Adelaide", "Australia/Perth"),
  c("AT", "Austria", "EUR", "Europe/Vienna"),
  c("BS", "Bahamas", "BSD", "America/Nassau"),
  c("BE", "Belgium", "EUR", "Europe/Brussels"),
  c("BZ", "Belize", "BZD", "America/Belize"),
  c("BR", "Brazil", "BRL", "America/Sao_Paulo", "America/Manaus"),
  c("BG", "Bulgaria", "EUR", "Europe/Sofia"),
  c("KH", "Cambodia", "KHR", "Asia/Phnom_Penh"),
  c("CA", "Canada", "CAD", "America/Toronto", "America/Vancouver", "America/Edmonton", "America/Winnipeg", "America/Halifax"),
  c("CL", "Chile", "CLP", "America/Santiago"),
  c("CN", "China", "CNY", "Asia/Shanghai"),
  c("CO", "Colombia", "COP", "America/Bogota"),
  c("CR", "Costa Rica", "CRC", "America/Costa_Rica"),
  c("HR", "Croatia", "EUR", "Europe/Zagreb"),
  c("CY", "Cyprus", "EUR", "Asia/Nicosia"),
  c("CZ", "Czechia", "CZK", "Europe/Prague"),
  c("DK", "Denmark", "DKK", "Europe/Copenhagen"),
  c("DO", "Dominican Republic", "DOP", "America/Santo_Domingo"),
  c("EC", "Ecuador", "USD", "America/Guayaquil", "Pacific/Galapagos"),
  c("EG", "Egypt", "EGP", "Africa/Cairo"),
  c("EE", "Estonia", "EUR", "Europe/Tallinn"),
  c("FI", "Finland", "EUR", "Europe/Helsinki"),
  c("FR", "France", "EUR", "Europe/Paris"),
  c("DE", "Germany", "EUR", "Europe/Berlin"),
  c("GR", "Greece", "EUR", "Europe/Athens"),
  c("GT", "Guatemala", "GTQ", "America/Guatemala"),
  c("HK", "Hong Kong", "HKD", "Asia/Hong_Kong"),
  c("HU", "Hungary", "HUF", "Europe/Budapest"),
  c("IS", "Iceland", "ISK", "Atlantic/Reykjavik"),
  c("IN", "India", "INR", "Asia/Kolkata"),
  c("ID", "Indonesia", "IDR", "Asia/Jakarta", "Asia/Makassar"),
  c("IE", "Ireland", "EUR", "Europe/Dublin"),
  c("IL", "Israel", "ILS", "Asia/Jerusalem"),
  c("IT", "Italy", "EUR", "Europe/Rome"),
  c("JM", "Jamaica", "JMD", "America/Jamaica"),
  c("JP", "Japan", "JPY", "Asia/Tokyo"),
  c("JO", "Jordan", "JOD", "Asia/Amman"),
  c("KE", "Kenya", "KES", "Africa/Nairobi"),
  c("LA", "Laos", "LAK", "Asia/Vientiane"),
  c("LV", "Latvia", "EUR", "Europe/Riga"),
  c("LT", "Lithuania", "EUR", "Europe/Vilnius"),
  c("LU", "Luxembourg", "EUR", "Europe/Luxembourg"),
  c("MO", "Macao", "MOP", "Asia/Macau"),
  c("MY", "Malaysia", "MYR", "Asia/Kuala_Lumpur"),
  c("MT", "Malta", "EUR", "Europe/Malta"),
  c("MX", "Mexico", "MXN", "America/Mexico_City", "America/Cancun", "America/Tijuana"),
  c("MA", "Morocco", "MAD", "Africa/Casablanca"),
  c("NP", "Nepal", "NPR", "Asia/Kathmandu"),
  c("NL", "Netherlands", "EUR", "Europe/Amsterdam"),
  c("NZ", "New Zealand", "NZD", "Pacific/Auckland"),
  c("NO", "Norway", "NOK", "Europe/Oslo"),
  c("PA", "Panama", "USD", "America/Panama"),
  c("PE", "Peru", "PEN", "America/Lima"),
  c("PH", "Philippines", "PHP", "Asia/Manila"),
  c("PL", "Poland", "PLN", "Europe/Warsaw"),
  c("PT", "Portugal", "EUR", "Europe/Lisbon"),
  c("PR", "Puerto Rico", "USD", "America/Puerto_Rico"),
  c("QA", "Qatar", "QAR", "Asia/Qatar"),
  c("RO", "Romania", "RON", "Europe/Bucharest"),
  c("SA", "Saudi Arabia", "SAR", "Asia/Riyadh"),
  c("SG", "Singapore", "SGD", "Asia/Singapore"),
  c("SK", "Slovakia", "EUR", "Europe/Bratislava"),
  c("SI", "Slovenia", "EUR", "Europe/Ljubljana"),
  c("ZA", "South Africa", "ZAR", "Africa/Johannesburg"),
  c("KR", "South Korea", "KRW", "Asia/Seoul"),
  c("ES", "Spain", "EUR", "Europe/Madrid"),
  c("LK", "Sri Lanka", "LKR", "Asia/Colombo"),
  c("SE", "Sweden", "SEK", "Europe/Stockholm"),
  c("CH", "Switzerland", "CHF", "Europe/Zurich"),
  c("TW", "Taiwan", "TWD", "Asia/Taipei"),
  c("TZ", "Tanzania", "TZS", "Africa/Dar_es_Salaam"),
  c("TH", "Thailand", "THB", "Asia/Bangkok"),
  c("TR", "Turkey", "TRY", "Europe/Istanbul"),
  c("AE", "United Arab Emirates", "AED", "Asia/Dubai"),
  c("GB", "United Kingdom", "GBP", "Europe/London"),
  c("US", "United States", "USD", "America/New_York", "America/Chicago", "America/Denver", "America/Phoenix", "America/Los_Angeles", "America/Anchorage", "Pacific/Honolulu"),
  c("UY", "Uruguay", "UYU", "America/Montevideo"),
  c("VN", "Vietnam", "VND", "Asia/Ho_Chi_Minh"),
];

/** Trips saved before there were others don't say where they go: that was Japan. */
export function placeOf({ country = "JP", currency, timeZone }: Pick<TripState, "country" | "currency" | "timeZone">): TripPlace {
  const known = COUNTRIES.find((k) => k.code === country);
  return {
    country,
    name: known?.name ?? country,
    currency: currency ?? known?.currency ?? "USD",
    timeZone: timeZone ?? known?.timeZones[0] ?? "UTC",
    japan: country === "JP",
  };
}

/** What 1 USD is worth there, also in a file that lost its rate */
export const rateOf = (trip: Pick<TripState, "currency" | "jpyPerUsd" | "country">): number =>
  trip.jpyPerUsd || FALLBACK_RATES_USD[placeOf(trip).currency] || 1;

/** As a word in a label: "yen", "dollars", "EUR" */
export const currencyWord = (currency: string) => (currency === "JPY" ? "yen" : currency === "USD" ? "dollars" : currency);

const formats = new Map<string, { symbol: string; digits: number }>();
function formatOf(currency: string) {
  const known = formats.get(currency);
  if (known) return known;
  const read = (currencyDisplay: "symbol" | "narrowSymbol") => {
    const format = new Intl.NumberFormat("en-US", { style: "currency", currency, currencyDisplay });
    return { symbol: format.formatToParts(1).find((p) => p.type === "currency")!.value, digits: format.resolvedOptions().maximumFractionDigits! };
  };
  const full = read("symbol");
  // "CA$" tells it apart from US dollars, but "THB" says less than "฿"
  const format = /^[A-Z]{3}$/.test(full.symbol) ? read("narrowSymbol") : full;
  formats.set(currency, format);
  return format;
}

export const tripSymbol = (currency: string) => formatOf(currency).symbol;

/** Yen has no cents, most others do. */
export function roundMoney(amount: number, currency: string): number {
  const factor = 10 ** formatOf(currency).digits;
  return Math.round((amount + Number.EPSILON) * factor) / factor;
}

/** "¥1,200", "€12.50" */
export function tripMoney(amount: number, currency: string): string {
  const { symbol, digits } = formatOf(currency);
  const value = roundMoney(Math.abs(amount), currency);
  const text = value.toLocaleString("en-US", { minimumFractionDigits: Number.isInteger(value) ? 0 : digits, maximumFractionDigits: digits });
  return `${amount < 0 && value > 0 ? "-" : ""}${symbol}${/[A-Za-z.]$/.test(symbol) ? " " : ""}${text}`;
}

export const hasPosition = ({ lat, lng }: { lat: number; lng: number }) => lat !== 0 || lng !== 0;

/** For Japan this leaves out the airports back home. Elsewhere there's no such area to go by. */
export const isAtPlace = (place: TripPlace, at: { lat: number; lng: number }) => (place.japan ? isInJapan(at) : hasPosition(at));

/** The stops to fit on the map: without those far from the rest, such as the airport back home. */
export function framePoints<T extends { lat: number; lng: number }>(place: TripPlace, points: T[]): T[] {
  const real = points.filter(hasPosition);
  const middle = (values: number[]) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];
  const [lat, lng] = [middle(real.map((p) => p.lat)), middle(real.map((p) => p.lng))];
  const near = real.filter((p) => (place.japan ? isInJapan(p) : Math.abs(p.lat - lat) < 15 && Math.abs(p.lng - lng) < 30));
  return near.length > 0 ? near : real;
}

/** When the clock there shows this, as a timestamp. NaN without a real date. */
export function zonedTime(date: string, time: string, timeZone: string): number {
  const wall = Date.parse(`${date}T${time}:00Z`);
  if (!Number.isFinite(wall)) return NaN;
  const format = new Intl.DateTimeFormat("en-US", {
    timeZone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit",
  });
  const offsetAt = (at: number) => {
    const p = Object.fromEntries(format.formatToParts(at).map((x) => [x.type, Number(x.value)]));
    return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - at;
  };
  // The offset depends on the moment, which depends on the offset: once more settles it
  return wall - offsetAt(wall - offsetAt(wall));
}
