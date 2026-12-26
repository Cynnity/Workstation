import type { JapanTripState } from "@/types/trip";

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

function escapeIcs(text: string): string {
  return text
    .replace(/\\/g, "\\\\")
    .replace(/\n/g, "\\n")
    .replace(/,/g, "\\,")
    .replace(/;/g, "\\;");
}

/**
 * Generates an RFC-5545 .ics calendar file from the Japan Trip itinerary
 * so stops import straight into Apple Calendar or Google Calendar for offline alerts.
 */
export function buildTripIcs(trip: JapanTripState): string {
  const lines: string[] = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Workstation//Japan Trip//EN",
    "CALSCALE:GREGORIAN",
    `X-WR-CALNAME:${escapeIcs(trip.tripName)}`,
    "X-WR-TIMEZONE:Asia/Tokyo",
  ];

  const stamp = new Date().toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z";

  for (const day of trip.days) {
    const baseDate = day.date ? day.date.replace(/-/g, "") : "20270410";
    day.stops.forEach((stop, idx) => {
      const timeMatch = stop.time.match(/^(\d{1,2}):(\d{2})/);
      const startHour = timeMatch ? Number.parseInt(timeMatch[1], 10) : 9 + idx * 2;
      const startMin = timeMatch ? Number.parseInt(timeMatch[2], 10) : 0;
      const endHour = Math.min(23, startHour + 1);

      const dtStart = `${baseDate}T${pad(startHour)}${pad(startMin)}00`;
      const dtEnd = `${baseDate}T${pad(endHour)}${pad(startMin)}00`;
      const descParts = [
        `${stop.category}${stop.costJpy > 0 ? ` · ¥${stop.costJpy.toLocaleString()}` : ""}`,
        stop.notes ?? "",
        `https://www.google.com/maps/search/?api=1&query=${stop.lat},${stop.lng}`,
      ].filter(Boolean);

      lines.push(
        "BEGIN:VEVENT",
        `UID:${stop.id}@workstation.local`,
        `DTSTAMP:${stamp}`,
        `DTSTART:${dtStart}`,
        `DTEND:${dtEnd}`,
        `SUMMARY:${escapeIcs(stop.title)}`,
        `LOCATION:${escapeIcs(day.city)}`,
        `DESCRIPTION:${escapeIcs(descParts.join("\n"))}`,
        "END:VEVENT",
      );
    });
  }

  lines.push("END:VCALENDAR");
  return lines.join("\r\n");
}

export function downloadTripIcs(trip: JapanTripState): void {
  const ics = buildTripIcs(trip);
  const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "japan-trip-itinerary.ics";
  a.click();
  URL.revokeObjectURL(url);
}
