import { isFromCanvas, isFromTrip } from "@/lib/canvasImport";
import { classesOn } from "@/lib/hub";
import { dayOf } from "@/lib/shifts";
import { shiftDateKey } from "@/lib/when";
import type { HubClass } from "@/types/hub";
import type { WorkspaceItem } from "@/types/records";
import type { ShiftsState } from "@/types/shifts";

/** All times of a day are minutes since midnight. */
export interface Span {
  start: number;
  end: number;
}
export interface Slot extends Span {
  date: string;
}

export const DAY = 24 * 60;
export const DEFAULT_MINUTES = 30;
/** Dragging stops at every quarter of an hour */
export const SNAP = 15;
const BREAK = 10;
const ROUND = 5;

export const toMinutes = (clock: string) => Number(clock.slice(0, 2)) * 60 + Number(clock.slice(3, 5));
export function toClock(minutes: number): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(Math.floor(minutes / 60) % 24)}:${pad(minutes % 60)}`;
}

export const LENGTHS = [15, 30, 45, 60, 90, 120, 180, 240];
export function formatLength(minutes: number): string {
  const [hours, rest] = [Math.floor(minutes / 60), minutes % 60];
  return [hours > 0 && `${hours} h`, rest > 0 && `${rest} min`].filter(Boolean).join(" ");
}

const isDone = (item: WorkspaceItem) => item.status === "Done";
export const lengthOf = (item: WorkspaceItem) => item.minutes ?? DEFAULT_MINUTES;

/** Its date and time say when it's due, not when you do it. */
export const isDeadline = (item: WorkspaceItem) => item.dueAt !== undefined || isFromCanvas(item);

/** "2030-01-09T16:00", or null for a task that has no time yet */
const startOf = (item: WorkspaceItem) =>
  item.plannedAt ?? (item.time && !isDeadline(item) ? `${item.date}T${item.time}` : null);

/** When you do a task: the time it's planned for, or its own. */
export function slotOf(item: WorkspaceItem): Slot | null {
  const at = startOf(item);
  if (!at) return null;
  const start = toMinutes(at.slice(11));
  return { date: at.slice(0, 10), start, end: Math.min(DAY, start + lengthOf(item)) };
}

export type PlanPatch = Partial<Pick<WorkspaceItem, "date" | "time" | "plannedAt">>;

/** Your own task with a time simply moves. Anything else keeps its date, and the plan is saved next to it. */
export function planPatch(item: WorkspaceItem, date: string, start: number): PlanPatch {
  const time = toClock(start);
  const movesItself = item.time && !item.repeat && !isDeadline(item) && !isFromTrip(item);
  return movesItself ? { date, time, plannedAt: undefined } : { plannedAt: `${date}T${time}` };
}

/** Takes a task off the timeline, or back to its usual time. Null when it's already there. */
export function unplanPatch(item: WorkspaceItem): PlanPatch | null {
  if (item.plannedAt) return { plannedAt: undefined };
  if (!slotOf(item) || item.repeat || isFromTrip(item)) return null;
  return { time: undefined };
}

/** Like `unplanPatch`, or null when the task's usual time is over too and it would only come back. */
export function waitPatch(item: WorkspaceItem, today: string): PlanPatch | null {
  const patch = unplanPatch(item);
  const after = patch && slotOf({ ...item, ...patch });
  return after && after.date < today ? null : patch;
}

/** Undoes a patch. The plan always goes along, or changing the time would drop it. */
export function changeBack(item: WorkspaceItem, patch: Partial<WorkspaceItem>): Partial<WorkspaceItem> {
  const keys = Object.keys(patch) as (keyof WorkspaceItem)[];
  return { ...Object.fromEntries(keys.map((key) => [key, item[key]])), plannedAt: item.plannedAt };
}

/** True when schoolwork is planned for a time it's already due. */
export const afterDue = (item: WorkspaceItem, date: string, start: number) =>
  isDeadline(item) && `${date}T${toClock(start)}` > `${item.date}T${item.time ?? "23:59"}`;

const byDate = (a: WorkspaceItem, b: WorkspaceItem) =>
  `${a.date} ${a.time ?? "99"} ${a.title}`.localeCompare(`${b.date} ${b.time ?? "99"} ${b.title}`);

/** Open tasks without a time, nearest due date first. Repeating ones wait for their day. */
export function waitingTasks(items: WorkspaceItem[], day: string): WorkspaceItem[] {
  return items.filter((i) => !isDone(i) && !startOf(i) && !(i.repeat && i.date > day)).sort(byDate);
}

/** Planned for an earlier day and not finished. */
export function leftovers(items: WorkspaceItem[], today: string): WorkspaceItem[] {
  return items
    .filter((i) => !isDone(i) && (startOf(i) ?? today) < today)
    .sort((a, b) => startOf(a)!.localeCompare(startOf(b)!));
}

/** What belongs to this day and isn't on its timeline. */
export function dueOn(items: WorkspaceItem[], day: string): WorkspaceItem[] {
  return items.filter((i) => !isDone(i) && i.date === day && slotOf(i)?.date !== day).sort(byDate);
}

export interface Block extends Span {
  /** Unique on its day */
  key: string;
  kind: "class" | "shift" | "task";
  title: string;
  place?: string;
  /** Only for tasks */
  item?: WorkspaceItem;
}

export interface DaySources {
  tasks: WorkspaceItem[];
  classes: HubClass[];
  shifts: ShiftsState;
}

/** Everything on one day, earliest first. Classes and shifts are read from their own files each time. */
export function blocksOn(date: string, { tasks, classes, shifts }: DaySources): Block[] {
  const blocks: Block[] = [];
  for (const c of classesOn(classes, new Date(`${date}T12:00:00`).getDay())) {
    const start = toMinutes(c.start);
    const end = toMinutes(c.end);
    blocks.push({
      key: c.id,
      kind: "class",
      title: c.name,
      ...(c.place && { place: c.place }),
      start,
      end: end > start ? end : Math.min(DAY, start + 60),
    });
  }
  const shift = (key: string, start: number, end: number) => {
    if (end > start) blocks.push({ key, kind: "shift", title: "Work", start, end });
  };
  for (const s of dayOf(shifts, shiftDateKey(date, -1)).shifts) {
    // The part of a night shift after midnight
    if (s.end <= s.start) shift(`${s.key}-night`, 0, toMinutes(s.end));
  }
  for (const s of dayOf(shifts, date).shifts) {
    shift(s.key, toMinutes(s.start), s.end <= s.start ? DAY : toMinutes(s.end));
  }
  for (const item of tasks) {
    const slot = slotOf(item);
    if (slot?.date === date) blocks.push({ key: item.id, kind: "task", title: item.title, item, start: slot.start, end: slot.end });
  }
  return blocks.sort((a, b) => a.start - b.start || b.end - a.end || a.title.localeCompare(b.title));
}

export type LaneBlock = Block & { lane: number; lanes: number };

/** Blocks at the same time share the width. Short ones count as long as they look. */
export function inLanes(blocks: Block[], shortest = 20): LaneBlock[] {
  const placed: LaneBlock[] = [];
  let group: LaneBlock[] = [];
  let groupEnd = 0;
  let ends: number[] = [];
  const close = () => {
    for (const b of group) b.lanes = ends.length;
    group = [];
    ends = [];
  };
  for (const block of blocks) {
    if (block.start >= groupEnd) close();
    const free = ends.findIndex((end) => end <= block.start);
    const lane = free === -1 ? ends.length : free;
    const end = Math.max(block.end, block.start + shortest);
    ends[lane] = end;
    groupEnd = group.length === 0 ? end : Math.max(groupEnd, end);
    const next = { ...block, lane, lanes: 1 };
    group.push(next);
    placed.push(next);
  }
  close();
  return placed;
}

/** The hours to draw: your day, and more when something is outside it. */
export function visibleHours(blocks: Span[], hours: Span): { from: number; to: number } {
  return {
    from: Math.floor(Math.min(hours.start, ...blocks.map((b) => b.start)) / 60) * 60,
    to: Math.ceil(Math.max(hours.end, ...blocks.map((b) => b.end)) / 60) * 60,
  };
}

const roundUp = (minutes: number) => Math.ceil(minutes / ROUND) * ROUND;

/** The first time with enough room, or null. `pause` is kept free on both sides. */
function firstRoom(from: number, length: number, busy: Span[], until: number, pause = 0): number | null {
  let start = roundUp(from);
  for (;;) {
    const inTheWay = busy.find((b) => start < b.end + pause && start + length + pause > b.start);
    if (!inTheWay) break;
    start = roundUp(inTheWay.end + pause);
  }
  return start + length <= until ? start : null;
}

export interface Placed {
  item: WorkspaceItem;
  start: number;
}

/** Finds a time for each task, nearest due date first. Nothing is saved yet. */
export function fillDay({
  tasks,
  day,
  today,
  now,
  busy,
  hours,
}: {
  tasks: WorkspaceItem[];
  day: string;
  today: string;
  now: number;
  /** What's on the day already */
  busy: Span[];
  hours: Span;
}): { placed: Placed[]; noRoom: WorkspaceItem[] } {
  const taken = [...busy];
  const placed: Placed[] = [];
  const noRoom: WorkspaceItem[] = [];
  const from = day === today ? Math.max(hours.start, now) : hours.start;
  for (const item of [...tasks].sort(byDate)) {
    // By then it would be too late
    if (item.date < day && item.date >= today) continue;
    const dueTime = item.date === day && item.time && isDeadline(item) ? toMinutes(item.time) : DAY;
    const until = dueTime > from ? Math.min(hours.end, dueTime) : hours.end;
    const length = lengthOf(item);
    const start = firstRoom(from, length, taken, until, BREAK);
    if (start === null) {
      noRoom.push(item);
      continue;
    }
    placed.push({ item, start });
    taken.push({ start, end: start + length });
  }
  return { placed: placed.sort((a, b) => a.start - b.start), noRoom };
}

/** What is due within a week of `day`, or everything when that is nothing. */
export function soonOnes(items: WorkspaceItem[], day: string): WorkspaceItem[] {
  const soon = items.filter((i) => i.date <= shiftDateKey(day, 7));
  return soon.length > 0 ? soon : items;
}

/** The first open gap for one task, or null when the day is full. */
export function findTime(item: WorkspaceItem, options: Omit<Parameters<typeof fillDay>[0], "tasks">): number | null {
  // Its date doesn't matter here, because you chose the day yourself
  return fillDay({ ...options, tasks: [{ ...item, date: options.day, time: undefined }] }).placed[0]?.start ?? null;
}

/** Moves the tasks that are still to come by some minutes, around what can't move. */
export function runLate({
  tasks,
  day,
  now,
  by,
  fixed,
}: {
  tasks: WorkspaceItem[];
  day: string;
  now: number;
  by: number;
  /** Classes and shifts */
  fixed: Span[];
}): { moved: Placed[]; stuck: WorkspaceItem[] } {
  const open = tasks.flatMap((item) => {
    const slot = slotOf(item);
    return slot?.date === day && !isDone(item) ? [{ item, ...slot }] : [];
  });
  // One that should have begun a moment ago probably hasn't
  const toMove = open.filter((t) => t.start > now - by).sort((a, b) => a.start - b.start);
  const busy: Span[] = [...fixed, ...open.filter((t) => !toMove.includes(t))];
  const moved: Placed[] = [];
  const stuck: WorkspaceItem[] = [];
  for (const { item, start, end } of toMove) {
    const next = firstRoom(start + by, lengthOf(item), busy, DAY - 1);
    if (next === null) {
      stuck.push(item);
      busy.push({ start, end });
    } else {
      moved.push({ item, start: next });
      busy.push({ start: next, end: next + lengthOf(item) });
    }
  }
  return { moved, stuck };
}

/** "BSC2010-0003" as bsc, 2010 and 0003 */
const wordsOf = (text: string) => new Set(text.toLowerCase().match(/\p{L}{3,}|\d{3,}/gu));

/** The class of a schoolwork task: the one you picked, or the only one whose name fits best. */
export function classFor(item: WorkspaceItem, classes: HubClass[]): HubClass | undefined {
  const picked = classes.find((c) => c.id === item.classId);
  if (picked) return picked;
  if (item.tag !== "School" && !isFromCanvas(item)) return undefined;
  const words = wordsOf(`${item.metric} ${item.title}`);
  const scores = classes.map((c) => [...wordsOf(c.name)].filter((w) => words.has(w)).length);
  const best = Math.max(0, ...scores);
  return best > 0 && scores.filter((s) => s === best).length === 1 ? classes[scores.indexOf(best)] : undefined;
}

export const isGym = ({ title }: WorkspaceItem) =>
  /\b(gym|work ?outs?|weights|lifting|(push|pull|leg|upper|lower)( body)? day)\b/i.test(title);
