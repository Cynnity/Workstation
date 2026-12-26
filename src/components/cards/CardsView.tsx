import { useMemo, useRef, useState } from "react";
import { motion } from "motion/react";
import {
  Download,
  GalleryVerticalEnd,
  Heart,
  LineChart,
  Plus,
  RefreshCw,
  Search,
  Upload,
  Zap,
} from "lucide-react";
import { AddCardDialog } from "@/components/cards/AddCardDialog";
import { CardDialog } from "@/components/cards/CardDialog";
import { CardImage } from "@/components/cards/CardImage";
import { QuickAddDialog } from "@/components/cards/QuickAddDialog";
import { ValuePanel } from "@/components/cards/ValuePanel";
import { EmptyState } from "@/components/EmptyState";
import { useToast } from "@/components/ToastProvider";
import { FIELD } from "@/components/trip/formStyles";
import { Button } from "@/components/ui/button";
import { getTodayDateKey } from "@/config/widgets";
import type { CardCollection } from "@/hooks/useCardCollection";
import { useStagedCards } from "@/hooks/useStagedCards";
import { formatCurrency } from "@/lib/budget";
import { readCardFile } from "@/lib/cardImport";
import {
  CARD_GAMES,
  cardsFromCsv,
  cardsToCsv,
  isOwnCsv,
  finishLabel,
  matchesQuery,
  sortCards,
  summarize,
  unitPrice,
  type CardSort,
} from "@/lib/cards";
import { downloadTextFile } from "@/lib/download";
import type { CardGame, CardItem } from "@/types/cards";

type CardsTab = "collection" | "wishlist" | "value";

const TABS = [
  { id: "collection", label: "Collection", icon: GalleryVerticalEnd },
  { id: "wishlist", label: "Wishlist", icon: Heart },
  { id: "value", label: "Value", icon: LineChart },
] as const;

const SORTS: { id: CardSort; label: string }[] = [
  { id: "value", label: "Highest price" },
  { id: "newest", label: "Newest first" },
  { id: "name", label: "Name" },
  { id: "set", label: "Set" },
];

const PAGE = 60;

const isAtTarget = (item: CardItem, price: number | null) =>
  item.targetUsd !== undefined && price !== null && price <= item.targetUsd;

