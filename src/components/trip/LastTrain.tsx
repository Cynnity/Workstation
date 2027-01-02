import { useTripPlace } from "./tripPlaceContext";
import { useState } from "react";
import { Moon, Navigation, Pencil, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { directionsUrl } from "@/lib/travel";
import { formatClock } from "@/lib/when";
import type { LastTrain, TripDay } from "@/types/trip";
import { FIELD, LABEL } from "@/components/formStyles";

/** Below this, the walk to the platform starts to matter */
const HURRY_MINUTES = 45;

function timeLeft(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  return [hours > 0 && `${hours} h`, `${minutes % 60} min`].filter(Boolean).join(" ");
}

/** Remembered on this device, so the banner stays away once you're home */
const HOME_KEY = "ws-trip-home";

function readHome(): string | null {
  try {
    return localStorage.getItem(HOME_KEY);
  } catch {
    return null;
  }
}

interface LastTrainBannerProps {
  dayId: string;
  lastTrain: LastTrain;
  minutes: number;
}

/** Stays at the top of the Day page in the evening, counting down. */
export function LastTrainBanner({ dayId, lastTrain, minutes }: LastTrainBannerProps) {
  const [homeOn, setHomeOn] = useState(readHome);
  const { place } = useTripPlace();
  if (homeOn === dayId) return null;
  const gone = minutes < 0;
  const hurry = minutes <= HURRY_MINUTES;
  return (
    <section
      aria-label="Last train home"
      className={`sticky top-2 z-10 flex items-center gap-3 rounded-2xl border bg-card p-3 pl-4 shadow-lg ${
        hurry ? "border-danger/60" : "border-line/[0.14]"
      }`}
    >
      <Moon className={`h-5 w-5 shrink-0 ${hurry ? "text-danger" : "text-[var(--ws-accent)]"}`} />
      <div className="min-w-0 flex-1">
        <p className={`text-[16px] font-semibold tabular-nums ${hurry ? "text-danger" : "text-ink"}`}>
          {gone ? "The last train has left" : `Last train in ${timeLeft(minutes)}`}
        </p>
        <p className="text-[13px] text-ink-soft">
          {gone
            ? place.japan
              ? "Trains start again around 5 AM."
              : "Look for a night bus or a taxi."
            : `${formatClock(lastTrain.time)} from ${lastTrain.from}${hurry ? ". Head to the station now." : ""}`}
        </p>
      </div>
      {!gone && (
        <a
          href={directionsUrl(`${lastTrain.from} Station`)}
          target="_blank"
          rel="noreferrer"
          aria-label={`Directions to ${lastTrain.from} Station`}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[var(--ws-accent)] text-on-accent hover:opacity-90"
        >
          <Navigation className="h-4 w-4" />
        </a>
      )}
      <Button
        variant="outline"
        className="h-11 shrink-0 px-3"
        onClick={() => {
          setHomeOn(dayId);
          try {
            localStorage.setItem(HOME_KEY, dayId);
          } catch {
            // Private mode: it stays away until the page is left
          }
        }}
      >
        I’m home
      </Button>
    </section>
  );
}

interface LastTrainRowProps {
  day: TripDay;
  onSave: (lastTrain: LastTrain | undefined) => void;
}

/** The day's last train, or a way to add one. */
export function LastTrainRow({ day, onSave }: LastTrainRowProps) {
  const [draft, setDraft] = useState<LastTrain | null>(null);
  const { lastTrain } = day;
  const { place } = useTripPlace();

  return (
    <div className="mt-3 border-t border-line/[0.07] pt-2">
      <button
        type="button"
        onClick={() => setDraft(lastTrain ?? { time: "", from: "" })}
        className="flex min-h-11 w-full items-center gap-3 rounded-lg text-left hover:bg-line/[0.04]"
      >
        <Moon className="h-4 w-4 shrink-0 text-ink-soft" />
        <span className="min-w-0 flex-1 text-[13px] text-ink-soft">
          {lastTrain ? (
            <>
              Last train home{" "}
              <span className="font-medium text-ink">
                {formatClock(lastTrain.time)} from {lastTrain.from}
              </span>
              {lastTrain.notes && <span className="block">{lastTrain.notes}</span>}
            </>
          ) : (
            "Add the last train home"
          )}
        </span>
        {lastTrain ? (
          <Pencil aria-label="Edit" className="h-3.5 w-3.5 shrink-0 text-ink-muted" />
        ) : (
          <Plus aria-hidden className="h-4 w-4 shrink-0 text-ink-muted" />
        )}
      </button>

      <Dialog open={draft !== null} onOpenChange={(open) => !open && setDraft(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Last train home</DialogTitle>
            <DialogDescription className="text-ink-soft">
              Day {day.dayNumber}. Counts down here from six hours before it leaves.
            </DialogDescription>
          </DialogHeader>
          {draft && (
            <form
              className="space-y-3"
              onSubmit={(e) => {
                e.preventDefault();
                const from = draft.from.trim();
                if (!draft.time || !from) return;
                onSave({ time: draft.time, from, notes: draft.notes?.trim() || undefined });
                setDraft(null);
              }}
            >
              <div className="grid grid-cols-2 gap-3">
                <label className="block min-w-0">
                  <span className={LABEL}>Leaves at ({place.name} time)</span>
                  <input
                    type="time"
                    required
                    value={draft.time}
                    onChange={(e) => setDraft({ ...draft, time: e.target.value })}
                    className={FIELD}
                  />
                </label>
                <label className="block min-w-0">
                  <span className={LABEL}>From station</span>
                  <input
                    type="text"
                    required
                    value={draft.from}
                    onChange={(e) => setDraft({ ...draft, from: e.target.value })}
                    placeholder="e.g. Shibuya"
                    className={FIELD}
                  />
                </label>
              </div>
              <label className="block">
                <span className={LABEL}>Note (optional)</span>
                <input
                  type="text"
                  value={draft.notes ?? ""}
                  onChange={(e) => setDraft({ ...draft, notes: e.target.value })}
                  className={FIELD}
                />
              </label>
              <div className="flex justify-end gap-2 pt-1">
                {lastTrain && (
                  <Button
                    type="button"
                    variant="ghost"
                    className="mr-auto text-danger"
                    onClick={() => {
                      onSave(undefined);
                      setDraft(null);
                    }}
                  >
                    Remove
                  </Button>
                )}
                <Button type="button" variant="ghost" onClick={() => setDraft(null)}>
                  Cancel
                </Button>
                <Button variant="accent" type="submit">
                  Save
                </Button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
