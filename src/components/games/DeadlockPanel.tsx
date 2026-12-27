import { useMemo, useState } from "react";
import { Crosshair, ExternalLink, RefreshCw, Settings2 } from "lucide-react";
import { AnimatedNumber } from "@/components/AnimatedNumber";
import { ACCENT_BUTTON, ICON_BUTTON, Panel, QUIET_BUTTON } from "@/components/hub/parts";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { Games } from "@/hooks/useGames";
import { useNow } from "@/hooks/useNow";
import {
  badgeImage, badgeLabel, byHero, currentStreak, matchUrl, profileUrl, rankHistory, recordOf,
} from "@/lib/deadlock";
import type { DeadlockAssets, Match } from "@/types/games";
import { ConnectDialog } from "./ConnectDialog";
import { RankChart } from "./RankChart";
import { Segments } from "./Segments";

const RANGES = [
  { id: "20", label: "Last 20" },
  { id: "30d", label: "30 days" },
  { id: "all", label: "All" },
] as const;
type Range = (typeof RANGES)[number]["id"];
const PAGE = 8;

function inRange(matches: Match[], range: Range, now: number): Match[] {
  if (range === "20") return matches.slice(0, 20);
  if (range === "all") return matches;
  return matches.filter((m) => now - m.start < 30 * 86_400_000);
}

const souls = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(n));
const signed = (n: number) => (n > 0 ? `+${n}` : `−${Math.abs(n)}`);

export function HeroIcon({ hero, assets, className = "h-9 w-9" }: { hero: number; assets: DeadlockAssets | null; className?: string }) {
  const icon = assets?.heroes[hero]?.icon;
  return icon ? (
    <img src={icon} alt="" loading="lazy" crossOrigin="anonymous" className={`shrink-0 rounded-lg bg-line/[0.06] object-cover ${className}`} />
  ) : (
    <span className={`shrink-0 rounded-lg bg-line/[0.06] ${className}`} />
  );
}

