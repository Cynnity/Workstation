import { escapeIcs, foldLine, formatStamp } from "@/lib/tripIcs";
import { isFromCanvas } from "@/lib/canvasImport";
import { isAtPlace, zonedTime, type TripPlace } from "@/lib/tripPlace";
import type { TripDay } from "@/types/trip";
import type { WorkspaceItem } from "@/types/records";

/** For timed to-dos without a reminder of their own */
const REMIND_MINUTES = 15;

export const isSchoolwork = (item: WorkspaceItem) => item.tag === "School" || isFromCanvas(item);

/** When to alert, relative to the start. Schoolwork gets time to still do it. */
function triggers(task: WorkspaceItem): string[] {
  // Without a time the day starts at midnight, so this is 9 AM
  if (!task.time) return isSchoolwork(task) ? ["-PT15H", "PT9H"] : ["PT9H"];
  if (task.remindBefore !== undefined) return [`-PT${task.remindBefore}M`];
  if (!isSchoolwork(task)) return [`-PT${REMIND_MINUTES}M`];
  // For 11:59 PM that's around 6 PM and 7 PM, instead of midnight the night before
  if (task.time >= "20:00") return ["-PT30H", "-PT5H"];
  return ["-PT24H", task.time < "12:00" ? "-PT12H" : "-PT3H"];
}

/** Unfinished schoolwork from today on, soonest first. */
export function upcomingSchoolwork(items: WorkspaceItem[], today: string): WorkspaceItem[] {
  return soonestFirst(items.filter((i) => isSchoolwork(i) && i.status !== "Done" && i.date >= today));
}

function soonestFirst(items: WorkspaceItem[]): WorkspaceItem[] {
  const key = (i: WorkspaceItem) => `${i.date} ${i.time ?? ""} ${i.title}`;
  return [...items].sort((a, b) => key(a).localeCompare(key(b)));
}

/** Open trip to-dos from today on, soonest first. */
export function upcomingTripTasks(items: WorkspaceItem[], today: string): WorkspaceItem[] {
  return soonestFirst(items.filter((i) => i.tag === "Travel" && i.status !== "Done" && i.date >= today));
}

/** The dates of a trip, when typed times mean the time over there */
export interface TimeAway {
  from: string;
  to: string;
  timeZone: string;
}

/** First and last date that begin at the place itself. Outside Japan every day of the trip counts. */
export function tripDatesAt(days: TripDay[], place: TripPlace): TimeAway | null {
  const dates = days
    .filter((d) => d.date && (!place.japan || (d.stops.length > 0 && isAtPlace(place, d.stops[0]))))
    .map((d) => d.date)
    .sort();
  return dates.length > 0 ? { from: dates[0], to: dates[dates.length - 1], timeZone: place.timeZone } : null;
}

/**
 * One event with an alert per to-do. A time is meant where you are that day, so
 * it's the time over there during the trip and the device's own before it.
 */
export function buildTasksIcs(
  tasks: WorkspaceItem[],
  notes: Record<string, string>,
  away: TimeAway | null,
  now = Date.now(),
): string {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Workstation//To-dos//EN",
    "CALSCALE:GREGORIAN",
  ];
  for (const task of tasks) {
    const abroad = away !== null && task.date >= away.from && task.date <= away.to;
    const at = task.dueAt ?? (task.time
      ? abroad
        ? zonedTime(task.date, task.time, away.timeZone)
        : Date.parse(`${task.date}T${task.time}:00`)
      : Date.parse(`${task.date}T00:00:00Z`));
    if (!Number.isFinite(at)) continue;
    // Every class has a "Quiz 1"
    const title = isSchoolwork(task) && task.metric ? `${task.title} (${task.metric})` : task.title;
    const details = (notes[task.id] || task.excerpt).trim();
    lines.push(
      "BEGIN:VEVENT",
      `UID:${task.id}@workstation.local`,
      `DTSTAMP:${formatStamp(now)}Z`,
      ...(task.time
        ? [`DTSTART:${formatStamp(at)}Z`, `DTEND:${formatStamp(at + (isSchoolwork(task) ? 0 : 30 * 60_000))}Z`]
        : [
            `DTSTART;VALUE=DATE:${formatStamp(at).slice(0, 8)}`,
            `DTEND;VALUE=DATE:${formatStamp(at + 86_400_000).slice(0, 8)}`,
          ]),
      `SUMMARY:${escapeIcs(title)}`,
      ...(details ? [`DESCRIPTION:${escapeIcs(details)}`] : []),
      // It shouldn't block the day for anyone looking for a free slot
      "TRANSP:TRANSPARENT",
      ...triggers(task).flatMap((trigger) => [
        "BEGIN:VALARM",
        "ACTION:DISPLAY",
        `DESCRIPTION:${escapeIcs(title)}`,
        `TRIGGER:${trigger}`,
        "END:VALARM",
      ]),
      "END:VEVENT",
    );
  }
  lines.push("END:VCALENDAR");
  return `${lines.map(foldLine).join("\r\n")}\r\n`;
}
