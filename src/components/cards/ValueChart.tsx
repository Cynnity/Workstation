import { useState } from "react";
import { formatCurrency } from "@/lib/budget";
import { daysBetween, formatDay } from "@/lib/when";

interface ValueChartProps {
  history: { id: string; value: number }[];
}

/** Round steps around the data, so small changes stay visible. */
function niceScale(low: number, high: number): number[] {
  const span = Math.max(high - low, high * 0.1, 1);
  const magnitude = 10 ** Math.floor(Math.log10(span / 2));
  const step =
    [1, 2, 2.5, 5, 10].map((s) => s * magnitude).find((s) => s >= span / 2) ?? span;
  const start = Math.max(0, Math.floor(low / step) * step);
  const ticks = [start];
  while (ticks[ticks.length - 1] < high || ticks.length < 3) {
    ticks.push(ticks[ticks.length - 1] + step);
  }
  return ticks;
}

/** Total collection value per day. */
export function ValueChart({ history }: ValueChartProps) {
  const [hovered, setHovered] = useState<number | null>(null);
  const first = history[0];
  const last = history[history.length - 1];
  const values = history.map((h) => h.value);
  const ticks = niceScale(Math.min(...values), Math.max(...values));
  const [bottom, top] = [ticks[0], ticks[ticks.length - 1]];
  const days = Math.max(1, daysBetween(first.id, last.id));
  const points = history.map((h) => ({
    ...h,
    x: (daysBetween(first.id, h.id) / days) * 100,
    y: (1 - (h.value - bottom) / (top - bottom)) * 100,
  }));
  const line = points.map((p) => `${p.x},${p.y}`).join(" ");
  const shown = points[hovered ?? points.length - 1];

  return (
    <div>
      <div className="flex gap-2 pt-5">
        <div
          aria-hidden="true"
          className="relative h-44 w-12 shrink-0 font-mono text-[11px] text-ink-muted tabular-nums"
        >
          {ticks.map((tick) => (
            <span
              key={tick}
              className="absolute right-0 -translate-y-1/2"
              style={{ top: `${(1 - (tick - bottom) / (top - bottom)) * 100}%` }}
            >
              {formatCurrency(tick, top < 10)}
            </span>
          ))}
        </div>
        <div
          className="relative h-44 min-w-0 flex-1 touch-pan-y rounded"
          role="slider"
          tabIndex={0}
          aria-label="Collection value by day"
          aria-valuemin={0}
          aria-valuemax={points.length - 1}
          aria-valuenow={hovered ?? points.length - 1}
          aria-valuetext={`${formatDay(shown.id)}: ${formatCurrency(shown.value, true)}`}
          onPointerMove={(e) => {
            const box = e.currentTarget.getBoundingClientRect();
            const x = ((e.clientX - box.left) / box.width) * 100;
            setHovered(
              points.reduce(
                (best, p, i) => (Math.abs(p.x - x) < Math.abs(points[best].x - x) ? i : best),
                0,
              ),
            );
          }}
          onPointerLeave={() => setHovered(null)}
          onBlur={() => setHovered(null)}
          onKeyDown={(e) => {
            const move = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
            if (!move) return;
            e.preventDefault();
            const from = hovered ?? points.length - 1;
            setHovered(Math.min(points.length - 1, Math.max(0, from + move)));
          }}
        >
          {ticks.map((tick) => (
            <div
              key={tick}
              className="absolute inset-x-0 h-px bg-line/[0.08]"
              style={{ top: `${(1 - (tick - bottom) / (top - bottom)) * 100}%` }}
            />
          ))}
          <svg
            aria-hidden="true"
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            className="absolute inset-0 h-full w-full overflow-visible"
          >
            <polygon
              points={`${points[0].x},100 ${line} ${points[points.length - 1].x},100`}
              fill="var(--ws-accent)"
              opacity={0.1}
            />
            <polyline
              points={line}
              fill="none"
              stroke="var(--ws-accent)"
              strokeWidth={2}
              strokeLinejoin="round"
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
          {hovered !== null && (
            <div
              className="absolute inset-y-0 w-px bg-line/[0.25]"
              style={{ left: `${shown.x}%` }}
            />
          )}
          <span
            className="absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-[var(--bg-card)]"
            style={{
              left: `${shown.x}%`,
              top: `${shown.y}%`,
              backgroundColor: "var(--ws-accent)",
            }}
          />
          {hovered !== null && (
            <div
              className="pointer-events-none absolute top-0 z-10 rounded-lg border border-line/[0.14] bg-raised px-2 py-1 whitespace-nowrap shadow-lg"
              style={
                shown.x > 50
                  ? { right: `calc(${100 - shown.x}% + 10px)` }
                  : { left: `calc(${shown.x}% + 10px)` }
              }
            >
              <span className="block text-[12px] font-semibold text-ink">
                {formatCurrency(shown.value, true)}
              </span>
              <span className="block text-[11px] text-ink-soft">{formatDay(shown.id)}</span>
            </div>
          )}
        </div>
      </div>
      <div aria-hidden="true" className="mt-1.5 ml-14 flex justify-between text-[11px] text-ink-muted">
        <span>{formatDay(first.id)}</span>
        <span>{formatDay(last.id)}</span>
      </div>
      <details className="mt-3 text-[11px] text-ink-soft">
        <summary className="cursor-pointer py-1 hover:text-ink">Show as table</summary>
        <table className="w-full text-left tabular-nums">
          <thead className="text-ink-muted">
            <tr>
              <th className="py-1 font-medium">Day</th>
              <th className="py-1 text-right font-medium">Value</th>
            </tr>
          </thead>
          <tbody>
            {[...history].reverse().slice(0, 60).map((h) => (
              <tr key={h.id} className="border-t border-line/[0.06]">
                <td className="py-1">{formatDay(h.id)}</td>
                <td className="py-1 text-right text-ink">{formatCurrency(h.value, true)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}
