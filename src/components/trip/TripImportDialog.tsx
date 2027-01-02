import { useTripPlace } from "./tripPlaceContext";
import { useMemo, useRef, useState } from "react";
import { Check, Copy, FileUp, Sparkles, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { DueItem } from "@/lib/canvasImport";
import { formatClock, formatDay } from "@/lib/when";
import type { ImportedExpense } from "@/lib/tripExpenses";
import { buildPrompt, parseTripTxt } from "@/lib/tripParser";
import type { TripState, TripBooking, TripDay, TripPackingItem } from "@/types/trip";

interface TripImportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Stops that a "replace" import would discard */
  currentStopCount: number;
  onImport: (
    days: TripDay[],
    mode: "replace" | "append",
    meta?: {
      tripName?: string;
      budgetUsd?: number;
      categoryBudgets?: TripState["categoryBudgets"];
      bookings?: TripBooking[];
      packing?: TripPackingItem[];
      tasks?: DueItem[];
      expenses?: ImportedExpense[];
      notes?: string;
    },
  ) => void;
}

export function TripImportDialog({
  open,
  onOpenChange,
  currentStopCount,
  onImport,
}: TripImportDialogProps) {
  const { place, money } = useTripPlace();
  const [rawText, setRawText] = useState("");
  const [mode, setMode] = useState<"replace" | "append">("replace");
  const [copied, setCopied] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const preview = useMemo(() => {
    if (!rawText.trim()) return null;
    return parseTripTxt(rawText, place);
  }, [rawText, place]);

  const extras = preview
    ? [
        preview.bookings.length > 0 && `Bookings: ${preview.bookings.length}`,
        preview.tasks.length > 0 && `To-dos: ${preview.tasks.length}`,
        // Appending keeps the current budget
        mode === "replace" &&
          Object.keys(preview.categoryBudgets).length > 0 &&
          `Budget categories: ${Object.keys(preview.categoryBudgets).length}`,
        preview.expenses.length > 0 && `Expenses: ${preview.expenses.length}`,
        preview.packing.length > 0 && `To pack: ${preview.packing.length}`,
        preview.notes && "Trip notes",
      ].filter(Boolean)
    : [];

  async function handleCopyPrompt() {
    try {
      await navigator.clipboard.writeText(buildPrompt(place));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore if clipboard blocked
    }
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setRawText(reader.result);
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  }

  function handleConfirmImport() {
    if (!preview || preview.days.length === 0) return;
    onImport(preview.days, mode, {
      tripName: preview.tripName,
      budgetUsd: preview.budgetUsd,
      categoryBudgets: preview.categoryBudgets,
      bookings: preview.bookings,
      packing: preview.packing,
      tasks: preview.tasks,
      expenses: preview.expenses,
      notes: preview.notes,
    });
    setRawText("");
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-lg">
            <Sparkles
              className="h-4 w-4"
              style={{ color: "var(--ws-accent)" }}
            />
            Import an itinerary
          </DialogTitle>
          <DialogDescription className="text-ink-soft">
            Paste your plan or choose a .txt file. You see what was found before
            anything changes.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          {/* Step 1: Copy Gemini Prompt + Upload .txt */}
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void handleCopyPrompt()}
              className="gap-1.5 border-line/[0.12] bg-line/[0.04] text-ink"
            >
              {copied ? (
                <>
                  <Check
                    className="h-3.5 w-3.5"
                    style={{ color: "var(--ws-accent)" }}
                  />
                  Copied Gemini Prompt!
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  Copy Gemini Prompt
                </>
              )}
            </Button>

            <input
              ref={fileRef}
              type="file"
              accept=".txt,text/plain,.md"
              onChange={handleFileChange}
              className="hidden"
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => fileRef.current?.click()}
              className="gap-1.5 border-line/[0.12] bg-line/[0.04] text-ink"
            >
              <FileUp className="h-3.5 w-3.5" />
              Upload .txt file
            </Button>
          </div>

          {/* Step 2: Textarea */}
          <textarea
            value={rawText}
            onChange={(e) => setRawText(e.target.value)}
            rows={8}
            aria-label="Itinerary text"
            placeholder={!place.japan ? "DAY 1 | 2027-07-10 | City\n09:00 | Name of the place | Sightseeing | 20 | 12.3456,12.3456 | Go early" : `DAY 1 | 2027-04-10 | Tokyo\n09:00 | Senso-ji Temple | Sightseeing | 0 | 35.7148,139.7967 | Go early\n12:00 | Ichiran Ramen | Food | 1600 | 35.6595,139.7005 | Shibuya`}
            className="w-full rounded-xl border border-line/[0.1] bg-canvas p-3 font-mono text-[11px] leading-relaxed text-ink placeholder:text-ink-muted focus:border-line/[0.25] focus:outline-none"
          />

          {/* Live parse preview */}
          {preview && (
            <div
              role="status"
              className="rounded-xl border border-line/[0.08] px-3 py-2.5 text-[12px]"
              style={{ backgroundColor: "var(--bg-card)" }}
            >
              {preview.days.length > 0 ? (
                <div className="space-y-1">
                  <div className="font-medium text-ink">
                    Ready to import{" "}
                    <span style={{ color: "var(--ws-accent)" }}>
                      {preview.days.length} day
                      {preview.days.length === 1 ? "" : "s"}
                    </span>{" "}
                    ·{" "}
                    <span style={{ color: "var(--ws-accent)" }}>
                      {preview.totalStops} stop
                      {preview.totalStops === 1 ? "" : "s"}
                    </span>
                    {preview.budgetUsd
                      ? ` · Budget $${preview.budgetUsd.toLocaleString()}`
                      : ""}
                  </div>
                  {extras.length > 0 && (
                    <p className="text-[12px] text-ink-soft">{extras.join(" · ")}</p>
                  )}
                  {preview.tasks.length > 0 && (
                    <p className="text-[12px] text-ink-soft">To-dos go into your Planner with the Travel tag.</p>
                  )}
                  {preview.warnings.map((warning) => (
                    <p key={warning} className="flex gap-1.5 text-[12px] text-warn">
                      <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      {warning}
                    </p>
                  ))}
                  <div className="max-h-52 space-y-1 overflow-y-auto pt-1.5">
                    {preview.days.map((day) => (
                      <details key={day.id}>
                        <summary className="cursor-pointer py-0.5 text-ink">
                          Day {day.dayNumber}
                          {day.date && ` · ${formatDay(day.date)}`} · {day.city}{" "}
                          <span className="text-ink-muted">({day.stops.length})</span>
                        </summary>
                        <ul className="space-y-0.5 pb-1 pl-4 text-ink-soft">
                          {day.stops.map((stop) => (
                            <li key={stop.id} className="flex gap-2">
                              <span className="w-15 shrink-0 text-[11px] tabular-nums">
                                {stop.time && formatClock(stop.time)}
                              </span>
                              <span className="min-w-0 truncate">
                                {stop.title}
                                {stop.costJpy > 0 && ` · ${money(stop.costJpy)}`}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </details>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="text-ink-soft">
                  Couldn&apos;t find any stops yet — click &ldquo;Copy Gemini
                  Prompt&rdquo; for the exact format.
                </div>
              )}
            </div>
          )}

          {mode === "replace" && currentStopCount > 0 && (
            <p className="text-[11px] text-warn">
              Replace removes the {currentStopCount} stops in your current
              itinerary. Choose Append to keep them.
            </p>
          )}

          {/* Replace vs Append toggle + Import button */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="inline-flex rounded-lg border border-line/[0.09] bg-canvas p-0.5 text-[11px]">
              {(["replace", "append"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMode(m)}
                  aria-pressed={mode === m}
                  className={`rounded-md px-2.5 py-1 font-medium capitalize transition-colors ${
                    mode === m
                      ? "bg-line/[0.1] text-ink"
                      : "text-ink-muted hover:text-ink"
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>

            <Button
              variant="accent"
              type="button"
              onClick={handleConfirmImport}
              disabled={!preview || preview.days.length === 0}
            >
              Import{" "}
              {preview?.totalStops
                ? `${preview.totalStops} Stop${preview.totalStops === 1 ? "" : "s"}`
                : ""}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
