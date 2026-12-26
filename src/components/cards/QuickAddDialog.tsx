import { useEffect, useRef, useState } from "react";
import { Loader2, Upload, X } from "lucide-react";
import { CardImage } from "@/components/cards/CardImage";
import { useConfirm } from "@/components/ConfirmDialog";
import { useToast } from "@/components/ToastProvider";
import { FIELD, LABEL } from "@/components/trip/formStyles";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { CardCollection } from "@/hooks/useCardCollection";
import type { StagedCard, StagedCards } from "@/hooks/useStagedCards";
import { formatCurrency } from "@/lib/budget";
import { parseQuickEntry } from "@/lib/cardImport";
import { CARD_GAMES, finishLabel } from "@/lib/cards";
import { listSets, type CardSet } from "@/lib/cardSources";
import type { CardGame } from "@/types/cards";

const EXAMPLES: Record<CardGame, string> = {
  pokemon: "4/102, or MEW 25",
  riftbound: "OGN 30",
  magic: "MSC 806",
};
const PAGE = 40;

const priceOf = (row: StagedCard) =>
  (row.quote?.usd[row.finish ?? ""] ?? 0) * row.qty;

interface QuickAddDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  staged: StagedCards;
  onAdd: CardCollection["addCards"];
  onImport: () => void;
}

