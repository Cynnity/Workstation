import { idFor, TRIP_PREFIX } from "@/lib/canvasImport";
import { fileField, fileText } from "@/lib/fileText";
import type { TripState } from "@/types/trip";

/** A planner to-do with the text of its note */
export interface TripFileTask {
  id: string;
  title: string;
  date: string;
  time?: string;
  tag: string;
  note: string;
}

type Field = string | number | undefined;

/** Joins the fields of a line, without the empty ones at the end. */
function row(...fields: Field[]): string {
  const cells = fields.map((f) => fileField(String(f ?? "")));
  while (cells[cells.length - 1] === "") cells.pop();
  return cells.join(" | ");
}

/** Line breaks are written as "\n", which the importer turns back. */
const long = (text: string | undefined) => text?.trim().replace(/\s*\n\s*/g, "\\n");

/** The importer only takes a position with decimals for one. */
const degrees = (value: number) => {
  const text = String(+value.toFixed(6));
  return text.includes(".") ? text : `${text}.0`;
};

/** Notes are headings with "- " lines below them; anything else can't be imported. */
function noteLines(notes: string): { lines: string[]; rest: string[] } {
  const lines: string[] = [];
  const rest: string[] = [];
  let heading = "";
  let used = true;
  for (const line of notes.split("\n").map((l) => l.trim())) {
    if (line.startsWith("- ")) {
      const text = line.slice(2);
      if (heading && heading === fileField(heading) && text === fileText(text)) {
        lines.push(`NOTE | ${heading} | ${text}`);
        used = true;
      } else rest.push(line);
    } else if (line) {
      if (!used) rest.push(heading);
      heading = line;
      used = false;
    }
  }
  if (!used) rest.push(heading);
  return { lines, rest };
}

/**
 * The trip in the format `parseTripTxt` reads, to edit as text and import again.
 * Importing it without edits changes nothing.
 */
export function buildTripFile(trip: TripState, tasks: TripFileTask[], taskPrefix = TRIP_PREFIX): string {
  const sections: string[][] = [
    [
      "# Exported from Workstation. Edit it, then import it with Replace.",
      "# Days and stops become what this file says. Bookings, expenses, to-dos, packing",
      "# and notes are added or updated; to remove one, delete it in the app.",
      "# Lines that start with # are not imported.",
    ],
    [
      `TRIP: ${fileText(trip.tripName)}`,
      ...(trip.totalBudgetUsd > 0 ? [`BUDGET_USD: ${trip.totalBudgetUsd}`] : []),
    ],
    Object.entries(trip.categoryBudgets ?? {})
      .filter(([, usd]) => usd !== undefined)
      .map(([group, usd]) => row("BUDGET", group, usd)),
  ];

  trip.days.forEach((day, i) => {
    sections.push([
      `DAY ${i + 1} | ${day.date} | ${fileText(day.city)}`,
      ...day.stops.map((s) =>
        row(s.time || "--:--", s.title, s.category, s.costJpy, `${degrees(s.lat)},${degrees(s.lng)}`, long(s.notes), s.nameJa, long(s.addressJa)),
      ),
      ...(day.lastTrain ? [row("LAST_TRAIN", day.lastTrain.time, day.lastTrain.from, day.lastTrain.notes)] : []),
    ]);
  });

  sections.push(
    (trip.bookings ?? []).map((b) =>
      row("BOOKING", b.type, b.title, b.confirmation, b.date, b.time, b.endDate, long(b.notes), b.nameJa, long(b.addressJa), b.seat, b.pending ? "not booked" : ""),
    ),
  );

  const expense = (e: TripState["expenses"][number]) =>
    row("EXPENSE", e.date, e.title, e.category, e.amountUsd === undefined ? e.amountJpy : `$${e.amountUsd}`);
  const paid = trip.expenses.filter((e) => (e.amountUsd ?? e.amountJpy) > 0);
  const byHand = paid.filter((e) => !e.id.startsWith("jpx-file-"));
  sections.push(paid.filter((e) => e.id.startsWith("jpx-file-")).map(expense));
  if (byHand.length > 0) {
    sections.push(["# Logged in the app. Change these there; the app keeps its own amounts.", ...byHand.map(expense)]);
  }

  // A to-do is recognised by its title, so one that was added or renamed by hand would be doubled
  const ours = (t: TripFileTask) => t.id === idFor(fileField(t.title), taskPrefix);
  const taskLine = (t: TripFileTask) => row("TASK", t.date, t.time, t.title, t.note);
  sections.push(tasks.filter(ours).map(taskLine));
  const own = tasks.filter((t) => t.tag === "Travel" && !ours(t));
  if (own.length > 0) sections.push(["# Added in the Planner. Change these there.", ...own.map((t) => `# ${taskLine(t)}`)]);

  sections.push((trip.packing ?? []).map((p) => `PACK | ${fileField(p.group)} | ${fileText(p.text)}`));

  const notes = noteLines(trip.notes ?? "");
  sections.push(notes.lines);
  if (notes.rest.length > 0) {
    sections.push(["# Trip notes without a heading or without lines below it. Change these in the app.", ...notes.rest.map((l) => `# Note: ${l}`)]);
  }

  return `${sections.filter((s) => s.length > 0).map((s) => s.join("\n")).join("\n\n")}\n`;
}
