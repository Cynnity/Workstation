import { useEffect, useState } from "react";
import { BookOpen, Gift, Plus, ScanLine, Search } from "lucide-react";
import { EmptyState } from "@/components/EmptyState";
import { count, PANEL } from "@/components/flashcards/parts";
import { FIELD } from "@/components/formStyles";
import { SectionPage } from "@/components/SectionPage";
import { SectionTabs, type SectionTab } from "@/components/SectionTabs";
import { Button } from "@/components/ui/button";
import { useShelfPhotos, type Shelf } from "@/hooks/useShelf";
import { filterSeries, formatPaid, formatPrice, formatRanges, LANGUAGES, progressOf, volumesOf } from "@/lib/shelf";
import { formatDay } from "@/lib/when";
import type { MangaSeries, MangaVolume, MerchItem } from "@/types/shelf";
import { AddMangaDialog, type MangaStart } from "./AddMangaDialog";
import { Cover } from "./fields";
import { MerchDialog } from "./MerchDialog";
import { SeriesPage } from "./SeriesPage";

type ShelfTab = "manga" | "merch";
const TABS: SectionTab<ShelfTab>[] = [
  { id: "manga", label: "Manga", icon: BookOpen },
  { id: "merch", label: "Merch", icon: Gift },
];
const FILTER_FROM = 8;

/** "English 1–5, 7" and what's missing, for each language you have any in. */
function Progress({ series, volumes }: { series: MangaSeries; volumes: MangaVolume[] }) {
  const rows = LANGUAGES.map((l) => ({ ...l, mine: volumesOf(volumes, series.id, l.id) })).filter((l) => l.mine.length > 0);
  if (rows.length === 0) return <span className="block text-[12.5px] text-ink-soft">No volumes yet</span>;
  return rows.map(({ id, label, mine }) => {
    const { owned, gaps, toGo } = progressOf(mine, series.total);
    return (
      <span key={id} className="block text-[12.5px] leading-relaxed">
        <span className="text-ink">
          {label} {formatRanges(owned)}
        </span>
        {gaps.length > 0 && <span className="text-warn"> · Missing {formatRanges(gaps)}</span>}
        {toGo !== undefined && (toGo > 0 || gaps.length === 0) && (
          <span className={toGo === 0 ? "text-good" : "text-ink-soft"}> · {toGo === 0 ? "Complete" : `${toGo} more to the end`}</span>
        )}
      </span>
    );
  });
}

