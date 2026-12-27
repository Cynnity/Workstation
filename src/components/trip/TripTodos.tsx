import { useEffect, useState } from "react";
import { CalendarPlus, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useTodayKey } from "@/hooks/useNow";
import { saveCalendarFile } from "@/lib/download";
import { storage } from "@/lib/storage";
import { buildTasksIcs, japanDates, upcomingTripTasks } from "@/lib/taskIcs";
import { formatClock, formatDay } from "@/lib/when";
import type { WorkspaceItem } from "@/types/records";
import type { TripDay } from "@/types/trip";

/** Which to-dos went to this device's calendar, and for when */
const ADDED_KEY = "ws-calendar-added";
const whenOf = (task: WorkspaceItem) => `${task.date} ${task.time ?? ""}`;

function readAdded(): Record<string, string> {
  try {
    return JSON.parse(localStorage.getItem(ADDED_KEY) ?? "{}") as Record<string, string>;
  } catch {
    return {};
  }
}

interface TripTodosProps {
  tasks: WorkspaceItem[];
  days: TripDay[];
}

/** The trip's open to-dos, with a way into the phone's own calendar for alerts. */
export function TripTodos({ tasks, days }: TripTodosProps) {
  const upcoming = upcomingTripTasks(tasks, useTodayKey());
  const [open, setOpen] = useState(false);
  const [added, setAdded] = useState(readAdded);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const ids = upcoming.map((t) => t.id).join("|");

  // Read ahead: a phone only opens its share sheet right after a tap
  useEffect(() => {
    if (!open) return;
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

  if (upcoming.length === 0) return null;

  const isAdded = (task: WorkspaceItem) => added[task.id] === whenOf(task);
  const left = upcoming.filter((t) => !isAdded(t));

  async function add(list: WorkspaceItem[], fileName: string) {
    const text = buildTasksIcs(list, notes, japanDates(days));
    if (!(await saveCalendarFile(fileName, text))) return;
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
    <section
      aria-label="Trip to-dos"
      className="flex items-center gap-3 rounded-2xl border border-line/[0.08] bg-card px-4 py-3"
    >
      <div className="min-w-0 flex-1">
        <h2 className="text-[13px] font-semibold text-ink">
          {upcoming.length} trip {upcoming.length === 1 ? "to-do" : "to-dos"} ahead
        </h2>
        <p className="mt-0.5 line-clamp-2 text-[12px] text-ink-soft">
          Next: {upcoming[0].title} · {formatDay(upcoming[0].date)}
        </p>
      </div>
      <Button variant="outline" className="h-10 shrink-0 gap-1.5" onClick={() => setOpen(true)}>
        <CalendarPlus className="h-4 w-4" />
        Get alerts
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="grid-cols-1 border-line/[0.1] bg-sidebar text-ink sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Add to-dos to your calendar</DialogTitle>
            <DialogDescription className="text-ink-soft">
              You get an alert 15 minutes before, or at 9 AM when there’s no time. Alerts work with
              this app closed.
            </DialogDescription>
          </DialogHeader>

          <ul className="max-h-[45vh] divide-y divide-line/[0.07] overflow-y-auto">
            {upcoming.map((task) => (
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
            {left.length < upcoming.length && (
              <Button variant="ghost" className="h-10" onClick={forget}>
                Clear marks
              </Button>
            )}
            <Button
              disabled={left.length === 0}
              className="h-10 border-transparent text-on-accent"
              style={{ backgroundColor: "var(--ws-accent)" }}
              onClick={() => void add(left, "trip-to-dos.ics")}
            >
              {left.length === 0
                ? "All added"
                : left.length === upcoming.length
                  ? `Add all ${left.length}`
                  : `Add the other ${left.length}`}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </section>
  );
}
