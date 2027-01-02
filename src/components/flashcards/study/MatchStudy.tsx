import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { useTicking } from "@/hooks/useTicking";
import { matchTiles, type Tile } from "@/lib/flashcardStudy";
import { Finish, StudyPage } from "../parts";
import { useSession, type StudyProps } from "./shared";

const PENALTY_MS = 1000;
const MISS_MS = 500;
const seconds = (ms: number) => `${(ms / 1000).toFixed(1)} s`;

function Clock({ since, penalty }: { since: number; penalty: number }) {
  useTicking(true);
  return (
    <span className="px-2 text-[14px] font-medium text-ink tabular-nums">
      {Math.max(0, Math.floor((Date.now() - since + penalty) / 1000))} s
    </span>
  );
}

export function MatchStudy({ flashcards, set, cards, onExit }: StudyProps) {
  const studied = useSession(flashcards);
  const [tiles, setTiles] = useState<Tile[]>(() => matchTiles(cards));
  const [since, setSince] = useState(() => Date.now());
  const [penalty, setPenalty] = useState(0);
  const [picked, setPicked] = useState<Tile | null>(null);
  const [miss, setMiss] = useState<[string, string] | null>(null);
  const [gone, setGone] = useState<string[]>([]);
  const [result, setResult] = useState<{ ms: number; before?: number } | null>(null);
  const pairs = tiles.length / 2;
  const best = flashcards.progress.sets.find((s) => s.id === set.id)?.best;

  useEffect(() => {
    if (!miss) return;
    const timer = window.setTimeout(() => setMiss(null), MISS_MS);
    return () => window.clearTimeout(timer);
  }, [miss]);

  function pick(tile: Tile) {
    if (miss || gone.includes(tile.pair)) return;
    studied();
    if (!picked) return setPicked(tile);
    setPicked(null);
    if (picked.key === tile.key) return;
    if (picked.pair !== tile.pair) {
      setMiss([picked.key, tile.key]);
      setPenalty((p) => p + PENALTY_MS);
      return;
    }
    const matched = [...gone, tile.pair];
    setGone(matched);
    if (matched.length < pairs) return;
    const ms = Date.now() - since + penalty;
    // Only a game with as many pairs is a fair comparison
    const before = best && best[1] === pairs ? best[0] : undefined;
    setResult({ ms, before });
    if (before === undefined || ms < before) flashcards.patchSetProgress(set.id, { best: [ms, pairs] });
  }
  function restart() {
    setTiles(matchTiles(cards));
    setSince(Date.now());
    setPenalty(0);
    setPicked(null);
    setGone([]);
    setResult(null);
  }

  if (result) {
    const isBest = result.before === undefined || result.ms < result.before;
    return (
      <StudyPage title="Match" detail={set.title} onExit={onExit}>
        <Finish
          title={seconds(result.ms)}
          hint={isBest ? (result.before === undefined ? "Your first time. Try to beat it." : `A new best, ${seconds(result.before - result.ms)} faster.`) : `Your best is ${seconds(result.before!)}.`}
        >
          <Button autoFocus variant="accent" onClick={restart}>Play again</Button>
          <Button variant="ghost" onClick={onExit}>Done</Button>
        </Finish>
      </StudyPage>
    );
  }

  return (
    <StudyPage
      title="Match"
      detail={best && best[1] === pairs ? `Best: ${seconds(best[0])}` : "Tap a term, then its definition"}
      onExit={onExit}
      tools={<Clock since={since} penalty={penalty} />}
    >
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
        {tiles.map((tile) => {
          const away = gone.includes(tile.pair);
          const wrong = miss?.includes(tile.key);
          return (
            <button
              key={tile.key}
              type="button"
              aria-pressed={picked?.key === tile.key}
              onClick={() => pick(tile)}
              disabled={away}
              title={tile.text}
              className={`flex h-[clamp(5.5rem,15dvh,8rem)] items-center justify-center overflow-hidden rounded-xl border px-2 text-center text-[13px] leading-tight text-ink transition-[opacity,background-color,border-color] duration-200 ${
                away
                  ? "border-transparent opacity-0"
                  : wrong
                    ? "border-danger bg-danger/10"
                    : picked?.key === tile.key
                      ? "border-[var(--ws-accent)] bg-[var(--ws-accent-soft)]"
                      : "border-line/[0.1] bg-card hover:bg-line/[0.05]"
              }`}
            >
              <span className="line-clamp-5 w-full break-words hyphens-auto">{tile.text}</span>
            </button>
          );
        })}
      </div>
      <p role="status" className="text-center text-[12px] text-ink-muted">
        {miss ? "Not a pair: 1 second added" : `${gone.length} of ${pairs} pairs`}
      </p>
    </StudyPage>
  );
}
