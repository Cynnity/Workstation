import { useState } from "react";
import { ArrowLeft, Pencil, Plus } from "lucide-react";
import { PANEL, ROUND_BUTTON, ToggleChip } from "@/components/flashcards/parts";
import { Button } from "@/components/ui/button";
import type { Shelf } from "@/hooks/useShelf";
import { formatPaid, formatRanges, languageName, LANGUAGES, progressOf, volumesOf } from "@/lib/shelf";
import type { BookLanguage, MangaSeries, MangaVolume } from "@/types/shelf";
import type { MangaStart } from "./AddMangaDialog";
import { Cover } from "./fields";
import { SeriesDialog } from "./SeriesDialog";
import { VolumeDialog } from "./VolumeDialog";

/** How many numbers are offered after the last one you have, when the end isn't known */
const AHEAD = 3;
const AT_LEAST = 6;

const volumeLabel = (number: number, language: BookLanguage, copies: number) =>
  `Volume ${number} in ${languageName(language)}, ${copies === 0 ? "not on your shelf" : copies === 1 ? "on your shelf" : `${copies} copies`}`;

/** One series: tap a number when you own it, tap it again to note what you paid. */
export function SeriesPage({
  series,
  cover,
  photo,
  shelf,
  onAdd,
  onBack,
}: {
  series: MangaSeries;
  cover?: string;
  /** Only your own one */
  photo?: string;
  shelf: Shelf;
  onAdd: (start: MangaStart) => void;
  onBack: () => void;
}) {
  const { volumes } = shelf.state;
  const inLanguage = (id: BookLanguage) => volumesOf(volumes, series.id, id);
  const [language, setLanguage] = useState<BookLanguage>(() =>
    inLanguage("ja").length > inLanguage("en").length ? "ja" : "en",
  );
  const [editing, setEditing] = useState(false);
  const [openNumber, setOpenNumber] = useState<number | null>(null);

  const mine = inLanguage(language);
  const { owned, gaps, toGo } = progressOf(mine, series.total);
  const highest = Math.floor(owned[owned.length - 1] ?? 0);
  const last = series.total === undefined ? Math.max(AT_LEAST, highest + AHEAD) : Math.max(series.total, highest);
  const numbers = [...new Set([...Array.from({ length: last }, (_, i) => i + 1), ...owned])].sort((a, b) => a - b);
  const copies = new Map<number, MangaVolume[]>();
  for (const v of mine) copies.set(v.number, [...(copies.get(v.number) ?? []), v]);
  const opened = openNumber === null ? undefined : copies.get(openNumber);
  const paid = formatPaid(volumes.filter((v) => v.seriesId === series.id).map((v) => v.paid));

  return (
    <>
      <div className="flex items-start gap-3">
        <button type="button" onClick={onBack} aria-label="Back to your shelf" className={`${ROUND_BUTTON} -ml-2`}>
          <ArrowLeft className="h-5 w-5" />
        </button>
        <Cover image={cover} className="w-20" />
        <div className="min-w-0 flex-1">
          <h2 className="text-[18px] leading-snug font-semibold break-words text-ink">{series.title}</h2>
          {series.titleJa && (
            <p lang="ja" className="mt-0.5 text-[13px] break-words text-ink-soft">
              {series.titleJa}
            </p>
          )}
          {paid && <p className="mt-1 text-[12.5px] text-ink-soft">{paid} paid</p>}
        </div>
        <Button variant="ghost" size="icon" aria-label="Edit series" onClick={() => setEditing(true)}>
          <Pencil />
        </Button>
      </div>

      <section className={PANEL}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div role="group" aria-label="Language" className="flex gap-1.5">
            {LANGUAGES.map((l) => (
              <ToggleChip key={l.id} pressed={language === l.id} onClick={() => setLanguage(l.id)}>
                {l.label}, {inLanguage(l.id).length}
              </ToggleChip>
            ))}
          </div>
          <Button variant="outline" onClick={() => onAdd({ title: series.title, language })}>
            <Plus className="h-4 w-4" />
            Add several
          </Button>
        </div>
        <p role="status" className="mt-3 text-[13px] leading-relaxed text-ink-soft">
          {owned.length === 0 ? (
            "Tap the volumes you own."
          ) : (
            <>
              <span className="text-ink">You have {formatRanges(owned)}.</span>
              {gaps.length > 0 && <span className="text-warn"> Missing {formatRanges(gaps)}.</span>}
              {toGo !== undefined && toGo > 0 && ` ${toGo} more to the end.`}
              {toGo === 0 && gaps.length === 0 && <span className="text-good"> That’s all of them.</span>}
            </>
          )}
        </p>
        <ul className="mt-3 grid grid-cols-[repeat(auto-fill,minmax(2.875rem,1fr))] gap-1.5">
          {numbers.map((n) => {
            const have = copies.get(n)?.length ?? 0;
            return (
              <li key={n}>
                <button
                  type="button"
                  aria-label={volumeLabel(n, language, have)}
                  onClick={() => {
                    if (have > 0) setOpenNumber(n);
                    else shelf.addTo({ seriesId: series.id, language, numbers: [n] });
                  }}
                  className={`relative flex h-11 w-full items-center justify-center rounded-lg border text-[14px] font-medium tabular-nums transition-colors ${
                    have > 0
                      ? "border-transparent bg-[var(--ws-accent)] text-on-accent"
                      : gaps.includes(n)
                        ? "border-dashed border-warn/60 text-warn"
                        : "border-line/[0.12] text-ink-soft hover:border-line/[0.3]"
                  }`}
                >
                  {n}
                  {have > 1 && <span className="absolute top-0.5 right-1 text-[11px] leading-none">×{have}</span>}
                </button>
              </li>
            );
          })}
        </ul>
        {owned.length > 0 && <p className="mt-3 text-[12px] text-ink-soft">Tap one you have to note its price, or to take it off.</p>}
      </section>

      {opened && <VolumeDialog title={series.title} copies={opened} shelf={shelf} onClose={() => setOpenNumber(null)} />}
      {editing && (
        <SeriesDialog
          series={series}
          photo={photo}
          shelf={shelf}
          onDeleted={() => {
            onBack();
            shelf.removeSeries(series);
          }}
          onClose={() => setEditing(false)}
        />
      )}
    </>
  );
}
