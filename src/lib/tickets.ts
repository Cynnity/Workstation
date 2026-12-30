import { makeId } from "@/lib/id";
import { storage } from "@/lib/storage";
import { bookingsOn } from "@/lib/travel";
import type { TripBooking } from "@/types/trip";

/** Sharp enough to scan, small enough to sync */
const MAX_SIDE = 1600;
export const MAX_TICKETS = 6;

interface TicketFile {
  version: 1;
  /** A data URL, or null once deleted, because a sync never removes data files */
  image: string | null;
  updatedAt: number;
}

export interface TicketImage {
  id: string;
  image: string;
}

const fileName = (id: string) => `ticket-${id}.json`;

export function fitWithin(width: number, height: number, max = MAX_SIDE) {
  const scale = Math.min(1, max / Math.max(width, height));
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

/** Turns a picked screenshot into a smaller picture that can be saved. */
export async function readTicketImage(file: Blob): Promise<TicketImage> {
  const url = URL.createObjectURL(file);
  try {
    const picture = new Image();
    picture.src = url;
    await picture.decode();
    const { width, height } = fitWithin(picture.naturalWidth, picture.naturalHeight);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d")!;
    // See-through parts would turn black, which scanners can't read
    context.fillStyle = "#fff";
    context.fillRect(0, 0, width, height);
    context.drawImage(picture, 0, 0, width, height);
    return { id: makeId("tkt"), image: canvas.toDataURL("image/jpeg", 0.88) };
  } catch {
    throw new Error("That picture can't be opened. Take a screenshot of the ticket and pick that.");
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function loadTickets(ids: string[]): Promise<TicketImage[]> {
  const files = await Promise.all(ids.map((id) => storage.readJson<TicketFile>(fileName(id))));
  return files.flatMap((file, i) => (file?.image ? [{ id: ids[i], image: file.image }] : []));
}

const write = (id: string, image: string | null) =>
  storage.writeJson(fileName(id), { version: 1, image, updatedAt: Date.now() } satisfies TicketFile);

export async function saveTickets(tickets: TicketImage[]): Promise<void> {
  for (const { id, image } of tickets) await write(id, image);
}

export async function deleteTickets(ids: string[]): Promise<void> {
  for (const id of ids) await write(id, null);
}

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
