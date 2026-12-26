import { useEffect, useState } from "react";
import { ArrowLeftRight, Check, Copy, Plus, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { getSetting, setSetting } from "@/lib/db";
import {
  CURRENCIES,
  FALLBACK_RATES_USD,
  convertCurrency,
  fetchLiveRates,
  formatMoneyCode,
  getCurrencyInfo,
  type CachedRates,
} from "@/lib/currency";
import { getTodayDateKey } from "@/config/widgets";

const RATES_KEY = "currency.ratesCache";
const PAIR_KEY = "currency.pair";

interface CurrencyConverterPopoverProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onRatesUpdated?: (cache: CachedRates) => void;
  onLogExpenseToBudget?: (input: {
    amount: number;
    merchant: string;
    date: string;
  }) => void;
}

export function CurrencyConverterPopover({
  open,
  onOpenChange,
  onRatesUpdated,
  onLogExpenseToBudget,
}: CurrencyConverterPopoverProps) {
  const [from, setFrom] = useState("JPY");
  const [to, setTo] = useState("USD");
  const [amount, setAmount] = useState("1500");
  const [cache, setCache] = useState<CachedRates>({
    base: "USD",
    rates: FALLBACK_RATES_USD,
    source: "fallback",
    updatedAt: Date.now(),
  });
  const [refreshing, setRefreshing] = useState(false);
  const [refreshError, setRefreshError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [logged, setLogged] = useState(false);

  // Re-read on open: the app refreshes the cached rates in the background
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    async function hydrate() {
      const [savedRates, savedPair] = await Promise.all([
        getSetting<CachedRates | null>(RATES_KEY, null),
        getSetting<{ from: string; to: string } | null>(PAIR_KEY, null),
      ]);
      if (cancelled) return;
      if (savedRates?.rates) setCache(savedRates);
      if (savedPair?.from && savedPair?.to) {
        setFrom(savedPair.from);
        setTo(savedPair.to);
      }
    }
    void hydrate();
    return () => {
      cancelled = true;
    };
  }, [open]);

  function updatePair(nextFrom: string, nextTo: string) {
    setFrom(nextFrom);
    setTo(nextTo);
    void setSetting(PAIR_KEY, { from: nextFrom, to: nextTo });
  }

  function handleSwap() {
    updatePair(to, from);
  }

  async function handleRefresh() {
    setRefreshing(true);
    setRefreshError(null);
    try {
      const live = await fetchLiveRates();
      setCache(live);
      onRatesUpdated?.(live);
      await setSetting(RATES_KEY, live);
    } catch {
      setRefreshError("Offline — using cached rates");
    } finally {
      setRefreshing(false);
    }
  }

  const parsed = Number.parseFloat(amount);
  const safeAmount = Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
  const converted = convertCurrency(safeAmount, from, to, cache.rates);
  const unitRate = convertCurrency(1, from, to, cache.rates);
  const usdEquivalent = convertCurrency(safeAmount, from, "USD", cache.rates);
  const fromInfo = getCurrencyInfo(from);
  const toInfo = getCurrencyInfo(to);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(
        `${toInfo.symbol}${formatMoneyCode(converted, to)} ${to}`,
      );
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1400);
    } catch {
      // Clipboard unavailable in restricted contexts
    }
  }

  function handleLogToBudget() {
    if (!onLogExpenseToBudget || usdEquivalent <= 0) return;
    onLogExpenseToBudget({
      amount: Math.round(usdEquivalent * 100) / 100,
      merchant: `Travel (${fromInfo.symbol}${formatMoneyCode(safeAmount, from)} ${from})`,
      date: getTodayDateKey(),
    });
    setLogged(true);
    window.setTimeout(() => setLogged(false), 1600);
  }

  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          size="icon-sm"
          aria-label="Open currency converter"
          title="Travel Currency Converter"
          className="h-8 w-8 rounded-full border-white/[0.1] bg-canvas/60 text-[#a1a19e] backdrop-blur-md hover:bg-[#242424] hover:text-[#ececea]"
        >
          <ArrowLeftRight className="h-3.5 w-3.5" />
        </Button>
      </PopoverTrigger>

      <PopoverContent
        align="end"
        sideOffset={8}
        className="w-[310px] border-white/[0.1] bg-sidebar p-4 text-[#ececea] shadow-[0_20px_54px_rgba(0,0,0,0.6)]"
      >
        <div className="space-y-3">
          {/* Header */}
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-[12px] font-semibold tracking-tight text-[#ececea]">
                Currency Exchange
              </div>
              <p className="text-[10px] text-ink-muted">
                {refreshError
                  ? refreshError
                  : cache.source === "live"
                    ? `Live rates${cache.rateDate ? ` · ${cache.rateDate}` : ""}`
                    : "Offline ref rates · Works on plane"}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void handleRefresh()}
              disabled={refreshing}
              title="Refresh live rates"
              aria-label="Refresh live exchange rates"
              className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/[0.08] bg-white/[0.03] text-[#a1a19e] transition-colors hover:bg-white/[0.08] hover:text-[#ececea] disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3 w-3 ${refreshing ? "animate-spin" : ""}`}
              />
            </button>
          </div>

          {/* From row */}
          <div
            className="rounded-xl border border-white/[0.09] p-2.5"
            style={{ backgroundColor: "var(--bg-card)" }}
          >
            <div className="flex items-center justify-between gap-2">
              <select
                value={from}
                onChange={(e) => updatePair(e.target.value, to)}
                aria-label="From currency"
                className="rounded-md border border-white/[0.09] bg-sidebar px-2 py-1 text-[12px] font-medium text-[#ececea] focus:outline-none"
              >
                {CURRENCIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.code} · {c.name}
                  </option>
                ))}
              </select>
              <span className="font-mono text-[10px] text-ink-muted">
                {fromInfo.symbol}
              </span>
            </div>
            <input
              type="number"
              inputMode="decimal"
              min={0}
              step="any"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              aria-label="Amount to convert"
              className="mt-2 w-full bg-transparent font-mono text-2xl font-semibold tracking-tight text-[#ececea] outline-none"
            />
            <div className="mt-2 flex flex-wrap gap-1">
              {fromInfo.quickAmounts.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setAmount(String(preset))}
                  className="rounded-md border border-white/[0.08] bg-white/[0.03] px-2 py-0.5 font-mono text-[10px] text-[#a1a19e] transition-colors hover:bg-white/[0.09] hover:text-[#ececea]"
                >
                  {fromInfo.symbol}
                  {preset.toLocaleString()}
                </button>
              ))}
            </div>
          </div>

          {/* Swap button */}
          <div className="relative -my-2 flex justify-center">
            <button
              type="button"
              onClick={handleSwap}
              aria-label="Swap currencies"
              title="Swap"
              className="z-10 flex h-7 w-7 items-center justify-center rounded-full border border-white/[0.12] bg-[#242424] text-[#ececea] shadow transition-transform hover:scale-105 hover:border-white/[0.24] active:scale-95"
            >
              <ArrowLeftRight className="h-3 w-3 rotate-90" />
            </button>
          </div>

          {/* Result row */}
          <div
            className="rounded-xl border border-white/[0.09] p-2.5"
            style={{ backgroundColor: "var(--bg-card)" }}
          >
            <div className="flex items-center justify-between gap-2">
              <select
                value={to}
                onChange={(e) => updatePair(from, e.target.value)}
                aria-label="To currency"
                className="rounded-md border border-white/[0.09] bg-sidebar px-2 py-1 text-[12px] font-medium text-[#ececea] focus:outline-none"
              >
                {CURRENCIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.code} · {c.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => void handleCopy()}
                aria-label="Copy converted amount"
                title="Copy"
                className="flex h-6 w-6 items-center justify-center rounded text-[#a1a19e] hover:bg-white/[0.08] hover:text-[#ececea]"
              >
                {copied ? (
                  <Check className="h-3 w-3 text-[var(--ws-accent)]" />
                ) : (
                  <Copy className="h-3 w-3" />
                )}
              </button>
            </div>
            <div
              className="mt-2 font-mono text-2xl font-semibold tracking-tight"
              style={{ color: "var(--ws-accent)" }}
            >
              {toInfo.symbol}
              {formatMoneyCode(converted, to)}
            </div>
            <div className="mt-1 font-mono text-[10px] text-ink-muted">
              1 {from} ≈ {unitRate.toFixed(unitRate < 0.1 ? 4 : 2)} {to}
            </div>
          </div>

          {/* Log straight to Budget (USD) */}
          {onLogExpenseToBudget && (
            <Button
              type="button"
              size="sm"
              onClick={handleLogToBudget}
              disabled={usdEquivalent <= 0}
              className="w-full gap-1.5 border-transparent text-[#141414] hover:opacity-90"
              style={{ backgroundColor: "var(--ws-accent)" }}
            >
              {logged ? (
                <>
                  <Check className="h-3.5 w-3.5" />
                  Added to Budget
                </>
              ) : (
                <>
                  <Plus className="h-3.5 w-3.5" />
                  Log ${formatMoneyCode(usdEquivalent, "USD")} to Budget
                </>
              )}
            </Button>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
