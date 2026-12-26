import { useEffect, useRef, useState } from "react";
import { Loader2, Search } from "lucide-react";
import { CardForm } from "@/components/cards/CardForm";
import { CardImage } from "@/components/cards/CardImage";
import { useToast } from "@/components/ToastProvider";
import { FIELD } from "@/components/trip/formStyles";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { CardCollection } from "@/hooks/useCardCollection";
import { formatCurrency } from "@/lib/budget";
import { CARD_GAMES } from "@/lib/cards";
import { fetchQuote, searchCards } from "@/lib/cardSources";
import type { CardGame, CardQuote, CardRef } from "@/types/cards";

const EXAMPLES: Record<CardGame, string> = {
  pokemon: "charizard 4/102, or pikachu 151",
  riftbound: "jinx, or ahri origins",
  magic: "lightning bolt, or sol ring commander",
};

interface Result {
  card: CardRef;
  quote?: CardQuote;
}

interface AddCardDialogProps {
  open: boolean;
  wish: boolean;
  onOpenChange: (open: boolean) => void;
  onAdd: CardCollection["addCard"];
}

function priceRange(quote?: CardQuote): string | null {
  const prices = Object.values(quote?.usd ?? {});
  if (prices.length === 0) return null;
  const low = Math.min(...prices);
  return `${prices.length > 1 ? "from " : ""}${formatCurrency(low, true)}`;
}

export function AddCardDialog({ open, wish, onOpenChange, onAdd }: AddCardDialogProps) {
  const [game, setGame] = useState<CardGame>("pokemon");
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Result[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [picked, setPicked] = useState<Result | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const { show } = useToast();

  useEffect(() => {
    const text = query.trim();
    setError(null);
    if (text.length < 2) {
      setResults(null);
      setSearching(false);
      return;
    }
    let stale = false;
    setSearching(true);
    const timer = window.setTimeout(() => {
      searchCards(game, text)
        .then(
          (found) => !stale && setResults(found),
          () => {
            if (stale) return;
            setResults(null);
            setError(
              navigator.onLine
                ? "The card list didn’t answer. Try again in a moment."
                : "You’re offline. Searching needs a connection.",
            );
          },
        )
        .finally(() => !stale && setSearching(false));
    }, 400);
    return () => {
      stale = true;
      window.clearTimeout(timer);
    };
  }, [game, query]);

  async function pick(result: Result) {
    setPicked(result);
    if (result.quote) return;
    // An unknown price doesn't stop the card from being added
    const quote = await fetchQuote(result.card).catch(
      (): CardQuote => ({ card: result.card, finishes: ["normal", "holofoil"], usd: {} }),
    );
    setPicked((now) => (now === result ? { card: quote.card, quote } : now));
  }

  const card = picked?.card;

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        onOpenChange(next);
        if (!next) setPicked(null);
      }}
    >
      <DialogContent
        className="flex h-[90dvh] max-h-[720px] flex-col overflow-hidden border-line/[0.1] bg-sidebar text-ink sm:max-w-2xl"
        onOpenAutoFocus={(e) => {
          e.preventDefault();
          searchRef.current?.focus();
        }}
      >
        <DialogHeader className="pr-8">
          <DialogTitle>{card ? card.name : "Add a card"}</DialogTitle>
          <DialogDescription className="text-ink-soft">
            {card
              ? [card.setName, card.number && `#${card.number}`, card.rarity]
                  .filter(Boolean)
                  .join(" · ")
              : "Search by name or number, and add the set to narrow it down."}
          </DialogDescription>
        </DialogHeader>

        {card ? (
          <div className="grid min-h-0 flex-1 content-start gap-4 overflow-y-auto sm:grid-cols-[240px_minmax(0,1fr)]">
            <div className="mx-auto w-40 sm:w-full">
              <CardImage card={card} large />
            </div>
            {picked?.quote ? (
              <CardForm
                key={card.cardId}
                initial={{
                  finish: picked.quote.finishes[0],
                  condition: "NM",
                  qty: 1,
                  wish,
                }}
                finishes={picked.quote.finishes}
                usd={picked.quote.usd}
                submitLabel={(w) => (w ? "Add to wishlist" : "Add to collection")}
                cancelLabel="Back"
                onCancel={() => setPicked(null)}
                onSubmit={(details) => {
                  const quote = picked.quote!;
                  const known = Object.keys(quote.usd).length > 0;
                  onAdd({ ...quote.card, ...details }, known ? quote : undefined);
                  show({
                    key: "card-added",
                    message: `${card.name} added`,
                    detail: details.wish ? "On your wishlist" : "In your collection",
                    durationMs: 3_000,
                  });
                  setPicked(null);
                }}
              />
            ) : (
              <p role="status" className="flex items-center gap-2 text-[13px] text-ink-soft">
                <Loader2 className="h-4 w-4 animate-spin" /> Getting the price…
              </p>
            )}
          </div>
        ) : (
          <>
            <div role="group" aria-label="Game" className="flex gap-1.5">
              {CARD_GAMES.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  aria-pressed={game === g.id}
                  onClick={() => {
                    setGame(g.id);
                    setResults(null);
                    searchRef.current?.focus();
                  }}
                  className={`flex-1 rounded-lg border px-2 py-2 text-[12.5px] font-medium transition-colors ${
                    game === g.id
                      ? "border-[var(--ws-accent)] bg-[var(--ws-accent-soft)] text-ink"
                      : "border-line/[0.08] text-ink-soft hover:text-ink"
                  }`}
                >
                  {g.label}
                </button>
              ))}
            </div>
            <div className="relative">
              <Search
                aria-hidden
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-ink-muted"
              />
              <input
                ref={searchRef}
                type="search"
                aria-label="Search cards"
                autoComplete="off"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={EXAMPLES[game]}
                className={`${FIELD} pl-9`}
              />
            </div>

            <div
              className="min-h-0 flex-1 overflow-y-auto"
              aria-busy={searching}
            >
              <p role="status" className="mb-2 text-[12px] text-ink-soft">
                {error ??
                  (searching
                    ? "Searching…"
                    : results?.length === 0
                      ? "No card found. Check the spelling or use fewer words."
                      : results
                        ? `${results.length === 80 ? "First 80 matches. Add the set or the full number, like 4/102." : `${results.length} ${results.length === 1 ? "match" : "matches"}, newest first`}`
                        : "")}
              </p>
              <ul
                className={`grid grid-cols-2 gap-3 pb-2 transition-opacity min-[480px]:grid-cols-3 sm:grid-cols-4 ${
                  searching ? "opacity-50" : ""
                }`}
              >
                {(results ?? []).map((result) => (
                  <li key={result.card.cardId} className="min-w-0">
                    <button
                      type="button"
                      onClick={() => void pick(result)}
                      className="group block w-full rounded-lg p-1 text-left hover:bg-line/[0.05]"
                    >
                      <CardImage card={result.card} />
                      <span className="mt-1.5 block truncate text-[12px] font-medium text-ink">
                        {result.card.name}
                      </span>
                      <span className="block truncate text-[11px] text-ink-soft">
                        {result.card.setName}
                      </span>
                      <span className="flex justify-between gap-2 text-[11px] text-ink-soft">
                        <span className="truncate">#{result.card.number}</span>
                        <span className="shrink-0 tabular-nums text-ink">
                          {priceRange(result.quote)}
                        </span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
