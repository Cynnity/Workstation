import { useRef, useState } from "react";
import { CalendarClock, CalendarPlus, FileUp } from "lucide-react";
import { useToast } from "@/components/ToastProvider";
import { Button } from "@/components/ui/button";
import { CalendarAlerts } from "@/components/workspace/CalendarAlerts";
import { useTodayKey } from "@/hooks/useNow";
import { isFromCanvas, parseCalendar, type DueItem } from "@/lib/canvasImport";
import { isSchoolwork, upcomingSchoolwork } from "@/lib/taskIcs";
import { schoolClock } from "@/lib/dueTime";
import { formatClock, formatDay } from "@/lib/when";
import type { WorkspaceItem } from "@/types/records";
import { Panel, QUIET_BUTTON } from "./parts";

const SHOWN = 6;

export function CanvasSection({
  tasks,
  onImport,
  onOpenTask,
}: {
  tasks: WorkspaceItem[];
  onImport: (due: DueItem[]) => { added: number; changed: number };
  onOpenTask: (id: string) => void;
}) {
  const today = useTodayKey();
  const { show } = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const [alertsOpen, setAlertsOpen] = useState(false);
  const upcoming = upcomingSchoolwork(tasks, today);
  const imported = tasks.some(isFromCanvas);
  const due = tasks
    .filter((t) => t.status !== "Done" && isSchoolwork(t))
    .sort((a, b) => `${a.date} ${a.time ?? "99"}`.localeCompare(`${b.date} ${b.time ?? "99"}`));

  async function read(file: File) {
    const items = parseCalendar(await file.text());
    if (items.length === 0) {
      show({ key: "canvas", message: "No dates found in that file", detail: "Choose the .ics file from Canvas’s calendar feed.", durationMs: 8_000 });
      return;
    }
    const { added, changed } = onImport(items);
    show({
      key: "canvas",
      message: added + changed === 0 ? "Already up to date" : `${added} added, ${changed} updated`,
      detail: added + changed === 0 ? "Nothing new is due from today on." : "They’re in your Planner under School.",
      durationMs: 8_000,
    });
  }

  return (
    <Panel
      icon={CalendarClock}
      title="Due next"
      action={
        <>
          <input
            ref={fileRef}
            type="file"
            accept=".ics,text/calendar"
            className="hidden"
            aria-label="Canvas calendar file"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (file) void read(file);
            }}
          />
          <Button size="sm" variant="outline" onClick={() => fileRef.current?.click()} className={QUIET_BUTTON}>
            <FileUp /> {imported ? "Update from Canvas" : "Add from Canvas"}
          </Button>
        </>
      }
    >
      {due.length > 0 && (
        <ul className="mb-2">
          {due.slice(0, SHOWN).map((task) => (
            <li key={task.id}>
              <button
                type="button"
                onClick={() => onOpenTask(task.id)}
                className="flex min-h-11 w-full items-center justify-between gap-3 rounded-lg px-2 text-left hover:bg-line/[0.05]"
              >
                <span className="min-w-0">
                  <span className="block truncate text-[13.5px] text-ink">{task.title}</span>
                  {task.metric && <span className="block truncate text-[11.5px] text-ink-muted">{task.metric}</span>}
                </span>
                <span className={`shrink-0 text-right text-[12px] ${task.date < today ? "text-danger" : "text-ink-soft"}`}>
                  {formatDay(task.date, today)}
                  {task.time && <span className="block text-ink-muted">{formatClock(task.time)}</span>}
                  {schoolClock(task) && <span className="block text-[11.5px] text-ink-muted">{schoolClock(task)}</span>}
                </span>
              </button>
            </li>
          ))}
          {due.length > SHOWN && (
            <li className="px-2 pt-1 text-[12px] text-ink-muted">{due.length - SHOWN} more in Planner</li>
          )}
        </ul>
      )}
      {upcoming.length > 0 && (
        <Button variant="outline" onClick={() => setAlertsOpen(true)} className="mb-2 h-10 w-full gap-1.5">
          <CalendarPlus className="h-4 w-4" />
          Get alerts on your phone
        </Button>
      )}
      <CalendarAlerts
        open={alertsOpen}
        onOpenChange={setAlertsOpen}
        tasks={upcoming}
        description="You get an alert the day before and another closer to the deadline."
        fileName="school-deadlines.ics"
      />
      <details className="text-[12.5px] text-ink-soft">
        <summary className="cursor-pointer py-1 font-medium hover:text-ink">How to get your Canvas file</summary>
        <ol className="mt-1 list-decimal space-y-1 pl-5 leading-relaxed">
          <li>In Canvas on a computer, open Calendar.</li>
          <li>Choose Calendar Feed at the bottom right, then click the link to download the file.</li>
          <li>Choose that file here. Do it again whenever you want new due dates.</li>
        </ol>
        <p className="mt-2">Don’t share the feed link: anyone who has it can see your calendar.</p>
      </details>
    </Panel>
  );
}
