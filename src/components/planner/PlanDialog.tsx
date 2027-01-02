import { useState, type FormEvent } from "react";
import { Check, Dumbbell, NotebookText, Timer, Undo2 } from "lucide-react";
import { FIELD, LABEL } from "@/components/formStyles";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  afterDue,
  classFor,
  formatLength,
  isDeadline,
  isGym,
  lengthOf,
  planPatch,
  slotOf,
  toClock,
  toMinutes,
  waitPatch,
  type Block,
} from "@/lib/dayPlan";
import { formatClock } from "@/lib/when";
import type { HubClass } from "@/types/hub";
import type { WorkspaceItem } from "@/types/records";
import { dueText, lengthOptions } from "./planner";

interface PlanDialogProps {
  item: WorkspaceItem;
  today: string;
  /** Filled in when it opens */
  initial: { date: string; start: number | null };
  classes: HubClass[];
  fixedOn: (date: string) => Block[];
  onSave: (patch: Partial<WorkspaceItem>) => void;
  onStudy: (minutes: number, course?: HubClass) => void;
  onWorkout: () => void;
  onOpenNote: () => void;
  onClose: () => void;
}

export function PlanDialog({
  item,
  today,
  initial,
  classes,
  fixedOn,
  onSave,
  onStudy,
  onWorkout,
  onOpenNote,
  onClose,
}: PlanDialogProps) {
  const slot = slotOf(item);
  const [date, setDate] = useState(initial.date);
  const [time, setTime] = useState(initial.start === null ? "" : toClock(initial.start));
  const [minutes, setMinutes] = useState(lengthOf(item));
  const course = classFor(item, classes);
  const [classId, setClassId] = useState(course?.id ?? "");

  const done = item.status === "Done";
  const schoolwork = item.tag === "School" || isDeadline(item);
  const start = time ? toMinutes(time) : null;
  const clash =
    date && start !== null ? fixedOn(date).find((b) => b.start < start + minutes && b.end > start) : undefined;
  const late = date && start !== null && afterDue(item, date, start);
  const toWaiting = done ? null : waitPatch(item, today);

  // What you set here counts, also when you start right away
  const details = {
    ...(minutes !== lengthOf(item) && { minutes }),
    ...(classId !== (course?.id ?? "") && { classId: classId || undefined }),
  };
  function save(e: FormEvent) {
    e.preventDefault();
    if (!date || start === null) return;
    const moved = !slot || slot.date !== date || slot.start !== start;
    onSave({ ...details, ...(moved && planPatch(item, date, start)) });
    onClose();
  }
  function leave(patch: Partial<WorkspaceItem>, then?: () => void) {
    if (Object.keys(patch).length > 0) onSave(patch);
    onClose();
    then?.();
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="pr-8 break-words">{item.title || "Untitled task"}</DialogTitle>
          <DialogDescription>{dueText(item, today)}</DialogDescription>
        </DialogHeader>

        {!done && (schoolwork || isGym(item)) && (
          <Button
            variant="outline"
            className="h-11 w-full"
            onClick={() =>
              isGym(item) ? leave(details, onWorkout) : leave(details, () => onStudy(minutes, classes.find((c) => c.id === classId)))
            }
          >
            {isGym(item) ? <Dumbbell className="h-4 w-4" /> : <Timer className="h-4 w-4" />}
            {isGym(item) ? "Start a workout" : "Start studying"}
          </Button>
        )}

        <form onSubmit={save} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <label className="min-w-0">
              <span className={LABEL}>Day</span>
              <input type="date" required value={date} onChange={(e) => setDate(e.target.value)} className={FIELD} />
            </label>
            <label className="min-w-0">
              <span className={LABEL}>Start</span>
              <input type="time" required value={time} onChange={(e) => setTime(e.target.value)} className={FIELD} />
            </label>
            <label className={`min-w-0 ${schoolwork && classes.length > 0 ? "" : "col-span-2"}`}>
              <span className={LABEL}>Length</span>
              <select value={minutes} onChange={(e) => setMinutes(Number(e.target.value))} className={FIELD}>
                {lengthOptions(lengthOf(item)).map((m) => (
                  <option key={m} value={m}>
                    {formatLength(m)}
                  </option>
                ))}
              </select>
            </label>
            {schoolwork && classes.length > 0 && (
              <label className="min-w-0">
                <span className={LABEL}>Class</span>
                <select value={classId} onChange={(e) => setClassId(e.target.value)} className={FIELD}>
                  {!course && <option value="">Pick a class</option>}
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
          <p role="status" className="text-[12.5px] leading-relaxed text-warn empty:hidden">
            {late && "That's after it's due. "}
            {clash && `You have ${clash.title} from ${formatClock(toClock(clash.start))} to ${formatClock(toClock(clash.end))}.`}
          </p>
          <Button variant="accent" type="submit" className="h-10 w-full">
            {slot ? "Save" : "Add to this day"}
          </Button>
        </form>

        <div className="flex flex-wrap justify-center gap-1 border-t border-line/[0.08] pt-3">
          <Button variant="ghost" size="sm" onClick={() => leave({ ...details, status: done ? "To Do" : "Done" })}>
            <Check className="h-3.5 w-3.5" />
            {done ? "Not done yet" : "Mark as done"}
          </Button>
          {toWaiting && (
            <Button variant="ghost" size="sm" onClick={() => leave({ ...details, ...toWaiting })}>
              <Undo2 className="h-3.5 w-3.5" />
              {item.repeat ? "Usual time" : "Back to waiting"}
            </Button>
          )}
          <Button variant="ghost" size="sm" onClick={() => leave(details, onOpenNote)}>
            <NotebookText className="h-3.5 w-3.5" />
            Open task
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
