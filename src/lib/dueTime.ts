import { useEffect, useState } from "react";
import { getTodayDateKey } from "@/config/widgets";
import type { WorkspaceItem } from "@/types/records";

/** Where the school is, so its deadlines read right from anywhere. */
export const SCHOOL_ZONE = "America/New_York";
const SCHOOL_ZONE_LABEL = "ET";

const pad = (n: number) => String(n).padStart(2, "0");

/** A moment as the date and time on this device's clock. */
export function localWhen(at: number): { date: string; time: string } {
  const d = new Date(at);
  return { date: getTodayDateKey(d), time: `${pad(d.getHours())}:${pad(d.getMinutes())}` };
}

function clockIn(zone: string, at: number): number {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone: zone,
      hourCycle: "h23",
      year: "numeric",
      month: "numeric",
      day: "numeric",
      hour: "numeric",
      minute: "numeric",
    })
      .formatToParts(at)
      .map((p) => [p.type, Number(p.value)]),
  );
  return Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute);
}

/** The moment a clock in `zone` shows this date and time. */
export function momentIn(zone: string, date: string, time: string): number {
  const wall = Date.parse(`${date}T${time}:00Z`);
  const guess = wall - (clockIn(zone, wall) - wall);
  // The clocks may have changed between the two
  return guess + (wall - clockIn(zone, guess));
}

/** Tasks due at a fixed moment show the date and time of wherever you are. */
export function withLocalWhen(item: WorkspaceItem): WorkspaceItem {
  if (item.dueAt === undefined) return item;
  const when = localWhen(item.dueAt);
  return item.date === when.date && item.time === when.time ? item : { ...item, ...when };
}

/** A new date or time is meant where you are. Without a time there's no moment to keep. */
export function withMovedDue(item: WorkspaceItem, before: WorkspaceItem): WorkspaceItem {
  if (item.dueAt === undefined || (item.date === before.date && item.time === before.time)) return item;
  const at = item.time ? new Date(`${item.date}T${item.time}:00`).getTime() : Number.NaN;
  return { ...item, dueAt: Number.isNaN(at) ? undefined : at };
}

/** "Fri 11:59 PM ET" while the clock here says something else. */
export function schoolClock(item: WorkspaceItem): string | null {
  if (item.dueAt === undefined || !item.time) return null;
  const here = Date.parse(`${item.date}T${item.time}:00Z`);
  if (clockIn(SCHOOL_ZONE, item.dueAt) === here) return null;
  const text = new Date(item.dueAt).toLocaleString(undefined, {
    timeZone: SCHOOL_ZONE,
    weekday: "short",
    hour: "numeric",
    minute: "2-digit",
  });
  return `${text} ${SCHOOL_ZONE_LABEL}`;
}

/** Changes when the device moves to another time zone. */
export function useTimeZone(): string {
  const read = () => `${Intl.DateTimeFormat().resolvedOptions().timeZone} ${new Date().getTimezoneOffset()}`;
  const [zone, setZone] = useState(read);
  useEffect(() => {
    const check = () => setZone(read());
    const id = window.setInterval(check, 60_000);
    document.addEventListener("visibilitychange", check);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", check);
    };
  }, []);
  return zone;
}
