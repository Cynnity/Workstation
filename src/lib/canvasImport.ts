import { localWhen, momentIn, SCHOOL_ZONE } from "@/lib/dueTime";
import type { WorkspaceItem } from "@/types/records";

export interface DueItem {
  id: string;
  title: string;
  date: string;
  time?: string;
  /** The exact moment, when the file gives one */
  dueAt?: number;
  /** Canvas puts the course in brackets behind the title */
  course?: string;
  details: string;
}

const PREFIX = "canvas-";
export const isFromCanvas = (item: { id: string }) => item.id.startsWith(PREFIX);
export const TRIP_PREFIX = "trip-";
/** Importing the trip file again sets its date and time back */
export const isFromTrip = (item: { id: string }) => item.id.startsWith(TRIP_PREFIX);

const unescape = (text: string) =>
  text.replace(/\\([nN,;\\])/g, (_, c: string) => (/n/i.test(c) ? "\n" : c));

/** Safe as a file name, and the same for the same event on every device. */
export const idFor = (uid: string, prefix = PREFIX) =>
  `${prefix}${uid.replace(/[^a-zA-Z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 80)}`;

/** Canvas leaves out the time of work due at 11:59 PM, and gives only the date. */
const isAssignment = (uid: string) => /^event-(sub-)?assignment-/.test(uid);

function readWhen(name: string, value: string, uid: string): Pick<DueItem, "date" | "time" | "dueAt"> | null {
  const m = value.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?$/);
  if (!m) return null;
  const [, y, mo, d, h, min, , utc] = m;
  if (!h || /VALUE=DATE(;|$)/i.test(name)) {
    const date = `${y}-${mo}-${d}`;
    if (!isAssignment(uid)) return { date };
    const dueAt = momentIn(SCHOOL_ZONE, date, "23:59");
    return { ...localWhen(dueAt), dueAt };
  }
  if (!utc) return { date: `${y}-${mo}-${d}`, time: `${h}:${min}` };
  const dueAt = Date.UTC(+y, +mo - 1, +d, +h, +min);
  return { ...localWhen(dueAt), dueAt };
}

/** Reads the events of a calendar (.ics) file. */
export function parseCalendar(text: string): DueItem[] {
  // A line starting with a space continues the one before it
  const lines = text.replace(/\r\n?/g, "\n").replace(/\n[ \t]/g, "").split("\n");
  const items = new Map<string, DueItem>();
  let event: Record<string, { name: string; value: string }> | null = null;
  let nested = 0;
  for (const line of lines) {
    if (line === "BEGIN:VEVENT") {
      event = {};
      nested = 0;
    } else if (line === "END:VEVENT") {
      const when = event?.DTSTART && readWhen(event.DTSTART.name, event.DTSTART.value, event.UID?.value ?? "");
      const summary = event?.SUMMARY ? unescape(event.SUMMARY.value).trim() : "";
      if (event && when && summary) {
        const course = summary.match(/^(.*\S)\s*\[([^[\]]+)\]$/);
        const uid = event.UID?.value || `${summary}-${event.DTSTART.value}`;
        const id = idFor(uid);
        items.set(id, {
          id,
          title: course ? course[1] : summary,
          course: course ? course[2].trim() : "",
          details: unescape(event.DESCRIPTION?.value ?? "").replace(/\s+/g, " ").trim(),
          ...when,
        });
      }
      event = null;
    } else if (event) {
      // Reminders inside an event have fields with the same names
      if (line.startsWith("BEGIN:")) nested++;
      else if (line.startsWith("END:")) nested--;
      else if (nested === 0) {
        const colon = line.search(/:(?=(?:[^"]*"[^"]*")*[^"]*$)/);
        if (colon > 0) {
          const name = line.slice(0, colon);
          event[name.split(";")[0].toUpperCase()] ??= { name, value: line.slice(colon + 1) };
        }
      }
    }
  }
  return [...items.values()].sort((a, b) =>
    `${a.date} ${a.time ?? ""}`.localeCompare(`${b.date} ${b.time ?? ""}`),
  );
}

/**
 * Adds what's still ahead to the tasks and moves the ones whose date changed.
 * Finished tasks, tags and notes stay as they are.
 */
export function mergeDueItems(
  tasks: WorkspaceItem[],
  due: DueItem[],
  today: string,
  now = Date.now(),
  { tag = "School", past = false } = {},
): { tasks: WorkspaceItem[]; added: number; changed: number } {
  const incoming = new Map(due.map((d) => [d.id, d]));
  let changed = 0;
  const kept = tasks.map((task) => {
    const item = incoming.get(task.id);
    if (!item) return task;
    incoming.delete(task.id);
    const sameTime =
      item.dueAt !== undefined || task.dueAt !== undefined
        ? task.dueAt === item.dueAt
        : task.date === item.date && task.time === item.time;
    if (task.title === item.title && sameTime) {
      return task;
    }
    changed++;
    return { ...task, title: item.title, date: item.date, time: item.time, dueAt: item.dueAt, updatedAt: now };
  });
  const added = [...incoming.values()]
    .filter((d) => past || d.date >= today)
    .map(
      (d): WorkspaceItem => ({
        id: d.id,
        collection: "planner",
        title: d.title,
        date: d.date,
        ...(d.time && { time: d.time }),
        ...(d.dueAt !== undefined && { dueAt: d.dueAt }),
        status: "To Do",
        tag,
        metric: d.course ?? "",
        excerpt: d.details.slice(0, 140),
        pageId: d.id,
        updatedAt: now,
      }),
    );
  return { tasks: [...added, ...kept], added: added.length, changed };
}
