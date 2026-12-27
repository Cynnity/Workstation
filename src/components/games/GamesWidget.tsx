import type { Games } from "@/hooks/useGames";
import { badgeImage, badgeLabel, recordOf } from "@/lib/deadlock";
import { ResultTile } from "./DeadlockPanel";
import { GameCover } from "./GameCover";

/** Deadlock rank and last results; without it, the games being played. */
export function GamesWidget({ games, wide, onOpen }: { games: Games; wide: boolean; onOpen: () => void }) {
  const { data, assets } = games.deadlock;
  const playing = games.games.filter((g) => g.status === "playing").slice(0, wide ? 5 : 2);
  const recent = data?.matches.slice(0, wide ? 8 : 4) ?? [];
  const record = recordOf(data?.matches.slice(0, 20) ?? []);
  return (
    <button type="button" onClick={onOpen} title="Open Games" className="mt-auto w-full pt-2.5 text-left transition-opacity hover:opacity-90">
      {data && recent.length > 0 ? (
        <>
          <span className="flex items-center gap-3">
            {data.badge > 0 && <img src={badgeImage(data.badge)} alt="" crossOrigin="anonymous" className="h-12 w-12 shrink-0 object-contain" />}
            <span className="min-w-0">
              <span className="block truncate text-[16px] font-semibold text-ink">{badgeLabel(data.badge, assets?.ranks ?? {})}</span>
              {record.winRate !== null && <span className="block truncate text-[12px] text-ink-soft">{record.winRate}% of the last {record.played} won</span>}
            </span>
          </span>
          <span className="mt-2.5 flex gap-1">
            {recent.map((m) => <ResultTile key={m.id} won={m.won} />)}
          </span>
        </>
      ) : playing.length > 0 ? (
        <span className="flex gap-2">
          {playing.map((g) => <GameCover key={g.id} game={g} className="w-14 shrink-0 rounded-lg" />)}
        </span>
      ) : (
        <span className="text-[13px] text-ink-soft">Track your games and Deadlock rank</span>
      )}
    </button>
  );
}
