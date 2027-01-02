import { lazy, Suspense, useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { ScanLine } from "lucide-react";
import { ToggleChip } from "@/components/flashcards/parts";
import { FIELD, LABEL } from "@/components/formStyles";
import { useToast } from "@/components/ToastProvider";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { Shelf } from "@/hooks/useShelf";
import { searchManga, type MangaResult } from "@/lib/anilist";
import { cleanIsbn, lookUpBook } from "@/lib/bookLookup";
import {
  aniListSeriesId,
  filterSeries,
  findSeries,
  formatRanges,
  languageName,
  LANGUAGES,
  parseVolumes,
  splitOwned,
} from "@/lib/shelf";
import type { BookLanguage, Price } from "@/types/shelf";
import { Cover, PriceField, priceText, readPrice } from "./fields";

const Scanner = lazy(() => import("./Scanner").then((m) => ({ default: m.Scanner })));
const SEARCH_AFTER_MS = 450;

export interface MangaStart {
  title?: string;
  language?: BookLanguage;
  volumes?: string;
  paid?: Price;
  boughtOn?: string;
  notes?: string;
  shoppingId?: string;
  /** Starts with the camera */
  scan?: boolean;
}

/** Adds books by barcode, or by typing the series and the volumes. */
export function AddMangaDialog({
  shelf,
  start = {},
  top,
  onClose,
}: {
  shelf: Shelf;
  start?: MangaStart;
  /** Shown above the form */
  top?: ReactNode;
  onClose: () => void;
}) {
  const { series, volumes } = shelf.state;
  const { show } = useToast();
  const [scanning, setScanning] = useState(Boolean(start.scan));
  /** It came from the camera, so the next one probably will too */
  const [scanned, setScanned] = useState(false);
  const [lastAdded, setLastAdded] = useState("");
  const [code, setCode] = useState("");
  const [isbn, setIsbn] = useState<string | null>(null);
  const [message, setMessage] = useState<{ text: string; warn?: boolean } | null>(null);
  const [title, setTitle] = useState(start.title ?? "");
  const [picked, setPicked] = useState<MangaResult | null>(null);
  const [results, setResults] = useState<MangaResult[]>([]);
  // A title that came along may be a series that isn't on the shelf yet: offer it with its cover
  const [typing, setTyping] = useState(() => Boolean(start.title && !findSeries([start.title], series)));
  const [lookupTitle, setLookupTitle] = useState<string>();
  const [language, setLanguage] = useState<BookLanguage>(start.language ?? "en");
  const [numbersText, setNumbersText] = useState(start.volumes ?? "");
  const [price, setPrice] = useState(() => priceText(start.paid, start.language === "ja" ? "JPY" : "USD"));
  const [boughtOn, setBoughtOn] = useState(start.boughtOn ?? "");
  const [notes, setNotes] = useState(start.notes ?? "");
  /** Answers that come after something newer was asked are dropped */
  const asked = useRef(0);

  const target =
    (picked && series.find((s) => s.id === aniListSeriesId(picked.id))) ??
    findSeries([title, picked?.title, picked?.titleJa], series);
  const numbers = parseVolumes(numbersText);
  const { fresh, doubles } = splitOwned(numbers ?? [], target?.id ?? "", language, volumes);
  const sameBook = isbn ? volumes.find((v) => v.isbn === isbn) : undefined;
  const ready = title.trim() !== "" && numbers !== null;

  // Suggestions while a title is typed
  useEffect(() => {
    if (!typing || title.trim().length < 2) return;
    let current = true;
    const timer = window.setTimeout(() => {
      searchManga(title.trim()).then(
        (found) => current && setResults(found),
        () => current && setResults([]),
      );
    }, SEARCH_AFTER_MS);
    return () => {
      current = false;
      window.clearTimeout(timer);
    };
  }, [typing, title]);

  const own = typing && title.trim() ? filterSeries(series, title).slice(0, 4) : [];
  const more = typing
    ? results.filter((r) => !series.some((s) => s.id === aniListSeriesId(r.id)) && !findSeries([r.title, r.titleJa], series)).slice(0, 5)
    : [];

  function pickLanguage(next: BookLanguage) {
    setLanguage(next);
    if (price.amount === "") setPrice({ amount: "", currency: next === "ja" ? "JPY" : "USD" });
  }
  function choose(next: { title: string; result?: MangaResult }) {
    asked.current += 1;
    setTitle(next.title);
    setPicked(next.result ?? null);
    setTyping(false);
    setResults([]);
  }

  async function useCode(found: string) {
    const mine = ++asked.current;
    setIsbn(found);
    setCode(found);
    setMessage(null);
    const have = volumes.find((v) => v.isbn === found);
    const book = have && series.find((s) => s.id === have.seriesId);
    if (have && book) {
      choose({ title: book.title });
      pickLanguage(have.language);
      setNumbersText(String(have.number));
      return;
    }
    setMessage({ text: "Looking it up…" });
    try {
      const answer = await lookUpBook(found);
      if (mine !== asked.current) return;
      pickLanguage(found.startsWith("9784") ? "ja" : "en");
      if (!answer) {
        setMessage({ text: "The free lookups don’t know this book. Type the title and volume, and its barcode is saved too.", warn: true });
        return;
      }
      setNumbersText(answer.volume === undefined ? "" : String(answer.volume));
      setLookupTitle(answer.title);
      const yours = findSeries([answer.title, answer.other], series);
      let result: MangaResult | undefined;
      if (!yours) {
        const found = await searchManga(answer.title).catch((): MangaResult[] => []);
        if (mine !== asked.current) return;
        result = found.find((r) => findSeries([answer.title, answer.other], [{ id: r.id, title: r.title, titleJa: r.titleJa, addedAt: 0 }]));
        setResults(found);
      }
      setTitle(yours?.title ?? result?.title ?? answer.title);
      setPicked(result ?? null);
      // Not sure which series it is: let them pick
      setTyping(!yours && !result);
      setMessage(
        answer.volume === undefined
          ? { text: "Found the book, but not its volume number. Type it in.", warn: true }
          : { text: "Found it. Check that it’s right." },
      );
    } catch {
      if (mine !== asked.current) return;
      pickLanguage(found.startsWith("9784") ? "ja" : "en");
      setMessage({
        text: navigator.onLine
          ? "The lookup isn’t answering right now. Type the title and volume, and the barcode is saved too."
          : "You’re offline, so it can’t be looked up. Type the title and volume, and the barcode is saved too.",
        warn: true,
      });
    }
  }
  function typeCode(text: string) {
    setCode(text);
    setIsbn(null);
    const clean = cleanIsbn(text);
    if (clean) void useCode(clean);
    else setMessage(text.replace(/\D/g, "").length >= 13 ? { text: "That isn’t a book’s number. It starts with 978 or 979.", warn: true } : null);
  }

  function save(which: number[]) {
    const details = target
      ? { id: target.id, title: target.title }
      : picked
        ? { aniListId: picked.id, title: picked.title, titleJa: picked.titleJa, total: picked.total, image: picked.image }
        : { title };
    shelf.add({
      series: details,
      lookupTitle,
      language,
      numbers: which,
      paid: readPrice(price),
      boughtOn: boughtOn || undefined,
      notes: notes.trim() || undefined,
      shoppingId: start.shoppingId,
      // One barcode is one book
      isbn: which.length === 1 ? (isbn ?? undefined) : undefined,
    });
    return `Added ${target?.title ?? picked?.title ?? title.trim()} ${formatRanges(which)}`;
  }
  function scanNext() {
    asked.current += 1;
    setScanning(true);
    setCode("");
    setIsbn(null);
    setMessage(null);
    setTitle("");
    setPicked(null);
    setResults([]);
    setTyping(false);
    setLookupTitle(undefined);
    setNumbersText("");
    setNotes("");
    // The price stays: volumes of a series mostly cost the same
  }
  const finish = (which: number[], next = false) => {
    const message = save(which);
    if (next) {
      // A message at the bottom of the screen would cover the buttons for the next book
      setLastAdded(message);
      return scanNext();
    }
    show({ key: "shelf", message, detail: languageName(language), durationMs: 4_000 });
    onClose();
  };
  const allDoubles = ready && fresh.length === 0;
  function submit(e: FormEvent) {
    e.preventDefault();
    if (!ready || allDoubles) return;
    finish(fresh, scanned);
  }

  const label = fresh.length > 1 ? `Add ${fresh.length} volumes` : doubles.length > 0 ? `Add only ${formatRanges(fresh)}` : "Add";
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{scanning ? "Scan a barcode" : "Add manga"}</DialogTitle>
          <DialogDescription>
            {scanning
              ? "It’s on the back of the book. Use the one that starts with 978."
              : "Scan it, or type the series and the volumes."}
          </DialogDescription>
        </DialogHeader>
        {scanning ? (
          <>
            {lastAdded && (
              <p role="status" className="text-[13px] text-good">
                {lastAdded}. Scan the next one, or close this when you’re done.
              </p>
            )}
            <Suspense fallback={<p className="py-16 text-center text-[13px] text-ink-soft">Getting the scanner ready…</p>}>
              <Scanner
                onFound={(found) => {
                  setScanning(false);
                  setScanned(true);
                  void useCode(found);
                }}
                onCancel={() => setScanning(false)}
              />
            </Suspense>
          </>
        ) : (
          <form className="space-y-3" onSubmit={submit}>
            {top}
            <div>
              <div className="flex items-end gap-2">
                <label className="min-w-0 flex-1">
                  <span className={LABEL}>Barcode number, if you have it</span>
                  <input
                    type="text"
                    inputMode="numeric"
                    autoComplete="off"
                    value={code}
                    onChange={(e) => typeCode(e.target.value)}
                    placeholder="978…"
                    className={FIELD}
                  />
                </label>
                <Button type="button" variant="outline" onClick={() => setScanning(true)}>
                  <ScanLine className="h-4 w-4" />
                  Scan
                </Button>
              </div>
              <p role="status" className={`mt-1.5 text-[12.5px] leading-relaxed empty:hidden ${message?.warn ? "text-warn" : "text-ink-soft"}`}>
                {sameBook ? "You scanned this exact book before." : message?.text}
              </p>
            </div>
            <div>
              <div className="flex items-end gap-3">
                <label className="min-w-0 flex-1">
                  <span className={LABEL}>Series</span>
                  <input
                    type="text"
                    autoComplete="off"
                    value={title}
                    onChange={(e) => {
                      setTitle(e.target.value);
                      setPicked(null);
                      setTyping(true);
                    }}
                    placeholder="e.g. Chainsaw Man"
                    className={FIELD}
                  />
                </label>
                {picked && <Cover image={picked.image} className="w-9" />}
              </div>
              {own.length + more.length > 0 && (
                <ul aria-label="Series to pick from" className="mt-1.5 divide-y divide-line/[0.06] rounded-lg border border-line/[0.08]">
                  {[
                    ...own.map((s) => ({ key: s.id, title: s.title, ja: s.titleJa, image: s.image, detail: "On your shelf", result: undefined })),
                    ...more.map((r) => ({ key: `al-${r.id}`, title: r.title, ja: r.titleJa, image: r.image, detail: undefined, result: r })),
                  ].map((s) => (
                    <li key={s.key}>
                      <button
                        type="button"
                        onClick={() => choose({ title: s.title, result: s.result })}
                        className="flex w-full items-center gap-2.5 px-2.5 py-1.5 text-left hover:bg-line/[0.05]"
                      >
                        <Cover image={s.image} className="w-7" />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[13px] text-ink">{s.title}</span>
                          <span className="block truncate text-[12px] text-ink-soft">{[s.detail, s.ja].filter(Boolean).join(" · ")}</span>
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div role="group" aria-label="Language">
                <span className={LABEL}>Language</span>
                <div className="flex flex-wrap gap-1.5">
                  {LANGUAGES.map((l) => (
                    <ToggleChip key={l.id} pressed={language === l.id} onClick={() => pickLanguage(l.id)}>
                      {l.label}
                    </ToggleChip>
                  ))}
                </div>
              </div>
              <label>
                <span className={LABEL}>Volumes</span>
                <input
                  type="text"
                  autoComplete="off"
                  value={numbersText}
                  onChange={(e) => setNumbersText(e.target.value)}
                  placeholder="1-5, 7"
                  className={FIELD}
                />
              </label>
              <PriceField label="Price for each" value={price} onChange={setPrice} />
              <label>
                <span className={LABEL}>Bought on</span>
                <input type="date" value={boughtOn} onChange={(e) => setBoughtOn(e.target.value)} className={FIELD} />
              </label>
            </div>
            <label className="block">
              <span className={LABEL}>Notes</span>
              <input type="text" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Signed, first print, from who" className={FIELD} />
            </label>
            <p role="alert" className="text-[13px] leading-relaxed text-warn empty:hidden">
              {numbersText.trim() && !numbers && <>Write volumes like 3, or 1-5, 7.</>}
              {ready && doubles.length > 0 && (
                <>
                  You already have {target!.title} {formatRanges(doubles)} in {languageName(language)}.
                </>
              )}
            </p>
            <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
              <Button type="button" variant="ghost" className="mr-auto" onClick={onClose}>
                {scanned ? "Done" : "Cancel"}
              </Button>
              {ready && doubles.length > 0 && (
                <Button type="button" variant="outline" onClick={() => finish(numbers, scanned && !allDoubles)}>
                  {allDoubles ? "Add another copy" : "Add all"}
                </Button>
              )}
              {allDoubles ? (
                scanned && (
                  <Button type="button" variant="accent" onClick={scanNext}>
                    Scan next
                  </Button>
                )
              ) : (
                <>
                  {scanned && doubles.length === 0 && (
                    <Button type="button" variant="outline" disabled={!ready} onClick={() => finish(fresh)}>
                      {label}
                    </Button>
                  )}
                  <Button type="submit" variant="accent" disabled={!ready}>
                    {scanned ? "Add, scan next" : label}
                  </Button>
                </>
              )}
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