/** W or L, never by color alone. */
export function ResultTile({ won }: { won: boolean | null }) {
  return (
    <span
      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-[11px] font-bold ${
        won === null ? "bg-line/[0.08] text-ink-soft" : won ? "bg-good/15 text-good" : "bg-danger/15 text-danger"
      }`}
    >
      {won === null ? "–" : won ? "W" : "L"}
    </span>
  );
}

function Stat({ value, label }: { value: React.ReactNode; label: string }) {
  return (
    <div className="min-w-0 rounded-xl bg-line/[0.035] px-3 py-2.5">
      <div className="truncate text-[20px] font-semibold tracking-tight text-ink tabular-nums">{value}</div>
      <div className="truncate text-[12px] text-ink-soft">{label}</div>
    </div>
  );
}

export function DeadlockPanel({ games }: { games: Games }) {
  const { player, deadlock } = games;
  const { data, assets, busy, error } = deadlock;
  const now = useNow(60_000);
  const [connecting, setConnecting] = useState(false);
  const [range, setRange] = useState<Range>("20");
  const [shown, setShown] = useState(PAGE);

  const all = data?.matches;
  const view = useMemo(() => {
    const list = inRange(all ?? [], range, now);
    return { list, record: recordOf(list), heroes: byHero(list).slice(0, 5) };
  }, [all, range, now]);
  const trend = useMemo(() => rankHistory(all ?? []), [all]);
  const streak = currentStreak(all ?? []);
  const midnight = new Date(now).setHours(0, 0, 0, 0);
  const today = recordOf((all ?? []).filter((m) => m.start >= midnight));

  const dialog = connecting && (
    <ConnectDialog player={player} onConnect={games.connect} onClose={() => setConnecting(false)} />
  );

  if (!player) {
    return (
      <Panel icon={Crosshair} title="Deadlock">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <p className="max-w-md text-[13px] leading-relaxed text-ink-soft">
            Your rank, win rate, best heroes and every match, from the same open data Statlocker uses.
          </p>
          <Button size="lg" className={ACCENT_BUTTON} onClick={() => setConnecting(true)}>Connect</Button>
        </div>
        {dialog}
      </Panel>
    );
  }

  const heroName = (id: number) => assets?.heroes[id]?.name ?? "Hero";
  const ranks = assets?.ranks ?? {};
  return (
    <Panel
      icon={Crosshair}
      title="Deadlock"
      action={
        <div className="flex items-center">
          <a href={profileUrl(player.id)} target="_blank" rel="noreferrer" aria-label="Open on Statlocker" title="Open on Statlocker" className={ICON_BUTTON}>
            <ExternalLink className="h-4 w-4" />
          </a>
          <button type="button" onClick={deadlock.refresh} disabled={busy} aria-label="Refresh stats" title="Refresh stats" className={ICON_BUTTON}>
            <RefreshCw className={`h-4 w-4 ${busy ? "animate-spin" : ""}`} />
          </button>
          <button type="button" onClick={() => setConnecting(true)} aria-label="Change player" title="Change player" className={ICON_BUTTON}>
            <Settings2 className="h-4 w-4" />
          </button>
        </div>
      }
    >
      <div className="flex items-center gap-4">
        {data && data.badge > 0 && (
          <img src={badgeImage(data.badge)} alt="" crossOrigin="anonymous" className="h-20 w-20 shrink-0 object-contain drop-shadow-lg" />
        )}
        <div className="min-w-0">
          <p className="flex min-w-0 items-center gap-2 text-[13px] text-ink-soft">
            {player.avatar && <img src={player.avatar} alt="" className="h-5 w-5 shrink-0 rounded" />}
            <span className="truncate">{player.name}</span>
          </p>
          <p className="truncate text-[24px] leading-tight font-semibold tracking-tight text-ink">
            {data ? badgeLabel(data.badge, ranks) : "Loading…"}
          </p>
          <p className="text-[12.5px] text-ink-soft">
            {today.played > 0 && `Today ${today.wins}–${today.losses}`}
            {today.played > 0 && streak && streak.count > 1 && " · "}
            {streak && streak.count > 1 && `${streak.count} ${streak.won ? "wins" : "losses"} in a row`}
          </p>
        </div>
      </div>

      {error && (
        <p role="status" className="mt-3 rounded-lg bg-line/[0.04] px-3 py-2 text-[12.5px] text-ink-soft">
          {error}
          {data && ` Showing what was saved ${new Date(data.fetchedAt).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}.`}
        </p>
      )}

      {!data ? (
        busy && <Skeleton className="skeleton-shimmer mt-4 h-40 rounded-xl bg-line/[0.03]" />
      ) : data.matches.length === 0 ? (
        <p className="mt-4 text-[13px] text-ink-soft">
          There are no stored matches for this account yet. Opening your profile on Statlocker can help it get picked up.
        </p>
      ) : (
        <>
          <div className="mt-4 mb-3">
            <Segments label="Which matches" options={RANGES} value={range} onChange={(r) => { setRange(r); setShown(PAGE); }} />
          </div>
          {view.list.length === 0 ? (
            <p className="py-3 text-[13px] text-ink-soft">No matches in the last 30 days.</p>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                <Stat label="Win rate" value={view.record.winRate === null ? "–" : <AnimatedNumber value={view.record.winRate} format={(n) => `${Math.round(n)}%`} />} />
                <Stat label="Won and lost" value={`${view.record.wins}–${view.record.losses}`} />
                <Stat label="KDA" value={view.record.kda.toFixed(2)} />
                <Stat label={view.record.played === 1 ? "Match" : "Matches"} value={view.record.played} />
              </div>

              <div className="mt-5 grid grid-cols-1 gap-x-8 gap-y-5 lg:grid-cols-2">
                <div className="min-w-0 space-y-5">
                  {trend.length > 1 && <RankChart matches={trend} ranks={ranks} />}
                  <div>
                    <h3 className="mb-1 text-[12px] text-ink-soft">Most played heroes</h3>
                    <ul className="divide-y divide-line/[0.06]">
                      {view.heroes.map((h) => (
                        <li key={h.hero} className="flex items-center gap-3 py-2">
                          <HeroIcon hero={h.hero} assets={assets} />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-baseline justify-between gap-2 text-[13px]">
                              <span className="truncate font-medium text-ink">{heroName(h.hero)}</span>
                              <span className="shrink-0 text-ink tabular-nums">{h.winRate === null ? "–" : `${h.winRate}%`}</span>
                            </div>
                            <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-line/[0.08]" aria-hidden>
                              <div className="h-full rounded-full bg-[var(--ws-accent)]" style={{ width: `${h.winRate ?? 0}%` }} />
                            </div>
                            <div className="mt-1 text-[12px] text-ink-soft tabular-nums">
                              {h.played} {h.played === 1 ? "match" : "matches"} · {h.kda.toFixed(1)} KDA
                            </div>
                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
                <div className="min-w-0">
                  <h3 className="mb-1 text-[12px] text-ink-soft">Matches</h3>
                  <ul className="divide-y divide-line/[0.06]">
                    {view.list.slice(0, shown).map((m) => (
                      <li key={m.id}>
                       <a
                        href={matchUrl(m.id)}
                        target="_blank"
                        rel="noreferrer"
                        title="Open on Statlocker"
                        className="-mx-2 flex items-center gap-2.5 rounded-lg px-2 py-2 transition-colors hover:bg-line/[0.05]"
                       >
                        <ResultTile won={m.won} />
                        <HeroIcon hero={m.hero} assets={assets} />
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-[13px] font-medium text-ink">{heroName(m.hero)}</div>
                          <div className="truncate text-[12px] text-ink-soft">
                            {new Date(m.start).toLocaleDateString(undefined, { month: "short", day: "numeric" })} · {Math.round(m.seconds / 60)} min{m.ranked && " · Ranked"}
                          </div>
                        </div>
                        <div className="shrink-0 text-right tabular-nums">
                          <div className="text-[13px] font-medium text-ink">{m.kills}/{m.deaths}/{m.assists}</div>
                          <div className="text-[12px] text-ink-soft">
                            {souls(m.souls)}{m.delta !== 0 && ` · ${signed(m.delta)}`}
                          </div>
                        </div>
                       </a>
                      </li>
                    ))}
                  </ul>
                  {view.list.length > shown && (
                    <Button variant="outline" className={`mt-2 w-full ${QUIET_BUTTON}`} onClick={() => setShown(shown + 20)}>
                      Show more
                    </Button>
                  )}
                </div>
              </div>
            </>
          )}
          <p className="mt-4 text-[12px] text-ink-muted">
            From the community-run <a href="https://deadlock-api.com" target="_blank" rel="noreferrer" className="underline underline-offset-2 hover:text-ink">Deadlock API</a>. Some matches can be missing.
          </p>
        </>
      )}
      {dialog}
    </Panel>
  );
}
