import { useState, type FormEvent } from "react";
import { DialogButtons } from "@/components/flashcards/parts";
import { FIELD, LABEL } from "@/components/formStyles";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { DayHours } from "@/hooks/useDayHours";
import { formatLength, lengthOf, soonOnes, toClock, type Placed } from "@/lib/dayPlan";
import { dayInText, formatClock } from "@/lib/when";
import type { WorkspaceItem } from "@/types/records";
import { dueText } from "./planner";

const names = (items: WorkspaceItem[]) => items.map((i) => i.title).join(", ");

/** What Fill my day came up with. Nothing changes until you accept it. */
export function FillDialog({
  placed,
  noRoom,
  date,
  today,
  onAccept,
  onClose,
}: {
  placed: Placed[];
  noRoom: WorkspaceItem[];
  date: string;
  today: string;
  onAccept: (picked: Placed[]) => void;
  onClose: () => void;
}) {
  const [picked, setPicked] = useState(() => new Set(soonOnes(placed.map((p) => p.item), date).map((i) => i.id)));
  const toggle = (id: string) => {
    const next = new Set(picked);
    if (!next.delete(id)) next.add(id);
    setPicked(next);
  };
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{placed.length > 0 ? `A plan for ${dayInText(date, today)}` : "No open time left"}</DialogTitle>
          <DialogDescription>
            {placed.length > 0
              ? "Nearest due date first. Untick what you don't want."
              : "Try a shorter length, another day, or longer day hours."}
          </DialogDescription>
        </DialogHeader>
        {placed.length > 0 && (
          <ul className="-mx-1 max-h-[46dvh] space-y-0.5 overflow-y-auto px-1">
            {placed.map(({ item, start }) => (
              <li key={item.id}>
                <label className="flex cursor-pointer items-center gap-3 rounded-lg px-2 py-2 hover:bg-line/[0.05]">
                  <input
                    type="checkbox"
                    checked={picked.has(item.id)}
                    onChange={() => toggle(item.id)}
                    className="h-4.5 w-4.5 shrink-0 accent-[var(--ws-accent)]"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block text-[13.5px] break-words text-ink">{item.title}</span>
                    <span className="block text-[12px] text-ink-soft">{dueText(item, today)}</span>
                  </span>
                  <span className="shrink-0 text-right text-[12.5px] text-ink tabular-nums">
                    {formatClock(toClock(start))}
                    <span className="block text-[11px] text-ink-soft">{formatLength(lengthOf(item))}</span>
                  </span>
                </label>
              </li>
            ))}
          </ul>
        )}
        {noRoom.length > 0 && <p className="text-[12.5px] leading-relaxed text-ink-soft">Doesn't fit: {names(noRoom)}</p>}
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            {placed.length > 0 ? "Cancel" : "Close"}
          </Button>
          {placed.length > 0 && (
            <Button variant="accent" disabled={picked.size === 0} onClick={() => onAccept(placed.filter((p) => picked.has(p.item.id)))}>
              Add {picked.size} {picked.size === 1 ? "task" : "tasks"}
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function LateDialog({ onMove, onClose }: { onMove: (minutes: number) => void; onClose: () => void }) {
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Running late?</DialogTitle>
          <DialogDescription>
            Moves the rest of today's tasks. Classes and shifts stay where they are, and tasks go around them.
          </DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-2">
          {[15, 30].map((minutes) => (
            <Button key={minutes} variant="accent" className="h-12" onClick={() => onMove(minutes)}>
              {minutes} min later
            </Button>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function HoursDialog({ dayHours, onClose }: { dayHours: DayHours; onClose: () => void }) {
  const [start, setStart] = useState(dayHours.start);
  const [end, setEnd] = useState(dayHours.end);
  const wrong = Boolean(start && end) && end <= start;
  function save(e: FormEvent) {
    e.preventDefault();
    if (wrong) return;
    dayHours.setHours({ start, end });
    onClose();
  }
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Your day</DialogTitle>
          <DialogDescription>Fill my day only plans tasks between these times.</DialogDescription>
        </DialogHeader>
        <form onSubmit={save} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <label className="min-w-0">
              <span className={LABEL}>From</span>
              <input type="time" required value={start} onChange={(e) => setStart(e.target.value)} className={FIELD} />
            </label>
            <label className="min-w-0">
              <span className={LABEL}>Until</span>
              <input type="time" required value={end} onChange={(e) => setEnd(e.target.value)} className={FIELD} />
            </label>
          </div>
          {wrong && (
            <p role="alert" className="text-[12.5px] text-danger">
              The end has to be later than the start.
            </p>
          )}
          <DialogButtons onCancel={onClose} save="Save" disabled={wrong} />
        </form>
      </DialogContent>
    </Dialog>
  );
}