export function ShelfView({
  shelf,
  openRequest,
  onOpenHandled,
}: {
  shelf: Shelf;
  /** The id of a series or a merch item, picked in search */
  openRequest: string | null;
  onOpenHandled: () => void;
}) {
  const { series, volumes, merch } = shelf.state;
  const [tab, setTab] = useState<ShelfTab>("manga");
  const [openId, setOpenId] = useState<string | null>(null);
  const [adding, setAdding] = useState<MangaStart | null>(null);
  const [editing, setEditing] = useState<MerchItem | "new" | null>(null);
  const [query, setQuery] = useState("");
  const photos = useShelfPhotos([...series, ...merch]);
  const coverOf = (s: MangaSeries) => (s.photo && photos[s.photo]) || s.image;

  useEffect(() => {
    if (!openRequest) return;
    const item = merch.find((m) => m.id === openRequest);
    setTab(item ? "merch" : "manga");
    setOpenId(item ? null : openRequest);
    if (item) setEditing(item);
    onOpenHandled();
  }, [openRequest, merch, onOpenHandled]);

  // It may have been deleted, here or on another device
  const open = series.find((s) => s.id === openId);
  const addDialog = adding && <AddMangaDialog shelf={shelf} start={adding} onClose={() => setAdding(null)} />;
  if (open && tab === "manga") {
    return (
      <SectionPage>
        <SeriesPage
          key={open.id}
          series={open}
          cover={coverOf(open)}
          photo={open.photo && photos[open.photo]}
          shelf={shelf}
          onAdd={setAdding}
          onBack={() => setOpenId(null)}
        />
        {addDialog}
      </SectionPage>
    );
  }

  const words = query.trim();
  const shownSeries = [...(words ? filterSeries(series, words) : series)].sort((a, b) => a.title.localeCompare(b.title));
  const shownMerch = [...merch]
    .filter((m) => `${m.name} ${m.from ?? ""} ${m.maker ?? ""} ${m.store ?? ""}`.toLowerCase().includes(words.toLowerCase()))
    .sort((a, b) => b.addedAt - a.addedAt);
  const books = tab === "manga";
  const paid = formatPaid((books ? volumes : merch).map((v) => v.paid));
  const any = books ? series.length > 0 : merch.length > 0;
  const pieces = merch.reduce((sum, m) => sum + m.quantity, 0);

  return (
    <SectionPage>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SectionTabs
          label="Shelf sections"
          tabs={TABS}
          value={tab}
          onChange={(id) => {
            setTab(id);
            setQuery("");
          }}
        />
        <div className="flex gap-1.5">
          {books && (
            <Button variant="outline" onClick={() => setAdding({ scan: true })}>
              <ScanLine className="h-4 w-4" />
              Scan
            </Button>
          )}
          <Button variant="accent" onClick={() => (books ? setAdding({}) : setEditing("new"))}>
            <Plus className="h-4 w-4" />
            {books ? "Add manga" : "Add merch"}
          </Button>
        </div>
      </div>

      {any && (
        <p className="text-[13px] text-ink-soft">
          <span className="font-medium text-ink">
            {books ? `${count(volumes.length, "book")} in ${count(series.length, "series", "series")}` : count(pieces, "item")}
          </span>
          {paid && ` · ${paid} paid`}
        </p>
      )}
      {(books ? series : merch).length >= FILTER_FROM && (
        <div className="relative">
          <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-ink-muted" />
          <input
            type="search"
            aria-label={books ? "Filter your series" : "Filter your merch"}
            placeholder={books ? "Find a series" : "Find by name, series, maker or store"}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className={`${FIELD} pl-9`}
          />
        </div>
      )}

      {!any && (
        <section className={PANEL}>
          {books ? (
            <EmptyState
              icon={BookOpen}
              title="No manga on your shelf yet"
              hint="Scan the barcode on the back of a book, or type a series and its volumes, such as 1-5."
            >
              <Button variant="accent" onClick={() => setAdding({ scan: true })}>
                <ScanLine className="h-4 w-4" />
                Scan a book
              </Button>
            </EmptyState>
          ) : (
            <EmptyState
              icon={Gift}
              title="No merch on your shelf yet"
              hint="Figures, stands, concert goods and more, with a photo and what you paid."
            >
              <Button variant="accent" onClick={() => setEditing("new")}>
                <Plus className="h-4 w-4" />
                Add the first one
              </Button>
            </EmptyState>
          )}
        </section>
      )}
      {any && (books ? shownSeries : shownMerch).length === 0 && (
        <p role="status" className="py-8 text-center text-[13px] text-ink-soft">
          Nothing here matches “{words}”.
        </p>
      )}

      {books ? (
        <ul className="grid gap-3 md:grid-cols-2">
          {shownSeries.map((s) => (
            <li key={s.id}>
              <button
                type="button"
                onClick={() => setOpenId(s.id)}
                className="flex h-full w-full items-start gap-3.5 rounded-2xl border border-line/[0.08] bg-card p-3 text-left transition-colors hover:border-line/[0.18]"
              >
                <Cover image={coverOf(s)} className="w-16" />
                <span className="min-w-0 flex-1 py-0.5">
                  <span className="mb-1 line-clamp-2 block text-[14.5px] leading-snug font-semibold text-ink">{s.title}</span>
                  <Progress series={s} volumes={volumes} />
                  <span className="block text-[12px] text-ink-muted">{formatPaid(volumes.filter((v) => v.seriesId === s.id).map((v) => v.paid))}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
          {shownMerch.map((m) => {
            const photo = m.photo && photos[m.photo];
            return (
              <li key={m.id}>
                <button
                  type="button"
                  onClick={() => setEditing(m)}
                  className="flex h-full w-full flex-col overflow-hidden rounded-2xl border border-line/[0.08] bg-card text-left transition-colors hover:border-line/[0.18]"
                >
                  <span className="flex aspect-square w-full items-center justify-center bg-line/[0.04] text-ink-muted">
                    {photo ? <img src={photo} alt="" className="h-full w-full object-cover" /> : <Gift aria-hidden className="h-7 w-7" />}
                  </span>
                  <span className="block w-full p-3">
                    <span className="line-clamp-2 block text-[13.5px] leading-snug font-medium text-ink">
                      {m.name}
                      {m.quantity > 1 && <span className="text-ink-soft"> ×{m.quantity}</span>}
                    </span>
                    <span className="mt-0.5 block truncate text-[12px] text-ink-soft">{[m.from, m.maker].filter(Boolean).join(", ")}</span>
                    <span className="block truncate text-[12px] text-ink-muted">
                      {[m.paid && formatPrice(m.paid), m.store || (m.boughtOn && formatDay(m.boughtOn))].filter(Boolean).join(" · ")}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {addDialog}
      {editing && (
        <MerchDialog
          item={editing === "new" ? null : editing}
          photo={editing !== "new" && editing.photo ? photos[editing.photo] : undefined}
          shelf={shelf}
          onClose={() => setEditing(null)}
        />
      )}
    </SectionPage>
  );
}
