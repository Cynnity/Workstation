export interface CurrencyInfo {
  code: string;
  name: string;
  symbol: string;
  zeroDecimal?: boolean;
  quickAmounts: number[];
}

export const CURRENCIES: CurrencyInfo[] = [
  { code: "USD", name: "US Dollar", symbol: "$", quickAmounts: [10, 25, 50, 100] },
  { code: "EUR", name: "Euro", symbol: "€", quickAmounts: [10, 25, 50, 100] },
  { code: "GBP", name: "British Pound", symbol: "£", quickAmounts: [10, 20, 50, 100] },
  { code: "JPY", name: "Japanese Yen", symbol: "¥", zeroDecimal: true, quickAmounts: [500, 1000, 3000, 5000] },
  { code: "CAD", name: "Canadian Dollar", symbol: "CA$", quickAmounts: [10, 25, 50, 100] },
  { code: "AUD", name: "Australian Dollar", symbol: "A$", quickAmounts: [10, 25, 50, 100] },
  { code: "MXN", name: "Mexican Peso", symbol: "MX$", quickAmounts: [100, 250, 500, 1000] },
  { code: "KRW", name: "South Korean Won", symbol: "₩", zeroDecimal: true, quickAmounts: [5000, 10000, 30000, 50000] },
  { code: "CHF", name: "Swiss Franc", symbol: "CHF ", quickAmounts: [10, 25, 50, 100] },
  { code: "THB", name: "Thai Baht", symbol: "฿", quickAmounts: [100, 300, 500, 1000] },
  { code: "SGD", name: "Singapore Dollar", symbol: "S$", quickAmounts: [10, 25, 50, 100] },
  { code: "CNY", name: "Chinese Yuan", symbol: "CN¥", quickAmounts: [50, 100, 200, 500] },
  { code: "NZD", name: "New Zealand Dollar", symbol: "NZ$", quickAmounts: [10, 25, 50, 100] },
  { code: "BRL", name: "Brazilian Real", symbol: "R$", quickAmounts: [25, 50, 100, 250] },
  { code: "INR", name: "Indian Rupee", symbol: "₹", quickAmounts: [200, 500, 1000, 2000] },
];

/** Built-in reference rates relative to 1 USD for instant offline travel use */
export const FALLBACK_RATES_USD: Record<string, number> = {
  USD: 1,
  EUR: 0.92,
  GBP: 0.79,
  JPY: 151.5,
  CAD: 1.39,
  AUD: 1.54,
  MXN: 19.8,
  KRW: 1385,
  CHF: 0.88,
  THB: 34.2,
  SGD: 1.34,
  CNY: 7.22,
  NZD: 1.68,
  BRL: 5.72,
  INR: 84.4,
  // Only for trips: the converter offers the ones above
  AED: 3.67, ARS: 1400, BSD: 1, CLP: 950, COP: 4100, CRC: 505, CZK: 23, DKK: 6.9, DOP: 62, EGP: 49, HKD: 7.8, HUF: 360,
  IDR: 16400, ISK: 135, JMD: 159, MAD: 9.6, MYR: 4.3, NOK: 10.7, PEN: 3.6, PHP: 57.5, PLN: 3.9, SEK: 10.2, TRY: 41,
  TWD: 31.5, VND: 25800, ZAR: 17.8, AWG: 1.79, BZD: 2, GTQ: 7.7, ILS: 3.4, JOD: 0.71, KES: 129, KHR: 4000, LAK: 21600,
  LKR: 303, MOP: 8, NPR: 142, QAR: 3.64, RON: 4.3, SAR: 3.75, TZS: 2450, UYU: 40,
};

export interface CachedRates {
  base: "USD";
  rates: Record<string, number>;
  source: "live" | "fallback";
  updatedAt: number;
  rateDate?: string;
}

export function getCurrencyInfo(code: string): CurrencyInfo {
  return CURRENCIES.find((c) => c.code === code) ?? CURRENCIES[0];
}

export function convertCurrency(
  amount: number,
  from: string,
  to: string,
  rates: Record<string, number>,
): number {
  if (!Number.isFinite(amount) || amount === 0) return 0;
  if (from === to) return amount;
  const fromRate = rates[from] ?? FALLBACK_RATES_USD[from] ?? 1;
  const toRate = rates[to] ?? FALLBACK_RATES_USD[to] ?? 1;
  const inUsd = amount / fromRate;
  return inUsd * toRate;
}

export function formatMoneyCode(amount: number, code: string): string {
  const info = getCurrencyInfo(code);
  const digits = info.zeroDecimal ? 0 : 2;
  return new Intl.NumberFormat(undefined, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(amount);
}

export async function fetchLiveRates(): Promise<CachedRates> {
  // ExchangeRate-API open endpoint (free, no key required, full CORS support)
  const res = await fetch("https://open.er-api.com/v6/latest/USD");
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  const data = (await res.json()) as {
    result?: string;
    time_last_update_utc?: string;
    rates?: Record<string, number>;
  };
  if (data.result && data.result !== "success") {
    throw new Error("FX API unavailable");
  }
  const dateLabel = data.time_last_update_utc
    ? new Date(data.time_last_update_utc).toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
      })
    : undefined;
  return {
    base: "USD",
    rates: {
      ...FALLBACK_RATES_USD,
      ...(data.rates ?? {}),
      USD: 1,
    },
    source: "live",
    updatedAt: Date.now(),
    rateDate: dateLabel,
  };
}
