import { downloadTextFile } from "@/lib/download";
import { isInJapan, type JapanTripState, type TripDay } from "@/types/trip";

const DAY_MS = 86_400_000;
const STOP_DURATION_MIN = 60;

function escapeIcs(text: string): string {
  return text
    .replace(/\\/g, "\\\\")
    .replace(/\r?\n/g, "\\n")
    .replace(/,/g, "\\,")
    .replace(/;/g, "\\;");
}

/** RFC 5545 caps lines at 75 bytes; longer ones continue after CRLF + space. */
function foldLine(line: string): string {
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
function formatStamp(ms: number): string {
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

/** An .ics export needs at least one real date to anchor the itinerary. */
export function canExportTripIcs(trip: JapanTripState): boolean {
  return (
    (trip.days.some((d) => parseDate(d.date) !== null) &&
      trip.days.some((d) => d.stops.length > 0)) ||
    (trip.bookings ?? []).some((b) => parseDate(b.date) !== null)
  );
}

/**
 * Generates an RFC-5545 .ics calendar file from the Japan Trip itinerary
 * so stops import straight into Apple Calendar or Google Calendar for offline alerts.
 * Times are pinned to Japan time, wherever the calendar is opened.
 */
export function buildTripIcs(trip: JapanTripState): string {
  const lines: string[] = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Workstation//Japan Trip//EN",
    "CALSCALE:GREGORIAN",
    `X-WR-CALNAME:${escapeIcs(trip.tripName)}`,
    "X-WR-TIMEZONE:Asia/Tokyo",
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

  const stamp = `${formatStamp(Date.now())}Z`;

  trip.days.forEach((day, dayIndex) => {
    const dayStart = resolveDayStart(trip.days, dayIndex);
    if (dayStart === null) return;

    day.stops.forEach((stop) => {
      const time = stop.time.match(/^(\d{1,2}):(\d{2})/);
      // All-day when there is no time, or it isn't in Japan's time zone
      const timed = time !== null && isInJapan(stop);
      const start = dayStart + (time ? Number(time[1]) * 60 + Number(time[2]) : 0) * 60_000;
      const description = [
        `${stop.category}${stop.costJpy > 0 ? ` · ¥${stop.costJpy.toLocaleString()}` : ""}`,
        stop.notes ?? "",
        `https://www.google.com/maps/search/?api=1&query=${stop.lat},${stop.lng}`,
      ]
        .filter(Boolean)
        .join("\n");

      lines.push(
        "BEGIN:VEVENT",
        `UID:${stop.id}@workstation.local`,
        `DTSTAMP:${stamp}`,
        ...(timed
          ? [
              `DTSTART;TZID=Asia/Tokyo:${formatStamp(start)}`,
              `DTEND;TZID=Asia/Tokyo:${formatStamp(start + STOP_DURATION_MIN * 60_000)}`,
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

  // All-day, with the printed time in the title: a departure outside Japan
  // isn't in Tokyo time, and the booking doesn't say which zone it uses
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

export function downloadTripIcs(trip: JapanTripState): void {
  downloadTextFile(
    "japan-trip-itinerary.ics",
    buildTripIcs(trip),
    "text/calendar;charset=utf-8",
  );
}
