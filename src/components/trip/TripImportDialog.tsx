import { useMemo, useRef, useState } from "react";
import { Check, Copy, FileUp, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { GEMINI_PROMPT_TEMPLATE, parseTripTxt } from "@/lib/tripParser";
import type { TripDay } from "@/types/trip";

interface TripImportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Stops that a "replace" import would discard */
  currentStopCount: number;
  onImport: (
    days: TripDay[],
    mode: "replace" | "append",
    meta?: { tripName?: string; budgetUsd?: number },
  ) => void;
}

export function TripImportDialog({
  open,
  onOpenChange,
  currentStopCount,
  onImport,
}: TripImportDialogProps) {
  const [rawText, setRawText] = useState("");
  const [mode, setMode] = useState<"replace" | "append">("replace");
  const [copied, setCopied] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const preview = useMemo(() => {
    if (!rawText.trim()) return null;
    return parseTripTxt(rawText);
  }, [rawText]);

  async function handleCopyPrompt() {
    try {
      await navigator.clipboard.writeText(GEMINI_PROMPT_TEMPLATE);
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
    });
    setRawText("");
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="border-white/[0.1] bg-sidebar text-[#ececea] sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-lg">
            <Sparkles
              className="h-4 w-4"
              style={{ color: "var(--ws-accent)" }}
            />
            Import Gemini .txt Itinerary
          </DialogTitle>
          <DialogDescription className="text-[#a1a19e]">
            Upload a .txt file or paste your Gemini itinerary below. Supports
            both our structured format (exact map pins &amp; ¥ costs) and normal
            bulleted day lists.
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
              className="gap-1.5 border-white/[0.12] bg-white/[0.04] text-[#ececea]"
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
              className="gap-1.5 border-white/[0.12] bg-white/[0.04] text-[#ececea]"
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
            placeholder={`DAY 1 | 2027-04-10 | Tokyo\n09:00 | Senso-ji Temple | Sightseeing | 0 | 35.7148,139.7967 | Go early\n12:00 | Ichiran Ramen | Food | 1600 | 35.6595,139.7005 | Shibuya`}
            className="w-full rounded-xl border border-white/[0.1] bg-canvas p-3 font-mono text-[11px] leading-relaxed text-[#ececea] placeholder:text-ink-muted focus:border-white/[0.25] focus:outline-none"
          />

          {/* Live parse preview */}
          {preview && (
            <div
              role="status"
              className="rounded-xl border border-white/[0.08] px-3 py-2.5 text-[12px]"
              style={{ backgroundColor: "var(--bg-card)" }}
            >
              {preview.totalStops > 0 ? (
                <div className="space-y-1">
                  <div className="font-medium text-[#ececea]">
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
                  <div className="truncate text-[11px] text-[#a1a19e]">
                    {preview.days
                      .map((d) => `Day ${d.dayNumber}: ${d.city} (${d.stops.length})`)
                      .join(" · ")}
                  </div>
                </div>
              ) : (
                <div className="text-[#a1a19e]">
                  Couldn&apos;t find any stops yet — click &ldquo;Copy Gemini
                  Prompt&rdquo; for the exact format.
                </div>
              )}
            </div>
          )}

          {mode === "replace" && currentStopCount > 0 && (
            <p className="text-[11px] text-amber-300">
              Replace removes the {currentStopCount} stops in your current
              itinerary. Choose Append to keep them.
            </p>
          )}

          {/* Replace vs Append toggle + Import button */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="inline-flex rounded-lg border border-white/[0.09] bg-canvas p-0.5 text-[11px]">
              {(["replace", "append"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMode(m)}
                  aria-pressed={mode === m}
                  className={`rounded-md px-2.5 py-1 font-medium capitalize transition-colors ${
                    mode === m
                      ? "bg-white/[0.1] text-[#ececea]"
                      : "text-ink-muted hover:text-[#ececea]"
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>

            <Button
              type="button"
              onClick={handleConfirmImport}
              disabled={!preview || preview.totalStops === 0}
              className="gap-1.5 border-transparent text-[#141414] hover:opacity-90"
              style={{ backgroundColor: "var(--ws-accent)" }}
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
