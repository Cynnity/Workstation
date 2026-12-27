import { useEffect, useState } from "react";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { saveCalendarFile } from "@/lib/download";
import { storage } from "@/lib/storage";
import { buildTasksIcs } from "@/lib/taskIcs";
import { formatClock, formatDay } from "@/lib/when";
import type { WorkspaceItem } from "@/types/records";

/** Which to-dos went to this device's calendar, and for when */
const ADDED_KEY = "ws-calendar-added";
const whenOf = (task: WorkspaceItem) =>
  task.dueAt !== undefined ? String(task.dueAt) : `${task.date} ${task.time ?? ""}`;

function readAdded(): Record<string, string> {
  try {
    return JSON.parse(localStorage.getItem(ADDED_KEY) ?? "{}") as Record<string, string>;
  } catch {
    return {};
  }
}

interface CalendarAlertsProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  tasks: WorkspaceItem[];
  /** When the alerts go off */
  description: string;
  fileName: string;
  /** Dates spent in Japan, where typed times are Japan time */
  japan?: [string, string] | null;
}

/** Puts tasks in the phone's own calendar, which can alert while this app is closed. */
export function CalendarAlerts({ open, onOpenChange, tasks, description, fileName, japan = null }: CalendarAlertsProps) {
  const [added, setAdded] = useState(readAdded);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const ids = tasks.map((t) => t.id).join("|");

  // Read ahead: a phone only opens its share sheet right after a tap
  useEffect(() => {
    if (!open || !ids) return;
    let current = true;
    void Promise.all(
      ids.split("|").map(async (id) => [id, (await storage.readMarkdown(id)) ?? ""] as const),
    )
      .then((entries) => current && setNotes(Object.fromEntries(entries)))
      .catch((error) => console.error("Couldn't read the to-do notes", error));
    return () => {
      current = false;
    };
  }, [open, ids]);

  const isAdded = (task: WorkspaceItem) => added[task.id] === whenOf(task);
  const left = tasks.filter((t) => !isAdded(t));

  async function add(list: WorkspaceItem[], name: string) {
    const text = buildTasksIcs(list, notes, japan);
    if (!(await saveCalendarFile(name, text))) return;
    const next = { ...added, ...Object.fromEntries(list.map((t) => [t.id, whenOf(t)])) };
    setAdded(next);
    try {
      localStorage.setItem(ADDED_KEY, JSON.stringify(next));
    } catch {
      // Private mode: the check marks last until the page is left
    }
  }

  function forget() {
    setAdded({});
    try {
      localStorage.removeItem(ADDED_KEY);
    } catch {
      // Nothing was stored
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="grid-cols-1 border-line/[0.1] bg-sidebar text-ink sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Add to-dos to your calendar</DialogTitle>
          <DialogDescription className="text-ink-soft">
            {description} Alerts work with this app closed.
          </DialogDescription>
        </DialogHeader>

        <ul className="max-h-[45vh] divide-y divide-line/[0.07] overflow-y-auto">
          {tasks.map((task) => (
            <li key={task.id} className="flex min-h-13 items-center gap-3 py-1.5 pr-1">
              <div className="min-w-0 flex-1">
                <p className="text-[13px] text-ink">{task.title}</p>
                <p className="text-[12px] text-ink-muted">
                  {formatDay(task.date)}
                  {task.time && ` · ${formatClock(task.time)}`}
                </p>
              </div>
              {isAdded(task) ? (
                <span className="flex shrink-0 items-center gap-1 px-2 text-[12px] text-ink-soft">
                  <Check className="h-3.5 w-3.5" /> Added
                </span>
              ) : (
                <Button
                  variant="outline"
                  className="h-10 shrink-0"
                  aria-label={`Add ${task.title}`}
                  onClick={() => void add([task], "to-do.ics")}
                >
                  Add
                </Button>
              )}
            </li>
          ))}
        </ul>

        <p className="text-[12px] text-ink-soft">
          On iPhone, pick Calendar or Save to Files, then open the file. If it only takes one
          event, add them one by one here instead.
        </p>
        <div className="flex justify-end gap-2">
          {left.length < tasks.length && (
            <Button variant="ghost" className="h-10" onClick={forget}>
              Clear marks
            </Button>
          )}
          <Button
            disabled={left.length === 0}
            className="h-10 border-transparent text-on-accent"
            style={{ backgroundColor: "var(--ws-accent)" }}
            onClick={() => void add(left, fileName)}
          >
            {left.length === 0
              ? "All added"
              : left.length === tasks.length
                ? `Add all ${left.length}`
                : `Add the other ${left.length}`}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
