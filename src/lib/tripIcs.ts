import { saveCalendarFile } from "@/lib/download";
import { hasPosition, isAtPlace, placeOf, tripMoney, zonedTime } from "@/lib/tripPlace";
import { mapQuery, type TripState, type TripDay } from "@/types/trip";

const DAY_MS = 86_400_000;
const STOP_DURATION_MIN = 60;

export function escapeIcs(text: string): string {
  return text
    .replace(/\\/g, "\\\\")
    .replace(/\r?\n/g, "\\n")
    .replace(/,/g, "\\,")
    .replace(/;/g, "\\;");
}

/** RFC 5545 caps lines at 75 bytes; longer ones continue after CRLF + space. */
export function foldLine(line: string): string {
  const encoder = new TextEncoder();
  const parts: string[] = [];
  let current = "";
  let bytes = 0;
  for (const char of line) {
    const size = encoder.encode(char).length;
    if (bytes + size > 74) {
      parts.push(current);
      current = "";
      bytes = 0;
    }
    current += char;
    bytes += size;
  }
  parts.push(current);
  return parts.join("\r\n ");
}

/** Formats a "wall clock" timestamp (held as UTC) as YYYYMMDDTHHMMSS. */
export function formatStamp(ms: number): string {
  return new Date(ms).toISOString().replace(/[-:]/g, "").slice(0, 15);
}

function parseDate(date: string): number | null {
  const ms = Date.parse(`${date}T00:00:00Z`);
  return date && Number.isFinite(ms) ? ms : null;
}

/** Undated days are placed relative to the nearest dated day in the trip. */
function resolveDayStart(days: TripDay[], index: number): number | null {
  for (let offset = 0; offset < days.length; offset++) {
    for (const i of [index - offset, index + offset]) {
      const start = days[i] ? parseDate(days[i].date) : null;
      if (start !== null) return start + (index - i) * DAY_MS;
    }
  }
  return null;
}

const TOKYO_ZONE = [
  "BEGIN:VTIMEZONE",
  "TZID:Asia/Tokyo",
  "BEGIN:STANDARD",
  "DTSTART:19700101T000000",
  "TZOFFSETFROM:+0900",
  "TZOFFSETTO:+0900",
  "TZNAME:JST",
  "END:STANDARD",
  "END:VTIMEZONE",
];

/** An .ics export needs at least one real date to anchor the itinerary. */
export function canExportTripIcs(trip: TripState): boolean {
  return (
    (trip.days.some((d) => parseDate(d.date) !== null) &&
      trip.days.some((d) => d.stops.length > 0)) ||
    (trip.bookings ?? []).some((b) => parseDate(b.date) !== null)
  );
}

/**
 * Generates an RFC-5545 .ics calendar file from the itinerary
 * so stops import straight into Apple Calendar or Google Calendar for offline alerts.
 * Times are pinned to the trip's own time zone, wherever the calendar is opened.
 */
export function buildTripIcs(trip: TripState): string {
  const place = placeOf(trip);
  const lines: string[] = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    `PRODID:-//Workstation//${place.japan ? "Japan Trip" : "Trip"}//EN`,
    "CALSCALE:GREGORIAN",
    `X-WR-CALNAME:${escapeIcs(trip.tripName)}`,
    `X-WR-TIMEZONE:${place.timeZone}`,
    ...(place.japan ? TOKYO_ZONE : []),
  ];

  const stamp = `${formatStamp(Date.now())}Z`;
  // Japan has no summer time, so its zone fits in the file. Elsewhere the exact moment is simpler.
  const span = (wall: number) => {
    if (place.japan) return [`DTSTART;TZID=Asia/Tokyo:${formatStamp(wall)}`, `DTEND;TZID=Asia/Tokyo:${formatStamp(wall + STOP_DURATION_MIN * 60_000)}`];
    const text = new Date(wall).toISOString();
    const at = zonedTime(text.slice(0, 10), text.slice(11, 16), place.timeZone);
    return [`DTSTART:${formatStamp(at)}Z`, `DTEND:${formatStamp(at + STOP_DURATION_MIN * 60_000)}Z`];
  };

  trip.days.forEach((day, dayIndex) => {
    const dayStart = resolveDayStart(trip.days, dayIndex);
    if (dayStart === null) return;

    day.stops.forEach((stop) => {
      const time = stop.time.match(/^(\d{1,2}):(\d{2})/);
      // All-day when there is no time, or a stop of the Japan trip isn't in its time zone
      const timed = time !== null && (!place.japan || isAtPlace(place, stop));
      const start = dayStart + (time ? Number(time[1]) * 60 + Number(time[2]) : 0) * 60_000;
      const description = [
        `${stop.category}${stop.costJpy > 0 ? ` · ${tripMoney(stop.costJpy, place.currency)}` : ""}`,
        stop.notes ?? "",
        `https://www.google.com/maps/search/?api=1&query=${hasPosition(stop) ? `${stop.lat},${stop.lng}` : encodeURIComponent(mapQuery(stop, day.city))}`,
      ]
        .filter(Boolean)
        .join("\n");

      lines.push(
        "BEGIN:VEVENT",
        `UID:${stop.id}@workstation.local`,
        `DTSTAMP:${stamp}`,
        ...(timed
          ? [
              ...span(start),
              `SUMMARY:${escapeIcs(stop.title)}`,
            ]
          : [
              `DTSTART;VALUE=DATE:${formatStamp(dayStart).slice(0, 8)}`,
              `DTEND;VALUE=DATE:${formatStamp(dayStart + DAY_MS).slice(0, 8)}`,
              `SUMMARY:${escapeIcs([stop.time, stop.title].filter(Boolean).join(" "))}`,
            ]),
        `LOCATION:${escapeIcs(day.city)}`,
        `DESCRIPTION:${escapeIcs(description)}`,
        "END:VEVENT",
      );
    });
  });

  // All-day, with the printed time in the title: a departure from home
  // isn't in the trip's time zone, and the booking doesn't say which zone it uses
  for (const booking of trip.bookings ?? []) {
    const start = parseDate(booking.date);
    if (start === null) continue;
    const end = Math.max(start, parseDate(booking.endDate ?? "") ?? start);
    const description = [
      booking.pending && "Not booked yet",
      booking.confirmation && `Confirmation: ${booking.confirmation}`,
      booking.seat && `Seat: ${booking.seat}`,
      booking.notes,
    ]
      .filter(Boolean)
      .join("\n");
    lines.push(
      "BEGIN:VEVENT",
      `UID:${booking.id}@workstation.local`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${formatStamp(start).slice(0, 8)}`,
      `DTEND;VALUE=DATE:${formatStamp(end + DAY_MS).slice(0, 8)}`,
      `SUMMARY:${escapeIcs([booking.time, booking.title].filter(Boolean).join(" "))}`,
      `DESCRIPTION:${escapeIcs(description)}`,
      "END:VEVENT",
    );
  }

  lines.push("END:VCALENDAR");
  return `${lines.map(foldLine).join("\r\n")}\r\n`;
}

/** "japan-trip", or the trip's own name as part of a file name */
export const fileStem = (trip: TripState) =>
  placeOf(trip).japan ? "japan-trip" : trip.tripName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "trip";

export function downloadTripIcs(trip: TripState): Promise<boolean> {
  return saveCalendarFile(`${fileStem(trip)}-itinerary.ics`, buildTripIcs(trip));
}
