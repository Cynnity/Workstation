import { pictureFiles, shrinkPicture, type Picture } from "@/lib/pictures";
import { bookingsOn } from "@/lib/travel";
import type { TripBooking } from "@/types/trip";

export const MAX_TICKETS = 6;

export type TicketImage = Picture;

export const {
  load: loadTickets,
  save: saveTickets,
  remove: deleteTickets,
} = pictureFiles("ticket");

export const readTicketImage = (file: Blob) =>
  shrinkPicture(file, {
    idPrefix: "tkt",
    // Sharp enough to scan, small enough to sync
    maxSide: 1600,
    quality: 0.88,
    problem: "That picture can't be opened. Take a screenshot of the ticket and pick that.",
  });

/** The ticket page as a link that is safe to open, or undefined. */
export function ticketLink(text: string | undefined): string | undefined {
  const trimmed = text?.trim();
  if (!trimmed) return undefined;
  try {
    const url = new URL(/^[a-z][a-z\d+.-]*:/i.test(trimmed) ? trimmed : `https://${trimmed}`);
    return /^https?:$/.test(url.protocol) && url.hostname.includes(".") ? url.href : undefined;
  } catch {
    return undefined;
  }
}

export const hasTicket = (booking: TripBooking) =>
  Boolean(booking.tickets?.length || ticketLink(booking.url));

export const ticketsOn = (bookings: TripBooking[] | undefined, date: string) =>
  bookingsOn(bookings ?? [], date).filter(hasTicket);
