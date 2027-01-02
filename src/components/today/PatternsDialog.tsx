import { useMemo } from "react";
import { Check, ChevronDown } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useTodayKey } from "@/hooks/useNow";
import { formatCurrency } from "@/lib/budget";
import { enoughWeeks, findPatterns, measure, MEASURES, MIN_WEEKS, patternText, weeklyNumbers, type MeasureId, type Pattern, type PatternData, type Week } from "@/lib/patterns";
import { formatHours } from "@/lib/shifts";
import { shortDate } from "@/lib/when";

const count = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
const WRITE: Record<MeasureId, (value: number) => string> = {
  shifts: (v) => formatHours(Math.round(v)),
  workouts: (v) => String(Math.round(v * 10) / 10),
  habits: (v) => `${Math.round(v * 100)}%`,
  focus: (v) => formatHours(Math.round(v)),
  spending: (v) => formatCurrency(v),
  mood: (v) => `${Math.round(v * 10) / 10} of 5`,
};

function PatternCard({ pattern, weeks }: { pattern: Pattern; weeks: Week[] }) {
  const { a, b, more, less } = pattern;
  const [first, second] = [measure(a), measure(b)];
  const longest = b === "mood" ? 5 : b === "habits" ? 1 : Math.max(more.average, less.average);
  const both = weeks.filter((w) => w.values[a] !== undefined && w.values[b] !== undefined);
  return (
    <li className="rounded-2xl border border-line/[0.08] bg-card p-4">
      <h3 className="text-[15px] leading-snug font-semibold text-ink">{patternText(pattern)}</h3>
      <p className="mt-1 text-[12.5px] text-ink-soft">Seen over {count(pattern.weeks, "week")}</p>
      <p className="mt-4 mb-2 text-[12.5px] font-medium text-ink">{second.name}, average per week</p>
      <ul className="space-y-2.5">
        {[
          { side: more, text: first.more },
          { side: less, text: first.less },
        ].map(({ side, text }) => (
          <li key={text}>
            <p className="flex items-baseline justify-between gap-3 text-[13px]">
              <span className="text-ink-soft">{count(side.weeks, "week")} with {text}</span>{" "}
              <span className="shrink-0 font-semibold text-ink tabular-nums">{WRITE[b](side.average)}</span>
            </p>
            <span aria-hidden className="mt-1 block h-2 rounded-r-[4px] bg-[var(--ws-accent)]" style={{ width: `max(2px, ${(side.average / longest) * 100}%)` }} />
          </li>
        ))}
      </ul>
      <details className="group mt-3 text-[13px]">
        <summary className="flex min-h-10 cursor-pointer list-none items-center gap-1 text-ink-soft hover:text-ink [&::-webkit-details-marker]:hidden">
          All {both.length} weeks <ChevronDown aria-hidden className="h-4 w-4 transition-transform group-open:rotate-180" />
        </summary>
        <div className="max-h-64 overflow-y-auto pr-3" tabIndex={0} role="region" aria-label="All weeks">
          <table className="w-full text-left tabular-nums">
            <thead className="text-[12px] text-ink-muted">
              <tr>
                <th className="py-1 font-medium">Week of</th>
                <th className="py-1 text-right font-medium">{first.name}</th>
                <th className="py-1 text-right font-medium">{second.name}</th>
              </tr>
            </thead>
            <tbody>
              {[...both].reverse().map((w) => (
                <tr key={w.monday} className="border-t border-line/[0.07]">
                  <td className="py-1.5 text-ink-soft">{shortDate(w.monday)}</td>
                  <td className="py-1.5 text-right">{WRITE[a](w.values[a]!)}</td>
                  <td className="py-1.5 text-right">{WRITE[b](w.values[b]!)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </li>
  );
}

/** What tends to happen in the same weeks. */
export function PatternsDialog({ data, onClose }: { data: PatternData; onClose: () => void }) {
  const today = useTodayKey();
  const weeks = useMemo(() => weeklyNumbers(data, today), [data, today]);
  const patterns = useMemo(() => findPatterns(weeks), [weeks]);
  const kept = enoughWeeks(weeks);
  const ready = MEASURES.filter((m) => kept[m.id] >= MIN_WEEKS).length;
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Patterns</DialogTitle>
          <DialogDescription className="text-ink-soft">What tends to happen in the same weeks.</DialogDescription>
        </DialogHeader>
        {patterns.length > 0 ? (
          <>
            <ul className="space-y-3">
              {patterns.map((p) => <PatternCard key={`${p.a}-${p.b}`} pattern={p} weeks={weeks} />)}
            </ul>
            <p className="text-[12.5px] leading-relaxed text-ink-soft">
              Things that go together don’t have to come from each other, and now and then it’s just chance.
            </p>
          </>
        ) : (
          <p className="rounded-2xl border border-line/[0.08] bg-card p-4 text-[13.5px] leading-relaxed text-ink">
            {ready < 2
              ? `No patterns yet. They show up once two of these have ${MIN_WEEKS} weeks in common.`
              : "Nothing clearly goes together so far. More weeks can change that."}
          </p>
        )}
        <section>
          <h3 className="mb-2 text-[13px] font-semibold text-ink">Whole weeks so far</h3>
          <ul className="space-y-1.5">
            {MEASURES.map(({ id, name }) => (
              <li key={id} className="flex items-center justify-between gap-3 text-[13px]">
                <span className="text-ink-soft">{name}</span>
                <span className="flex items-center gap-1.5 text-ink tabular-nums">
                  {kept[id] >= MIN_WEEKS ? <><Check aria-hidden className="h-3.5 w-3.5 text-[var(--ws-accent)]" /> {kept[id]}</> : `${kept[id]} of ${MIN_WEEKS}`}
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-[12.5px] leading-relaxed text-ink-soft">
            Weeks run from Monday to Sunday. This week and weeks on a trip don’t count, and mood needs three days of a week.
          </p>
        </section>
      </DialogContent>
    </Dialog>
  );
}
