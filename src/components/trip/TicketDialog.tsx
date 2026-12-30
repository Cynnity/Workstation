import { useEffect, useState } from "react";
import { ExternalLink, X } from "lucide-react";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { onFileChange } from "@/lib/sync/fileEvents";
import { loadTickets, ticketLink, type TicketImage } from "@/lib/tickets";
import { formatClock } from "@/lib/when";
import type { TripBooking } from "@/types/trip";

/** The screen going dark in a queue is the last thing anyone needs. */
function useScreenOn() {
  useEffect(() => {
    let lock: WakeLockSentinel | null = null;
    let closed = false;
    const ask = async () => {
      if (document.visibilityState !== "visible") return;
      const next = await navigator.wakeLock?.request("screen").catch(() => null);
      if (closed) void next?.release();
      else lock = next ?? null;
    };
    void ask();
    // The phone drops it whenever the app goes to the background
    document.addEventListener("visibilitychange", ask);
    return () => {
      closed = true;
      document.removeEventListener("visibilitychange", ask);
      void lock?.release();
    };
  }, []);
}

/** A booking's screenshots on a full white screen, ready to be scanned. */
export function TicketDialog({ booking, onClose }: { booking: TripBooking; onClose: () => void }) {
  const [tickets, setTickets] = useState<TicketImage[] | null>(null);
  const [zoomed, setZoomed] = useState<string | null>(null);
  const ids = (booking.tickets ?? []).join(",");
  const link = ticketLink(booking.url);
  useScreenOn();

  useEffect(() => {
    let current = true;
    const load = () =>
      void loadTickets(ids ? ids.split(",") : []).then((found) => current && setTickets(found));
    load();
    const stop = onFileChange(({ path }) => path.startsWith("data/ticket-") && load());
    return () => {
      current = false;
      stop();
    };
  }, [ids]);

  const when = [
    booking.date &&
      new Date(`${booking.date}T00:00:00`).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" }),
    booking.time && formatClock(booking.time),
    booking.seat,
  ].filter(Boolean).join(" · ");

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        showCloseButton={false}
        className="top-0 left-0 flex h-dvh max-h-dvh w-screen max-w-none translate-x-0 translate-y-0 flex-col gap-0 overflow-hidden rounded-none border-0 bg-white p-0 text-black ring-0 sm:max-w-none"
      >
        <div className="shrink-0 px-5 pt-[calc(1rem+env(safe-area-inset-top))] pb-3">
          <DialogTitle className="text-[17px] leading-snug font-semibold break-words">{booking.title}</DialogTitle>
          <DialogDescription className="mt-1 text-[14px] text-neutral-700">{when || "No date yet"}</DialogDescription>
          {booking.confirmation && (
            <p className="mt-1 font-mono text-[15px] font-semibold break-all select-text">{booking.confirmation}</p>
          )}
        </div>
        <div className="min-h-0 flex-1 space-y-4 overflow-auto overscroll-contain px-3 pb-3">
          {tickets?.map(({ id, image }, i) => (
            <button
              key={id}
              type="button"
              onClick={() => setZoomed(zoomed === id ? null : id)}
              aria-label={zoomed === id ? "Show the whole ticket" : "Zoom in"}
              className={`mx-auto block ${zoomed === id ? "w-[220%] sm:w-full" : tickets.length === 1 ? "h-full max-w-full" : "max-w-full"}`}
            >
              <img
                src={image}
                alt={`Ticket ${i + 1} for ${booking.title}`}
                className={zoomed === id ? "w-full" : "mx-auto max-h-full max-w-full rounded-lg object-contain"}
              />
            </button>
          ))}
          {tickets && ids && tickets.length < ids.split(",").length && (
            <p className="px-2 py-6 text-center text-[14px] text-neutral-700">
              This screenshot isn’t on this device yet. It shows up after the next sync.
            </p>
          )}
        </div>
        <div className="flex shrink-0 items-center justify-center gap-4 px-5 pt-2 pb-[calc(1rem+env(safe-area-inset-bottom))]">
          {link && (
            <a
              href={link}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-12 items-center gap-2 rounded-full bg-neutral-900 px-5 text-[14px] font-medium text-white"
            >
              <ExternalLink className="h-4 w-4" />
              Open ticket page
            </a>
          )}
          <DialogClose
            aria-label="Close"
            className="flex h-12 w-12 items-center justify-center rounded-full bg-neutral-100 text-black hover:bg-neutral-200"
          >
            <X className="h-5 w-5" />
          </DialogClose>
        </div>
      </DialogContent>
    </Dialog>
  );
}
