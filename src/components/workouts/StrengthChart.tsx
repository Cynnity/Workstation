import { useMemo, useState } from "react";
import { fromLb } from "@/lib/ranks";
import type { StrengthPoint } from "@/lib/workoutStats";
import type { UnitSystem } from "@/types/workouts";

interface StrengthChartProps {
  points: StrengthPoint[];
  unit: UnitSystem;
}

const DAY_MS = 86_400_000;

function formatDay(date: string): string {
  return new Date(`${date}T00:00:00`).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
}

/** Evenly spaced round values that enclose the data. */
function niceTicks(min: number, max: number): number[] {
  const raw = Math.max((max - min) / 2, 2.5);
  const magnitude = 10 ** Math.floor(Math.log10(raw));
  const step =
    [1, 2, 5, 10].map((m) => m * magnitude).find((s) => s >= raw) ?? raw;
  const first = Math.floor(min / step) * step;
  const ticks = [first];
  while (ticks[ticks.length - 1] < max) ticks.push(ticks[ticks.length - 1] + step);
  if (ticks.length === 1) ticks.push(first + step);
  return ticks;
}

/** Estimated one-rep max over time for a single exercise. */
export function StrengthChart({ points, unit }: StrengthChartProps) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  const { dots, ticks } = useMemo(() => {
    const values = points.map((p) => Math.round(fromLb(p.bestLb, unit)));
    const ticks = niceTicks(Math.min(...values), Math.max(...values));
    const low = ticks[0];
    const high = ticks[ticks.length - 1];
    const times = points.map((p) => Date.parse(`${p.date}T00:00:00Z`));
    const start = times[0];
    const span = Math.max(times[times.length - 1] - start, DAY_MS);
    // Several workouts on a single day would otherwise sit on one spot
    const sameDay = times[times.length - 1] === start;
    return {
      ticks: ticks.map((value) => ({
        value,
        y: 100 - ((value - low) / (high - low)) * 100,
      })),
      dots: points.map((p, i) => ({
        ...p,
        value: values[i],
        x: sameDay
          ? (i / Math.max(points.length - 1, 1)) * 100
          : ((times[i] - start) / span) * 100,
        y: 100 - ((values[i] - low) / (high - low)) * 100,
      })),
    };
  }, [points, unit]);

  const last = dots.length - 1;
  const active =
    activeIndex === null ? null : dots[Math.min(activeIndex, last)];

  function snapTo(e: React.PointerEvent<HTMLDivElement>) {
    const box = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - box.left) / box.width) * 100;
    let nearest = 0;
    dots.forEach((d, i) => {
      if (Math.abs(d.x - x) < Math.abs(dots[nearest].x - x)) nearest = i;
    });
    setActiveIndex(nearest);
  }

  const summary = `Estimated 1RM from ${dots[0].value} ${unit} on ${formatDay(
    dots[0].date,
  )} to ${dots[last].value} ${unit} on ${formatDay(dots[last].date)}`;

  return (
    <figure className="space-y-2">
      <figcaption className="text-[12px] font-medium text-[#ececea]">
        Estimated 1RM ({unit})
      </figcaption>

      <div className="flex gap-2">
        <div className="relative h-32 w-7 shrink-0 text-right font-mono text-[10px] text-ink-muted tabular-nums">
          {ticks.map((t) => (
            <span
              key={t.value}
              className="absolute right-0 -translate-y-1/2"
              style={{ top: `${t.y}%` }}
            >
              {t.value}
            </span>
          ))}
        </div>

        <div
          role="slider"
          tabIndex={0}
          aria-label={summary}
          aria-valuemin={1}
          aria-valuemax={dots.length}
          aria-valuenow={(activeIndex ?? last) + 1}
          aria-valuetext={`${(active ?? dots[last]).value} ${unit}, ${formatDay(
            (active ?? dots[last]).date,
          )}`}
          onPointerMove={snapTo}
          onPointerDown={snapTo}
          onPointerLeave={() => setActiveIndex(null)}
          onFocus={() => setActiveIndex((i) => i ?? last)}
          onBlur={() => setActiveIndex(null)}
          onKeyDown={(e) => {
            const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
            if (!step) return;
            e.preventDefault();
            setActiveIndex((i) =>
              Math.max(0, Math.min(last, (i ?? last) + step)),
            );
          }}
          className="relative mr-10 h-32 min-w-0 flex-1 touch-pan-y"
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            className="absolute inset-0 h-full w-full overflow-visible"
          >
            {ticks.map((t) => (
              <line
                key={t.value}
                x1="0"
                x2="100"
                y1={t.y}
                y2={t.y}
                stroke="rgba(255,255,255,0.08)"
                vectorEffect="non-scaling-stroke"
              />
            ))}
            {active && (
              <line
                x1={active.x}
                x2={active.x}
                y1="0"
                y2="100"
                stroke="rgba(255,255,255,0.3)"
                vectorEffect="non-scaling-stroke"
              />
            )}
            <polyline
              points={dots.map((d) => `${d.x},${d.y}`).join(" ")}
              fill="none"
              stroke="var(--ws-accent)"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
          </svg>

          {dots.map(
            (d, i) =>
              // Every workout gets a dot until they would run into each other
              (dots.length <= 14 || i === last || d === active) && (
                <span
                  key={d.id}
                  aria-hidden="true"
                  className="absolute h-2 w-2 -translate-1/2 rounded-full ring-2 ring-[var(--bg-card)]"
                  style={{
                    left: `${d.x}%`,
                    top: `${d.y}%`,
                    backgroundColor: "var(--ws-accent)",
                  }}
                />
              ),
          )}

          <span
            aria-hidden="true"
            className="absolute left-full ml-2 -translate-y-1/2 text-[12px] font-semibold text-[#ececea]"
            style={{ top: `${dots[last].y}%` }}
          >
            {dots[last].value}
          </span>

          {active && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-1 z-10 rounded-lg border border-white/[0.14] bg-[#2a2a2c] px-2 py-1 whitespace-nowrap shadow-lg"
              style={{
                left: `${active.x}%`,
                transform: `translate(${active.x > 60 ? "calc(-100% - 8px)" : "8px"}, 0)`,
              }}
            >
              <div className="text-[12px] font-semibold text-[#ececea]">
                {active.value} {unit}
              </div>
              <div className="text-[10px] text-[#a1a19e]">
                {formatDay(active.date)}
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="mr-10 ml-9 flex justify-between text-[10px] text-ink-muted">
        <span>{formatDay(dots[0].date)}</span>
        <span>{formatDay(dots[last].date)}</span>
      </div>

      <details className="text-[11px] text-[#a1a19e]">
        <summary className="cursor-pointer py-1 hover:text-[#ececea]">
          Show as table
        </summary>
        <div className="max-h-40 overflow-y-auto">
          <table className="w-full text-left tabular-nums">
            <thead className="text-ink-muted">
              <tr>
                <th className="py-1 font-medium">Date</th>
                <th className="py-1 text-right font-medium">Est. 1RM</th>
              </tr>
            </thead>
            <tbody>
              {[...dots].reverse().map((d) => (
                <tr key={d.id} className="border-t border-white/[0.06]">
                  <td className="py-1">{d.date}</td>
                  <td className="py-1 text-right text-[#ececea]">
                    {d.value} {unit}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  );
}
