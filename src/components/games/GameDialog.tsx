import { useState } from "react";
import { ExternalLink, Star } from "lucide-react";
import { ACCENT_BUTTON } from "@/components/hub/parts";
import { FIELD, LABEL } from "@/components/trip/formStyles";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { getTodayDateKey } from "@/config/widgets";
import type { Games } from "@/hooks/useGames";
import { discount, GAME_STATUSES, STATUS_LABEL } from "@/lib/games";
import type { Game } from "@/types/games";
import { GameCover } from "./GameCover";

export function GameDialog({ games, game, onClose }: { games: Games; game: Game; onClose: () => void }) {
  const [draft, setDraft] = useState(game);
  const [hours, setHours] = useState(game.hours?.toString() ?? "");
  const set = (patch: Partial<Game>) => setDraft((prev) => ({ ...prev, ...patch }));
  const time = hours.trim() ? Number(hours.replace(",", ".")) : undefined;
  const badTime = time !== undefined && !(time >= 0 && time < 100_000);
  const price = games.prices[game.priceId ?? ""];

  function save(e: React.FormEvent) {
    e.preventDefault();
    if (badTime) return;
    const { hours: _h, rating, platform, notes, finishedOn, ...rest } = draft;
    games.save({
      ...rest,
      ...(rating && { rating }),
      ...(time !== undefined && { hours: time }),
      ...(platform?.trim() && { platform: platform.trim() }),
      ...(notes?.trim() && { notes: notes.trim() }),
      ...(draft.status === "finished" && { finishedOn: finishedOn || getTodayDateKey() }),
    });
    onClose();
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="grid-cols-1 border-line/[0.1] bg-sidebar text-ink sm:max-w-md">
        <DialogHeader className="flex-row items-end gap-4 text-left">
          <GameCover game={game} className="w-20 shrink-0" />
          <div className="min-w-0">
            <DialogTitle className="pr-6 text-lg leading-snug">{game.title}</DialogTitle>
            <DialogDescription className="mt-1 text-ink-soft">
              {price ? (
                <>
                  ${price.price.toFixed(2)}
                  {discount(price) > 0 && `, ${discount(price)}% off`}
                  {price.price <= price.lowest ? ", its lowest price" : `, lowest was $${price.lowest.toFixed(2)}`}
                </>
              ) : (
                `Added ${new Date(game.addedAt).toLocaleDateString(undefined, { dateStyle: "medium" })}`
              )}
            </DialogDescription>
            {price && (
              <a href={price.url} target="_blank" rel="noreferrer" className="mt-1 inline-flex min-h-8 items-center gap-1.5 text-[12.5px] font-medium text-[var(--ws-accent)] hover:underline">
                See the deal <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
          </div>
        </DialogHeader>
        <form onSubmit={save} className="space-y-3">
          <div role="group" aria-label="Status" className="grid grid-cols-2 gap-1 sm:grid-cols-4">
            {GAME_STATUSES.map((s) => (
              <button key={s} type="button" aria-pressed={draft.status === s} onClick={() => set({ status: s })} className={`h-10 rounded-lg text-[12.5px] font-medium ${draft.status === s ? "bg-[var(--ws-accent)] text-on-accent" : "bg-line/[0.05] text-ink-soft hover:text-ink"}`}>
                {STATUS_LABEL[s]}
              </button>
            ))}
          </div>
          <div role="group" aria-label="Your rating" className="flex">
            {[1, 2, 3, 4, 5].map((n) => (
              <button key={n} type="button" aria-label={`${n} of 5`} aria-pressed={draft.rating === n} onClick={() => set({ rating: draft.rating === n ? undefined : n })} className="flex h-10 w-10 items-center justify-center rounded-lg hover:bg-line/[0.06]">
                <Star className={`h-5 w-5 ${n <= (draft.rating ?? 0) ? "fill-[var(--ws-accent)] text-[var(--ws-accent)]" : "text-ink-muted"}`} />
              </button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor="game-hours" className={LABEL}>Hours played</label>
              <input id="game-hours" value={hours} onChange={(e) => setHours(e.target.value)} inputMode="decimal" aria-invalid={badTime} className={FIELD} />
            </div>
            <div>
              <label htmlFor="game-platform" className={LABEL}>Played on</label>
              <input id="game-platform" value={draft.platform ?? ""} onChange={(e) => set({ platform: e.target.value })} list="game-platforms" maxLength={30} placeholder="PC" className={FIELD} />
              <datalist id="game-platforms">
                {["PC", "PS5", "Xbox", "Switch", "Steam Deck", "Phone"].map((p) => <option key={p} value={p} />)}
              </datalist>
            </div>
          </div>
          {badTime && <p className="text-[12px] text-warn">Hours should be a number.</p>}
          {draft.status === "finished" && (
            <div>
              <label htmlFor="game-finished" className={LABEL}>Finished on</label>
              <input id="game-finished" type="date" value={draft.finishedOn ?? getTodayDateKey()} onChange={(e) => set({ finishedOn: e.target.value })} className={FIELD} />
            </div>
          )}
          <div>
            <label htmlFor="game-notes" className={LABEL}>Notes</label>
            <textarea id="game-notes" value={draft.notes ?? ""} onChange={(e) => set({ notes: e.target.value })} rows={2} maxLength={1000} placeholder="Where you left off, what you thought" className={FIELD} />
          </div>
          <div className="flex justify-between gap-2">
            <Button type="button" variant="destructive" onClick={() => { games.remove(game.id); onClose(); }}>Delete</Button>
            <Button type="submit" disabled={badTime} className={ACCENT_BUTTON}>Save</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