export function CardsView({ collection }: { collection: CardCollection }) {
  const { cards, book, progress, failed } = collection;
  const [tab, setTab] = useState<CardsTab>("collection");
  const [game, setGame] = useState<CardGame | null>(null);
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<CardSort>("value");
  const [shown, setShown] = useState(PAGE);
  const [adding, setAdding] = useState(false);
  const [quickAdding, setQuickAdding] = useState(false);
  const staged = useStagedCards();
  const [openId, setOpenId] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const { show } = useToast();

  const wishTab = tab === "wishlist";
  const summary = useMemo(() => summarize(cards, book), [cards, book]);
  const reached = cards.filter(
    (c) => c.wish && isAtTarget(c, unitPrice(c, book)),
  ).length;
  const here = cards.filter((c) => Boolean(c.wish) === wishTab);
  const games = CARD_GAMES.filter((g) => here.some((c) => c.game === g.id));
  const activeGame = games.some((g) => g.id === game) ? game : null;
  const list = useMemo(() => {
    const matching = here.filter(
      (c) =>
        (!activeGame || c.game === activeGame) &&
        matchesQuery({ ...c, setName: `${c.setName} ${c.notes ?? ""}` }, query),
    );
    const sorted = sortCards(matching, book, sort);
    const atTarget = (c: CardItem) => isAtTarget(c, unitPrice(c, book));
    return wishTab
      ? [...sorted.filter(atTarget), ...sorted.filter((c) => !atTarget(c))]
      : sorted;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cards, book, sort, query, activeGame, wishTab]);

  async function importFile(file: File) {
    try {
      const text = await file.text();
      if (!isOwnCsv(text)) {
        const { requests, skipped } = readCardFile(text, activeGame ?? "pokemon");
        if (requests.length === 0) throw new Error("It has no cards that can be read.");
        staged.add(requests);
        setQuickAdding(true);
        if (skipped > 0) {
          show({
            message: `${skipped} ${skipped === 1 ? "line" : "lines"} left out`,
            detail: "Other games, or lines without a card",
            durationMs: 6_000,
          });
        }
        return;
      }
      const incoming = cardsFromCsv(text);
      const added = collection.importCards(incoming);
      const skipped = incoming.length - added;
      show({
        message: `${added} ${added === 1 ? "card" : "cards"} imported`,
        detail: skipped > 0 ? `${skipped} already here` : undefined,
        durationMs: 5_000,
      });
    } catch (err) {
      show({
        message: "That file couldn’t be imported",
        detail: err instanceof Error ? err.message : undefined,
        durationMs: 6_000,
      });
    }
  }

  const status = progress
    ? `Checking prices, ${progress.done} of ${progress.total}`
    : failed > 0
      ? `${failed} ${failed === 1 ? "price" : "prices"} couldn’t be checked`
      : null;

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
      className="space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          className="inline-flex items-center gap-0.5 rounded-full border border-line/[0.08] p-1"
          style={{ backgroundColor: "var(--bg-sidebar)" }}
          role="group"
          aria-label="Card sections"
        >
          {TABS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              aria-pressed={tab === id}
              onClick={() => {
                setTab(id);
                setShown(PAGE);
              }}
              className={`relative inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[12px] font-medium transition-colors ${
                tab === id ? "text-ink" : "text-ink-soft hover:text-ink"
              }`}
            >
              {tab === id && (
                <motion.span
                  layoutId="cards-subtab-pill"
                  transition={{ type: "spring", stiffness: 420, damping: 32 }}
                  className="absolute inset-0 rounded-full border border-line/[0.1] bg-line/[0.08]"
                />
              )}
              <Icon className="relative z-10 h-3.5 w-3.5" />
              <span className="relative z-10">{label}</span>
              {id === "wishlist" && reached > 0 && (
                <span className="relative z-10 rounded-full bg-[var(--ws-accent)] px-1.5 text-[10px] font-semibold text-on-accent">
                  {reached}
                  <span className="sr-only"> at your price</span>
                </span>
              )}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            variant="ghost"
            size="icon"
            aria-label="Check prices now"
            title="Check prices now"
            disabled={progress !== null || cards.length === 0}
            onClick={() => void collection.refresh()}
          >
            <RefreshCw className={progress ? "animate-spin" : ""} />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Import cards from a CSV file"
            title="Import CSV"
            onClick={() => fileRef.current?.click()}
          >
            <Upload />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Export cards to a CSV file"
            title="Export CSV"
            disabled={cards.length === 0}
            onClick={() =>
              downloadTextFile(
                `cards-${getTodayDateKey()}.csv`,
                `\uFEFF${cardsToCsv(cards, book)}`,
                "text/csv;charset=utf-8",
              )
            }
          >
            <Download />
          </Button>
          <input
            ref={fileRef}
            type="file"
            accept=".csv,text/csv"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (file) void importFile(file);
            }}
          />
          <Button
            variant="outline"
            className="gap-1.5"
            aria-label={staged.rows.length > 0 ? `Quick add, ${staged.rows.length} waiting` : undefined}
            onClick={() => setQuickAdding(true)}
          >
            <Zap /> Quick add
            {staged.rows.length > 0 && (
              <span className="rounded-full bg-[var(--ws-accent)] px-1.5 text-[10px] font-semibold text-on-accent">
                {staged.rows.length}
              </span>
            )}
          </Button>
          <Button
            className="gap-1.5 bg-[var(--ws-accent)] text-on-accent hover:brightness-110"
            onClick={() => setAdding(true)}
          >
            <Plus /> Add card
          </Button>
        </div>
      </div>

      {!wishTab && summary.count > 0 && (
        <section
          aria-label="Collection total"
          className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3 rounded-2xl border border-line/[0.08] p-5"
          style={{ backgroundColor: "var(--bg-card)" }}
        >
          <div>
            <p className="text-[12px] text-ink-soft">Collection value</p>
            <p className="text-[32px] leading-tight font-semibold tracking-tight text-ink tabular-nums">
              {formatCurrency(summary.value, true)}
            </p>
            {summary.gain !== null && (
              <p className="text-[12px] text-ink-soft">
                <span className={summary.gain < 0 ? "text-danger" : "text-good"}>
                  {summary.gain < 0 ? "−" : "+"}
                  {formatCurrency(Math.abs(summary.gain), true)}
                </span>{" "}
                on the {formatCurrency(summary.paid, true)} you noted paying
              </p>
            )}
          </div>
          <p className="text-[12px] text-ink-soft">
            {summary.count} {summary.count === 1 ? "card" : "cards"}
            {summary.unpriced > 0 && `, ${summary.unpriced} without a price`}
          </p>
        </section>
      )}
      <p role="status" className={status ? "text-[12px] text-ink-soft" : "sr-only"}>
        {status}
      </p>

      {tab === "value" && summary.count > 0 ? (
        <ValuePanel collection={collection} onOpen={(item) => setOpenId(item.id)} />
      ) : here.length === 0 ? (
        <EmptyState
          icon={wishTab ? Heart : GalleryVerticalEnd}
          title={wishTab ? "Nothing on your wishlist" : "Start your collection"}
          hint={
            wishTab
              ? "Add a card with a target price and it moves to the top once the market reaches it."
              : "Find a Pokémon, Riftbound or Magic card, pick your version, and its price is checked every day."
          }
        >
          <Button variant="outline" className="gap-1.5" onClick={() => setAdding(true)}>
            <Plus /> Add a card
          </Button>
        </EmptyState>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-40 flex-1">
              <Search
                aria-hidden
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-ink-muted"
              />
              <input
                type="search"
                aria-label="Filter your cards"
                placeholder="Filter by name, set, number or note"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className={`${FIELD} pl-9`}
              />
            </div>
            <select
              aria-label="Sort cards"
              value={sort}
              onChange={(e) => setSort(e.target.value as CardSort)}
              className={`${FIELD} !w-auto`}
            >
              {SORTS.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
            {games.length > 1 && (
              <div role="group" aria-label="Game" className="flex w-full flex-wrap gap-1.5">
                {[null, ...games.map((g) => g.id)].map((id) => (
                  <button
                    key={id ?? "all"}
                    type="button"
                    aria-pressed={activeGame === id}
                    onClick={() => setGame(id)}
                    className={`rounded-full border px-3 py-1.5 text-[12px] font-medium transition-colors ${
                      activeGame === id
                        ? "border-[var(--ws-accent)] bg-[var(--ws-accent-soft)] text-ink"
                        : "border-line/[0.08] text-ink-soft hover:text-ink"
                    }`}
                  >
                    {id ? CARD_GAMES.find((g) => g.id === id)?.label : "All games"}
                  </button>
                ))}
              </div>
            )}
          </div>

          {list.length === 0 ? (
            <p className="py-8 text-center text-[13px] text-ink-soft">
              None of your cards match.
            </p>
          ) : (
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
              {list.slice(0, shown).map((item) => {
                const price = unitPrice(item, book);
                return (
                  <li key={item.id} className="min-w-0">
                    <button
                      type="button"
                      onClick={() => setOpenId(item.id)}
                      className="block h-full w-full rounded-xl border border-line/[0.08] p-2 text-left transition-colors hover:border-line/[0.2]"
                      style={{ backgroundColor: "var(--bg-card)" }}
                    >
                      <span className="relative block">
                        <CardImage card={item} />
                        {item.qty > 1 && (
                          <span className="absolute top-1 right-1 rounded-md bg-black/80 px-1.5 py-0.5 text-[11px] font-semibold text-white">
                            ×{item.qty}
                          </span>
                        )}
                      </span>
                      <span className="mt-2 block truncate text-[13px] font-medium text-ink">
                        {item.name}
                      </span>
                      <span className="block truncate text-[11px] text-ink-soft">
                        {item.setName}
                        {item.number && ` · #${item.number}`}
                      </span>
                      <span className="mt-1 flex items-baseline justify-between gap-2">
                        <span className="text-[13px] font-semibold text-ink tabular-nums">
                          {price === null ? "No price" : formatCurrency(price, true)}
                        </span>
                        <span className="truncate text-[11px] text-ink-soft">
                          {item.condition === "Graded"
                            ? "Graded"
                            : `${finishLabel(item.finish)}${item.condition === "NM" ? "" : `, ${item.condition}`}`}
                        </span>
                      </span>
                      {item.targetUsd !== undefined && (
                        <span
                          className={`mt-0.5 block text-[11px] ${
                            isAtTarget(item, price) ? "font-medium text-good" : "text-ink-soft"
                          }`}
                        >
                          {isAtTarget(item, price) ? "At your price of " : "Target "}
                          {formatCurrency(item.targetUsd, true)}
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          {list.length > shown && (
            <div className="flex justify-center">
              <Button variant="outline" onClick={() => setShown((n) => n + PAGE)}>
                Show more ({list.length - shown})
              </Button>
            </div>
          )}
        </>
      )}

      <AddCardDialog
        open={adding}
        wish={wishTab}
        onOpenChange={setAdding}
        onAdd={collection.addCard}
      />
      <QuickAddDialog
        open={quickAdding}
        onOpenChange={setQuickAdding}
        staged={staged}
        onAdd={collection.addCards}
        onImport={() => fileRef.current?.click()}
      />
      <CardDialog
        item={cards.find((c) => c.id === openId) ?? null}
        collection={collection}
        onClose={() => setOpenId(null)}
      />
    </motion.div>
  );
}
