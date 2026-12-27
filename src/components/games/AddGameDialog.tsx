import { useEffect, useState } from "react";
import { Check, Loader2, Plus, Search } from "lucide-react";
import { FIELD } from "@/components/trip/formStyles";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { QUIET_BUTTON } from "@/components/hub/parts";
import { getTodayDateKey } from "@/config/widgets";
import type { Games } from "@/hooks/useGames";
import { GAME_STATUSES, searchGames, STATUS_LABEL, type FoundGame } from "@/lib/games";
import type { GameStatus } from "@/types/games";
import { GameCover } from "./GameCover";
import { Segments } from "./Segments";

const STATUSES = GAME_STATUSES.map((id) => ({ id, label: STATUS_LABEL[id] }));

export function AddGameDialog({ games, start, onClose }: { games: Games; start: GameStatus; onClose: () => void }) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState(start);
  const [found, setFound] = useState<{ text: string; results: FoundGame[] | null }>();
  const text = query.trim();

  useEffect(() => {
    if (text.length < 2) return;
    let stale = false;
    const timer = window.setTimeout(() => {
      searchGames(text).then(
        (results) => !stale && setFound({ text, results }),
        () => !stale && setFound({ text, results: null }),
      );
    }, 400);
    return () => {
      stale = true;
      window.clearTimeout(timer);
    };
  }, [text]);
  const answer = found?.text === text ? found.results : undefined;

  function add(game: Partial<FoundGame> & { title: string }) {
    const { price: _price, ...details } = game;
    games.add({ ...details, status, ...(status === "finished" && { finishedOn: getTodayDateKey() }) });
  }
  const own = games.games.some((g) => g.title.toLowerCase() === text.toLowerCase());

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="grid-cols-1 border-line/[0.1] bg-sidebar text-ink sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-lg">Add games</DialogTitle>
          <DialogDescription className="text-ink-soft">Covers and prices are for PC. Anything else can be added by name.</DialogDescription>
        </DialogHeader>
        <Segments label="Add as" options={STATUSES} value={status} onChange={setStatus} />
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted" />
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search games" placeholder="Search games" className={`${FIELD} pl-9`} />
        </div>
        <div className="max-h-[50dvh] min-h-40 overflow-y-auto">
          {text.length >= 2 && (
            <>
              {answer === undefined ? (
                <p role="status" className="flex items-center gap-2 py-3 text-[13px] text-ink-soft">
                  <Loader2 className="h-4 w-4 animate-spin" /> Searching…
                </p>
              ) : answer === null ? (
                <p role="status" className="py-3 text-[13px] text-ink-soft">The game search can’t be reached right now.</p>
              ) : (
                <ul className="space-y-0.5">
                  {answer.map((g) => {
                    const added = games.games.some((x) => x.id === g.id);
                    return (
                      <li key={g.id}>
                        <button type="button" disabled={added} onClick={() => add(g)} className="flex w-full items-center gap-3 rounded-xl px-1.5 py-1.5 text-left hover:bg-line/[0.06] disabled:hover:bg-transparent">
                          <GameCover game={g} className="w-10 shrink-0 rounded-md" />
                          <span className="min-w-0 flex-1">
                            <span className="line-clamp-2 text-[13.5px] font-medium text-ink">{g.title}</span>
                            {g.price > 0 && <span className="text-[12px] text-ink-soft">from ${g.price.toFixed(2)}</span>}
                          </span>
                          {added ? (
                            <span className="flex shrink-0 items-center gap-1 text-[12px] text-ink-soft"><Check className="h-4 w-4" /> Added</span>
                          ) : (
                            <Plus className="h-4 w-4 shrink-0 text-[var(--ws-accent)]" />
                          )}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
              {!own && (
                <Button type="button" variant="outline" className={`mt-2 h-auto min-h-10 max-w-full whitespace-normal ${QUIET_BUTTON}`} onClick={() => add({ title: text })}>
                  <Plus /> Add “{text}” by name
                </Button>
              )}
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
