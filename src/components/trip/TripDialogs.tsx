import { useState } from "react";
import { DialogButtons } from "@/components/flashcards/parts";
import { FIELD, LABEL } from "@/components/formStyles";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { Trips } from "@/hooks/useTrips";
import { COUNTRIES, currencyWord, tripSymbol } from "@/lib/tripPlace";

const CURRENCIES = [...new Set(COUNTRIES.map((c) => c.currency))].sort();
/** "America/New_York" reads better as "New York" */
const cityOf = (timeZone: string) => timeZone.split("/").pop()!.replace(/_/g, " ");

interface NewTripDialogProps {
  onCreate: Trips["create"];
  onCreated: () => void;
  onClose: () => void;
}

export function NewTripDialog({ onCreate, onCreated, onClose }: NewTripDialogProps) {
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [currency, setCurrency] = useState("USD");
  const [city, setCity] = useState("");
  const [timeZone, setTimeZone] = useState("");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [budget, setBudget] = useState("");
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState("");
  const country = COUNTRIES.find((c) => c.code === code);

  async function save() {
    if (!country || saving) return;
    setSaving(true);
    try {
      await onCreate({ name, country: code, city, currency, timeZone, start, end, budgetUsd: Number(budget) || 0 });
      onClose();
      onCreated();
    } catch (error) {
      console.error("Couldn't make the trip", error);
      setProblem("Couldn’t save. This device may be out of space.");
      setSaving(false);
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>New trip</DialogTitle>
          <DialogDescription className="text-ink-soft">It gets its own plan, bookings, packing list and budget.</DialogDescription>
        </DialogHeader>
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
        >
          <label className="block">
            <span className={LABEL}>Name</span>
            <input type="text" required value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Seoul with friends" className={FIELD} />
          </label>
          <label className="block">
            <span className={LABEL}>Country</span>
            <select
              required
              value={code}
              onChange={(e) => {
                const next = COUNTRIES.find((c) => c.code === e.target.value);
                setCode(e.target.value);
                if (!next) return;
                setCurrency(next.currency);
                setTimeZone(next.timeZones[0]);
              }}
              className={FIELD}
            >
              <option value="">Pick one</option>
              {COUNTRIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className={LABEL}>Main city</span>
            <input type="text" value={city} onChange={(e) => setCity(e.target.value)} placeholder="Optional. Places are looked up near it" className={FIELD} />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block min-w-0">
              <span className={LABEL}>First day</span>
              <input
                type="date"
                value={start}
                onChange={(e) => {
                  setStart(e.target.value);
                  if (end && end < e.target.value) setEnd("");
                }}
                className={FIELD}
              />
            </label>
            <label className="block min-w-0">
              <span className={LABEL}>Last day</span>
              <input type="date" min={start || undefined} value={end} onChange={(e) => setEnd(e.target.value)} className={FIELD} />
            </label>
            {country && (
              <label className="block min-w-0">
                <span className={LABEL}>Prices are in</span>
                <select value={currency} onChange={(e) => setCurrency(e.target.value)} className={FIELD}>
                  {CURRENCIES.map((c) => (
                    <option key={c} value={c}>
                      {currencyWord(c) === c ? c : `${c}, ${currencyWord(c)}`}
                      {tripSymbol(c) !== c && ` (${tripSymbol(c)})`}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {country && country.timeZones.length > 1 && (
              <label className="block min-w-0">
                <span className={LABEL}>Same time as</span>
                <select value={timeZone} onChange={(e) => setTimeZone(e.target.value)} className={FIELD}>
                  {country.timeZones.map((z) => (
                    <option key={z} value={z}>
                      {cityOf(z)}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label className="block min-w-0">
              <span className={LABEL}>Budget in dollars</span>
              <input type="number" inputMode="decimal" min={0} step="any" value={budget} onChange={(e) => setBudget(e.target.value)} placeholder="Optional" className={FIELD} />
            </label>
          </div>
          {problem && (
            <p role="alert" className="text-[12px] text-danger">
              {problem}
            </p>
          )}
          <DialogButtons onCancel={onClose} save="Make trip" disabled={saving} />
        </form>
      </DialogContent>
    </Dialog>
  );
}

interface EditTripDialogProps {
  name: string;
  onSave: (name: string) => void;
  /** Missing for the only trip there is */
  onDelete?: () => void;
  onClose: () => void;
}

export function EditTripDialog({ name: old, onSave, onDelete, onClose }: EditTripDialogProps) {
  const [name, setName] = useState(old);
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Edit trip</DialogTitle>
          <DialogDescription className="text-ink-soft">
            {onDelete ? "Deleting only hides it. You can put it back from All trips." : "Days, bookings and the budget are changed in the trip itself."}
          </DialogDescription>
        </DialogHeader>
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (name.trim() !== old) onSave(name);
            onClose();
          }}
        >
          <label className="block">
            <span className={LABEL}>Name</span>
            <input type="text" required value={name} onChange={(e) => setName(e.target.value)} className={FIELD} />
          </label>
          <DialogButtons
            onDelete={
              onDelete &&
              (() => {
                onDelete();
                onClose();
              })
            }
            onCancel={onClose}
            save="Save"
          />
        </form>
      </DialogContent>
    </Dialog>
  );
}
