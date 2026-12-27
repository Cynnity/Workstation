import { useState } from "react";
import { badgeLabel, badgeStep } from "@/lib/deadlock";
import type { Match } from "@/types/games";

/** Rank after each ranked match, oldest first. */
export function RankChart({ matches, ranks }: { matches: Match[]; ranks: Record<string, string> }) {
  const [hovered, setHovered] = useState<number | null>(null);
  const steps = matches.map((m) => badgeStep(m.badge));
  const low = Math.min(...steps) - 0.6;
  const high = Math.max(...steps) + 0.6;
  const points = matches.map((m, i) => ({
    m,
    x: (i / Math.max(1, matches.length - 1)) * 100,
    y: (1 - (steps[i] - low) / (high - low)) * 100,
  }));
  const index = Math.min(hovered ?? points.length - 1, points.length - 1);
  const shown = points[index];
  const line = points.map((p) => `${p.x},${p.y}`).join(" ");
  const label = (m: Match) =>
    `${badgeLabel(m.badge, ranks)}, ${new Date(m.start).toLocaleDateString(undefined, { month: "short", day: "numeric" })}`;
  const ends = [
    { badge: matches[steps.indexOf(Math.max(...steps))].badge, top: ((0.6) / (high - low)) * 100 },
    { badge: matches[steps.indexOf(Math.min(...steps))].badge, top: (1 - 0.6 / (high - low)) * 100 },
  ].filter((e, i, all) => i === 0 || e.badge !== all[0].badge);

  return (
    <figure>
      <figcaption className="flex items-baseline justify-between gap-3 text-[12px]">
        <span className="text-ink-soft">Rank over the last {matches.length} ranked matches</span>
        <span className="shrink-0 font-medium text-ink">{label(shown.m)}</span>
      </figcaption>
      <div
        role="slider"
        tabIndex={0}
        aria-label="Rank after each ranked match"
        aria-valuemin={0}
        aria-valuemax={points.length - 1}
        aria-valuenow={index}
        aria-valuetext={label(shown.m)}
        className="relative mt-3 h-28 touch-pan-y rounded"
        onPointerMove={(e) => {
          const box = e.currentTarget.getBoundingClientRect();
          const at = Math.round(((e.clientX - box.left) / box.width) * (points.length - 1));
          setHovered(Math.min(points.length - 1, Math.max(0, at)));
        }}
        onPointerLeave={() => setHovered(null)}
        onBlur={() => setHovered(null)}
        onKeyDown={(e) => {
          const move = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
          if (!move) return;
          e.preventDefault();
          setHovered(Math.min(points.length - 1, Math.max(0, index + move)));
        }}
      >
        {ends.map((end) => (
          <span key={end.badge} aria-hidden className="absolute inset-x-0 border-t border-line/[0.09]" style={{ top: `${end.top}%` }}>
            <span className="absolute top-0.5 left-0 text-[10.5px] text-ink-muted">{badgeLabel(end.badge, ranks)}</span>
          </span>
        ))}
        <svg aria-hidden viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full overflow-visible">
          <polyline points={line} fill="none" stroke="var(--ws-accent)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
        </svg>
        {hovered !== null && <span aria-hidden className="absolute inset-y-0 w-px bg-line/[0.25]" style={{ left: `${shown.x}%` }} />}
        <span
          aria-hidden
          className="absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[var(--ws-accent)] ring-2 ring-[var(--bg-card)]"
          style={{ left: `${shown.x}%`, top: `${shown.y}%` }}
        />
      </div>
    </figure>
  );
}
