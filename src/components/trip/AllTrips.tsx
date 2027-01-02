import { useState } from "react";
import { Pencil, Plus, RotateCcw } from "lucide-react";
import { SectionPage } from "@/components/SectionPage";
import { count, ROUND_BUTTON } from "@/components/flashcards/parts";
import { Button } from "@/components/ui/button";
import { useTodayKey } from "@/hooks/useNow";
import type { OpenTrip, Trips } from "@/hooks/useTrips";
import { getTripStatus } from "@/lib/today";
import { placeOf } from "@/lib/tripPlace";
import { tripDates } from "@/lib/trips";
import { formatDateRange } from "@/lib/when";
import { EditTripDialog, NewTripDialog } from "./TripDialogs";

interface AllTripsProps {
  trips: Trips;
  onOpen: (id: string) => void;
  onCreated: () => void;
}

export function AllTrips({ trips, onOpen, onCreated }: AllTripsProps) {
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<OpenTrip | null>(null);
  const today = useTodayKey();
  const { open, waiting, deleted } = trips;
  const startOf = (t: OpenTrip) => tripDates(t.trip.state.days).start ?? "9999";
  const isOver = (t: OpenTrip) => (tripDates(t.trip.state.days).end ?? "9999") < today;
  // What's ahead first, then the past with the latest first
  const sorted = [...open].sort(
    (a, b) => Number(isOver(a)) - Number(isOver(b)) || (isOver(a) ? startOf(b).localeCompare(startOf(a)) : startOf(a).localeCompare(startOf(b))),
  );

  return (
    <SectionPage>
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-[17px] font-semibold tracking-tight text-ink">All trips</h2>
        <Button variant="accent" onClick={() => setAdding(true)}>
          <Plus className="h-4 w-4" />
          New trip
        </Button>
      </div>

      <ul className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        {sorted.map((t) => (
          <TripCard key={t.entry.id} open={t} today={today} onOpen={() => onOpen(t.entry.id)} onEdit={() => setEditing(t)} />
        ))}
        {waiting.map((t) => (
          <li key={t.id} className="rounded-2xl border border-dashed border-line/[0.14] px-4 py-3.5">
            <p className="text-[15px] font-medium text-ink">{t.name}</p>
            <p className="mt-0.5 text-[12.5px] text-ink-soft">Not on this device yet. It shows up after the next sync.</p>
          </li>
        ))}
      </ul>

      {deleted.length > 0 && (
        <section aria-label="Deleted trips" className="rounded-2xl border border-line/[0.08] bg-card px-4 pt-3 pb-1">
          <h3 className="text-[14px] font-semibold text-ink">Deleted trips</h3>
          <ul className="divide-y divide-line/[0.06]">
            {deleted.map((t) => (
              <li key={t.id} className="flex items-center justify-between gap-3 py-2.5">
                <div className="min-w-0">
                  <p className="truncate text-[13.5px] text-ink-soft">{t.name}</p>
                  {t.start && <p className="text-[12px] text-ink-muted">{formatDateRange(t.start, t.end)}</p>}
                </div>
                <Button variant="outline" size="sm" onClick={() => trips.restore(t.id)} aria-label={`Put ${t.name} back`}>
                  <RotateCcw className="h-3.5 w-3.5" />
                  Put back
                </Button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {adding && <NewTripDialog onCreate={trips.create} onClose={() => setAdding(false)} onCreated={onCreated} />}
      {editing && (
        <EditTripDialog
          name={editing.trip.state.tripName}
          onSave={editing.trip.rename}
          onDelete={open.length > 1 ? () => trips.remove(editing) : undefined}
          onClose={() => setEditing(null)}
        />
      )}
    </SectionPage>
  );
}

function TripCard({ open: { entry, trip }, today, onOpen, onEdit }: { open: OpenTrip; today: string; onOpen: () => void; onEdit: () => void }) {
  const { state, stats } = trip;
  const { start, end } = tripDates(state.days);
  const status = getTripStatus(state.days, today);
  const [big, small] =
    status?.phase === "before"
      ? [String(status.daysLeft), status.daysLeft === 1 ? "day to go" : "days to go"]
      : status?.phase === "during" || status?.phase === "gap"
        ? ["Now", status.phase === "during" ? `day ${status.day.dayNumber}` : ""]
        : end
          ? [end.slice(0, 4), "been there"]
          : ["?", "no dates yet"];
  const detail = [
    state.days.length > 0 && count(state.days.length, "day"),
    stats.totalStops > 0 && count(stats.totalStops, "stop"),
    state.totalBudgetUsd > 0 && `$${state.totalBudgetUsd.toLocaleString("en-US")} budget`,
  ].filter(Boolean);
  return (
    <li className="flex items-center overflow-hidden rounded-2xl border border-line/[0.08] bg-card transition-colors hover:border-line/[0.2]">
      <button type="button" onClick={onOpen} className="flex min-w-0 flex-1 items-stretch text-left">
        <span
          className="flex w-24 shrink-0 flex-col items-center justify-center px-2 py-4 text-center text-ink"
          style={{ backgroundColor: `color-mix(in srgb, ${entry.color} 24%, transparent)` }}
        >
          <span className="text-[24px] leading-none font-semibold tracking-tight tabular-nums">{big}</span>
          {small && <span className="mt-1 text-[11px]">{small}</span>}
        </span>
        <span className="min-w-0 flex-1 self-center px-4 py-3.5">
          <span className="block truncate text-[16px] font-semibold tracking-tight text-ink">{state.tripName}</span>
          <span className="block text-[13px] text-ink-soft">
            {placeOf(state).name}
            {start && `, ${formatDateRange(start, end)}`}
          </span>
          {detail.length > 0 && <span className="mt-0.5 block text-[12px] text-ink-muted">{detail.join(", ")}</span>}
        </span>
      </button>
      <button type="button" onClick={onEdit} aria-label={`Edit ${state.tripName}`} className={`${ROUND_BUTTON} mr-2`}>
        <Pencil className="h-4 w-4" />
      </button>
    </li>
  );
}