export function QuickAddDialog({
  open,
  onOpenChange,
  staged,
  onAdd,
  onImport,
}: QuickAddDialogProps) {
  const [game, setGame] = useState<CardGame>("pokemon");
  const [set, setSet] = useState("");
  const [sets, setSets] = useState<CardSet[]>([]);
  const [entry, setEntry] = useState("");
  const [shown, setShown] = useState(PAGE);
  const entryRef = useRef<HTMLInputElement>(null);
  const confirm = useConfirm();
  const { show } = useToast();
  const { rows } = staged;

  useEffect(() => {
    if (!open) return;
    let stale = false;
    setSets([]);
    // Without the list you can still type a set's code with the number
    listSets(game).then(
      (list) => !stale && setSets(list),
      () => {},
    );
    return () => {
      stale = true;
    };
  }, [open, game]);

  const ready = rows.filter((r) => r.status === "ready" && r.quote);
  const looking = rows.filter((r) => r.status === "looking").length;
  const failed = rows.filter((r) => r.status === "failed").length;
  const attention = rows.length - ready.length - looking - failed;
  const readyCount = ready.reduce((sum, r) => sum + r.qty, 0);
  const total = ready.reduce((sum, r) => sum + priceOf(r), 0);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const request = parseQuickEntry(entry, game, set);
    if (!request) return;
    staged.add([request]);
    setEntry("");
    entryRef.current?.focus();
  }

  function addReady() {
    // Oldest first, so the newest entry ends up on top
    onAdd(
      [...ready].reverse().map((row) => ({
        card: {
          ...row.quote!.card,
          finish: row.finish ?? row.quote!.finishes[0],
          condition: row.condition,
          qty: row.qty,
          paidUsd: row.paidUsd,
          notes: row.notes,
        },
        quote: Object.keys(row.quote!.usd).length > 0 ? row.quote : undefined,
      })),
    );
    staged.remove(ready.map((r) => r.id));
    show({
      message: `${readyCount} ${readyCount === 1 ? "card" : "cards"} added`,
      detail: "In your collection",
      durationMs: 4_000,
    });
    if (ready.length === rows.length) onOpenChange(false);
  }

  async function clear() {
    const ok =
      rows.length < 3 ||
      (await confirm({
        title: "Clear this list?",
        description: `${rows.length} entries that haven’t been added yet will be removed. Your collection stays as it is.`,
        confirmLabel: "Clear list",
      }));
    if (ok) staged.remove(rows.map((r) => r.id));
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="flex h-[90dvh] max-h-[760px] flex-col gap-3 overflow-hidden border-line/[0.1] bg-sidebar text-ink sm:max-w-2xl"
        onOpenAutoFocus={(e) => {
          e.preventDefault();
          entryRef.current?.focus();
        }}
      >
        <DialogHeader className="pr-8">
          <DialogTitle>Quick add</DialogTitle>
          <DialogDescription className="text-ink-soft">
            Type a number, press Enter. Add x3 for three, f for foil, r for
            reverse holo.
          </DialogDescription>
        </DialogHeader>

        <div role="group" aria-label="Game" className="flex gap-1.5">
          {CARD_GAMES.map((g) => (
            <button
              key={g.id}
              type="button"
              aria-pressed={game === g.id}
              onClick={() => {
                setGame(g.id);
                setSet("");
              }}
              className={`flex-1 rounded-lg border px-2 py-1.5 text-[12.5px] font-medium transition-colors ${
                game === g.id
                  ? "border-[var(--ws-accent)] bg-[var(--ws-accent-soft)] text-ink"
                  : "border-line/[0.08] text-ink-soft hover:text-ink"
              }`}
            >
              {g.label}
            </button>
          ))}
        </div>

        <form onSubmit={submit} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] items-end gap-2">
          <label className="min-w-0">
            <span className={LABEL}>Set (optional)</span>
            <input
              list="quick-add-sets"
              value={set}
              onChange={(e) => setSet(e.target.value)}
              onFocus={(e) => e.target.select()}
              placeholder="Same set for all"
              autoComplete="off"
              className={FIELD}
            />
            <datalist id="quick-add-sets">
              {sets.map((s) => (
                <option key={s.id} value={s.code ? `${s.name} (${s.code.toUpperCase()})` : s.name} />
              ))}
            </datalist>
          </label>
          <label className="min-w-0">
            <span className={LABEL}>Card number</span>
            <input
              ref={entryRef}
              value={entry}
              onChange={(e) => setEntry(e.target.value)}
              placeholder={set ? "25 x3" : EXAMPLES[game]}
              autoComplete="off"
              autoCapitalize="characters"
              autoCorrect="off"
              spellCheck={false}
              enterKeyHint="next"
              className={FIELD}
            />
          </label>
          <Button type="submit" variant="outline" className="h-9">
            Find
          </Button>
        </form>

        <p role="status" className="min-h-4 text-[12px] text-ink-soft">
          {looking > 0
            ? `Looking up ${looking}…`
            : attention > 0
              ? `${attention} ${attention === 1 ? "needs" : "need"} your attention`
              : ""}
          {failed > 0 && (
            <>
              {(looking > 0 || attention > 0) && " · "}
              {failed} couldn’t be checked.{" "}
              <button
                type="button"
                onClick={staged.retryFailed}
                className="font-medium text-[var(--ws-accent)] hover:underline"
              >
                Try again
              </button>
            </>
          )}
        </p>

        <div className="min-h-0 flex-1 overflow-y-auto">
          {rows.length === 0 ? (
            <div className="grid justify-items-center gap-3 px-4 py-8 text-center">
              <p className="max-w-sm text-[13px] leading-relaxed text-ink-soft">
                Cards you type show up here first, so you can check them before
                they go into your collection.
              </p>
              <Button variant="outline" className="gap-1.5" onClick={onImport}>
                <Upload /> Import a file from another app
              </Button>
            </div>
          ) : (
            <ul className="grid grid-cols-1 gap-1.5">
              {rows.slice(0, shown).map((row) => (
                <Row key={row.id} row={row} staged={staged} />
              ))}
            </ul>
          )}
          {rows.length > shown && (
            <Button
              variant="ghost"
              className="mt-2 w-full"
              onClick={() => setShown((n) => n + PAGE)}
            >
              Show more ({rows.length - shown})
            </Button>
          )}
        </div>

        {rows.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line/[0.08] pt-3">
            <Button variant="ghost" onClick={() => void clear()}>
              Clear list
            </Button>
            <Button
              disabled={ready.length === 0}
              onClick={addReady}
              className="bg-[var(--ws-accent)] text-on-accent hover:brightness-110"
            >
              Add {readyCount} {readyCount === 1 ? "card" : "cards"}
              {total > 0 && ` · ${formatCurrency(total, true)}`}
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function Row({ row, staged }: { row: StagedCard; staged: StagedCards }) {
  const { quote } = row;
  const name = quote?.card.name ?? row.label;
  return (
    <li className="min-w-0 rounded-xl border border-line/[0.08] p-2">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 sm:flex-nowrap">
        {quote ? (
          <CardImage card={quote.card} className="!w-10 shrink-0" />
        ) : (
          row.status === "looking" && (
            <Loader2 aria-hidden className="h-4 w-4 shrink-0 animate-spin text-ink-muted" />
          )
        )}
        <div className="min-w-0 flex-1">
          <p className="truncate text-[13px] font-medium text-ink">{name}</p>
          <p className="truncate text-[11px] text-ink-soft">
            {quote
              ? [
                  quote.card.setName,
                  `#${quote.card.number}`,
                  row.condition !== "NM" && row.condition,
                ]
                  .filter(Boolean)
                  .join(" · ")
              : {
                  looking: "Looking it up",
                  choose: "Which one is it?",
                  missing: "Not found. Check the number, or use Add card to search.",
                  failed: "Couldn’t reach the card list",
                  ready: "",
                }[row.status]}
          </p>
        </div>
        {quote && (
          <div className="order-last flex w-full items-center gap-1.5 sm:order-none sm:w-auto sm:shrink-0">
            <select
              aria-label={`Version of ${name}`}
              value={row.finish}
              onChange={(e) => staged.patch(row.id, (r) => ({ ...r, finish: e.target.value }))}
              className={`${FIELD} !px-2 !py-1.5 !text-[12px] sm:!w-44`}
            >
              {quote.finishes.map((f) => (
                <option key={f} value={f}>
                  {finishLabel(f)}
                  {quote.usd[f] !== undefined && ` · ${formatCurrency(quote.usd[f], true)}`}
                </option>
              ))}
            </select>
            <input
              type="number"
              inputMode="numeric"
              min={1}
              aria-label={`Quantity of ${name}`}
              value={row.qty || ""}
              onFocus={(e) => e.target.select()}
              onChange={(e) =>
                staged.patch(row.id, (r) => ({ ...r, qty: Math.max(0, Math.trunc(Number(e.target.value))) }))
              }
              onBlur={() => staged.patch(row.id, (r) => ({ ...r, qty: r.qty || 1 }))}
              className={`${FIELD} !w-14 shrink-0 !px-2 !py-1.5 text-center !text-[12px]`}
            />
          </div>
        )}
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={`Remove ${name}`}
          onClick={() => staged.remove([row.id])}
        >
          <X />
        </Button>
      </div>
      {row.status === "choose" && (
        <ul className="mt-2 flex gap-2 overflow-x-auto pb-1">
          {row.choices?.map((choice) => (
            <li key={choice.card.cardId} className="w-20 shrink-0">
              <button
                type="button"
                onClick={() => void staged.choose(row.id, choice)}
                className="block w-full rounded-lg p-0.5 text-left hover:bg-line/[0.06]"
              >
                <CardImage card={choice.card} />
                <span className="mt-1 block truncate text-[11px] text-ink">{choice.card.name}</span>
                <span className="block truncate text-[10px] text-ink-soft">
                  {choice.card.setName}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}
