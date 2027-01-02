import { useTripPlace } from "./tripPlaceContext";
import { useState } from "react";
import { MapPin } from "lucide-react";
import { NumberInput } from "@/components/NumberInput";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { hasPosition } from "@/lib/tripPlace";
import { geocodePlace } from "@/lib/liveApis";
import type { StopPatch } from "@/lib/tripEdits";
import {
  ALL_TRIP_CATEGORIES,
  type TripCategory,
  type TripDay,
  type TripStop,
} from "@/types/trip";
import { FIELD, LABEL } from "@/components/formStyles";
import { JapaneseFields } from "./JapaneseFields";

interface StopEditorDialogProps {
  target: { dayId: string; stop: TripStop } | null;
  days: TripDay[];
  onClose: () => void;
  onSave: (
    dayId: string,
    stopId: string,
    patch: StopPatch,
    toDayId: string,
  ) => void;
}

export function StopEditorDialog({
  target,
  days,
  onClose,
  onSave,
}: StopEditorDialogProps) {
  return (
    <Dialog open={target !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Edit stop</DialogTitle>
          <DialogDescription className="text-ink-soft">
            Change the details, fix the pin, or move it to another day.
          </DialogDescription>
        </DialogHeader>
        {target && (
          <StopForm
            key={target.stop.id}
            dayId={target.dayId}
            stop={target.stop}
            days={days}
            onCancel={onClose}
            onSave={(patch, toDayId) => {
              onSave(target.dayId, target.stop.id, patch, toDayId);
              onClose();
            }}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function StopForm({
  dayId,
  stop,
  days,
  onCancel,
  onSave,
}: {
  dayId: string;
  stop: TripStop;
  days: TripDay[];
  onCancel: () => void;
  onSave: (patch: StopPatch, toDayId: string) => void;
}) {
  const { place, symbol, cents } = useTripPlace();
  const [title, setTitle] = useState(stop.title);
  const [time, setTime] = useState(stop.time);
  const [category, setCategory] = useState(stop.category);
  const [costJpy, setCostJpy] = useState(stop.costJpy);
  const [notes, setNotes] = useState(stop.notes ?? "");
  const [toDayId, setToDayId] = useState(dayId);
  const [placeQuery, setPlaceQuery] = useState("");
  const [pin, setPin] = useState({ lat: stop.lat, lng: stop.lng });
  const [pinStatus, setPinStatus] = useState<string | null>(null);
  const [searching, setSearching] = useState(false);
  const [japanese, setJapanese] = useState({
    nameJa: stop.nameJa,
    addressJa: stop.addressJa,
  });

  async function handleFindPlace() {
    const city = days.find((d) => d.id === toDayId)?.city;
    setSearching(true);
    try {
      const hit = await geocodePlace(placeQuery.trim() || title, city || place.name, place.country);
      if (hit) setPin({ lat: hit.lat, lng: hit.lng });
      setPinStatus(
        hit
          ? `Pin moves to ${hit.displayName}`
          : "Nothing found, so the pin stays where it is. Try the address.",
      );
    } catch {
      setPinStatus("The search needs a connection. The pin stays where it is.");
    } finally {
      setSearching(false);
    }
  }

  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (!title.trim()) return;
        onSave(
          {
            title: title.trim(),
            time,
            category,
            costJpy,
            notes: notes.trim() || undefined,
            ...pin,
            nameJa: japanese.nameJa?.trim() || undefined,
            addressJa: japanese.addressJa?.trim() || undefined,
          },
          toDayId,
        );
      }}
    >
      <label className="block">
        <span className={LABEL}>Name</span>
        <input
          type="text"
          required
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className={FIELD}
        />
      </label>

      <div className="grid grid-cols-2 gap-3">
        <label className="block min-w-0">
          <span className={LABEL}>Day</span>
          <select
            value={toDayId}
            onChange={(e) => setToDayId(e.target.value)}
            className={FIELD}
          >
            {days.map((d) => (
              <option key={d.id} value={d.id}>
                Day {d.dayNumber} · {d.city}
              </option>
            ))}
          </select>
        </label>
        <label className="block min-w-0">
          <span className={LABEL}>Time</span>
          <input
            type="time"
            value={time}
            onChange={(e) => setTime(e.target.value)}
            className={FIELD}
          />
        </label>
        <label className="block min-w-0">
          <span className={LABEL}>Category</span>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as TripCategory)}
            className={FIELD}
          >
            {ALL_TRIP_CATEGORIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        <label className="block min-w-0">
          <span className={LABEL}>Cost ({symbol})</span>
          <NumberInput
            integer={!cents}
            value={costJpy}
            onValueChange={setCostJpy}
            className={FIELD}
          />
        </label>
      </div>

      <label className="block">
        <span className={LABEL}>Notes</span>
        <textarea
          rows={3}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          className={`${FIELD} resize-y`}
        />
      </label>

      <div>
        <label className="block">
          <span className={LABEL}>Map pin</span>
          <div className="flex gap-2">
            <input
              type="text"
              value={placeQuery}
              onChange={(e) => setPlaceQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key !== "Enter") return;
                e.preventDefault();
                void handleFindPlace();
              }}
              placeholder={title || "Place or address"}
              className={FIELD}
            />
            <Button
              type="button"
              variant="outline"
              disabled={searching}
              onClick={() => void handleFindPlace()}
              className="shrink-0 gap-1.5 border-line/[0.12] bg-line/[0.04]"
            >
              <MapPin className="h-3.5 w-3.5" />
              {searching ? "Finding…" : "Find"}
            </Button>
          </div>
        </label>
        <p role="status" className="mt-1 text-[11px] text-ink-soft">
          {pinStatus ?? (hasPosition(pin) ? "Search again if the pin is in the wrong place." : "Not on the map yet. Search for it here.")}
        </p>
      </div>

      {place.japan && (
        <JapaneseFields
          query={title}
          city={days.find((d) => d.id === toDayId)?.city ?? ""}
          value={japanese}
          onChange={(patch) => setJapanese((prev) => ({ ...prev, ...patch }))}
        />
      )}

      <div className="flex justify-end gap-2 pt-1">
        <Button type="button" variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
        <Button variant="accent" type="submit">
          Save stop
        </Button>
      </div>
    </form>
  );
}
