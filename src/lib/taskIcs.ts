import { escapeIcs, foldLine, formatStamp } from "@/lib/tripIcs";
import { isInJapan, type TripDay } from "@/types/trip";
import type { WorkspaceItem } from "@/types/records";

/** For timed to-dos without a reminder of their own */
const REMIND_MINUTES = 15;

/** Open trip to-dos from today on, soonest first. */
export function upcomingTripTasks(items: WorkspaceItem[], today: string): WorkspaceItem[] {
  const key = (i: WorkspaceItem) => `${i.date} ${i.time ?? ""} ${i.title}`;
  return items
    .filter((i) => i.tag === "Travel" && i.status !== "Done" && i.date >= today)
    .sort((a, b) => key(a).localeCompare(key(b)));
}

/** First and last date that begin in Japan. */
export function japanDates(days: TripDay[]): [string, string] | null {
  const dates = days
    .filter((d) => d.date && d.stops.length > 0 && isInJapan(d.stops[0]))
    .map((d) => d.date)
    .sort();
  return dates.length > 0 ? [dates[0], dates[dates.length - 1]] : null;
}

/**
 * One event with an alert per to-do. A time is meant where you are that day, so
 * it's Japan time during the trip and the device's own before it.
 */
export function buildTasksIcs(
  tasks: WorkspaceItem[],
  notes: Record<string, string>,
  japan: [string, string] | null,
  now = Date.now(),
): string {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Workstation//To-dos//EN",
    "CALSCALE:GREGORIAN",
  ];
  for (const task of tasks) {
    const abroad = japan !== null && task.date >= japan[0] && task.date <= japan[1];
    const at = task.time
      ? Date.parse(`${task.date}T${task.time}:00${abroad ? "+09:00" : ""}`)
      : Date.parse(`${task.date}T00:00:00Z`);
    if (!Number.isFinite(at)) continue;
    const details = (notes[task.id] || task.excerpt).trim();
    lines.push(
      "BEGIN:VEVENT",
      `UID:${task.id}@workstation.local`,
      `DTSTAMP:${formatStamp(now)}Z`,
      ...(task.time
        ? [`DTSTART:${formatStamp(at)}Z`, `DTEND:${formatStamp(at + 30 * 60_000)}Z`]
        : [
            `DTSTART;VALUE=DATE:${formatStamp(at).slice(0, 8)}`,
            `DTEND;VALUE=DATE:${formatStamp(at + 86_400_000).slice(0, 8)}`,
          ]),
      `SUMMARY:${escapeIcs(task.title)}`,
      ...(details ? [`DESCRIPTION:${escapeIcs(details)}`] : []),
      // It shouldn't block the day for anyone looking for a free slot
      "TRANSP:TRANSPARENT",
      "BEGIN:VALARM",
      "ACTION:DISPLAY",
      `DESCRIPTION:${escapeIcs(task.title)}`,
      // Without a time, 9 AM that morning
      `TRIGGER:${task.time ? `-PT${task.remindBefore ?? REMIND_MINUTES}M` : "PT9H"}`,
      "END:VALARM",
      "END:VEVENT",
    );
  }
  lines.push("END:VCALENDAR");
  return `${lines.map(foldLine).join("\r\n")}\r\n`;
}
