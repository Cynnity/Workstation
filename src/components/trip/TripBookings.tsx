import { useEffect, useState } from "react";
import {
  BedDouble,
  Bus,
  Check,
  Copy,
  Pencil,
  Plane,
  Plus,
  PartyPopper,
  QrCode,
  Ticket,
  TrainFront,
  Trash2,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  TRIP_BOOKING_TYPES,
  type TripBooking,
  type TripBookingType,
} from "@/types/trip";
import { getTodayDateKey } from "@/config/widgets";
import {
  deleteTickets,
  hasTicket,
  loadTickets,
  MAX_TICKETS,
  saveTickets,
  ticketLink,
  type TicketImage,
} from "@/lib/tickets";
import { formatClock } from "@/lib/when";
import { FIELD, LABEL } from "./formStyles";
import { JapaneseFields } from "./JapaneseFields";
import { TicketPicker } from "./TicketPicker";

const ICONS: Record<
  TripBookingType,
  React.ComponentType<{ className?: string }>
> = {
  Flight: Plane,
  Hotel: BedDouble,
  Train: TrainFront,
  Bus,
  Event: PartyPopper,
  Other: Ticket,
};

/** A long list would push the days far down the page on a phone */
const SHORT_LIST = 5;

const EMPTY: Omit<TripBooking, "id"> = {
  type: "Flight",
  title: "",
  confirmation: "",
  date: "",
  time: "",
};

function formatDay(date: string): string {
  const parsed = new Date(`${date}T00:00:00`);
  return Number.isNaN(parsed.getTime())
    ? date
    : parsed.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

type Draft = Omit<TripBooking, "id"> & { id?: string };

interface TripBookingsProps {
  bookings: TripBooking[];
  onSave: (booking: Draft) => void;
  onDelete: (id: string) => void;
  onShowTicket: (id: string) => void;
}

const TICKET_BUTTON =
  "inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3 text-[12px] font-medium";

/** Today's or a day's tickets, one tap from the screen that gets scanned. */
export function TicketButtons({
  bookings,
  onShow,
  className = "px-4 pt-3",
}: {
  bookings: TripBooking[];
  onShow: (id: string) => void;
  className?: string;
}) {
  if (bookings.length === 0) return null;
  return (
    <div className={`flex flex-wrap gap-2 ${className}`}>
      {bookings.map((b) => (
        <button
          key={b.id}
          type="button"
          onClick={() => onShow(b.id)}
          className={`${TICKET_BUTTON} max-w-full bg-[var(--ws-accent-soft)] text-[var(--ws-accent)]`}
        >
          <QrCode className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">{b.title}</span>
        </button>
      ))}
    </div>
  );
}

/** Flights, hotels, trains and tickets, with codes ready to show at the desk. */
export function TripBookings({ bookings, onSave, onDelete, onShowTicket }: TripBookingsProps) {
  const [draft, setDraft] = useState<Draft | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);

  const today = getTodayDateKey();
  const upcoming = bookings.filter((b) => !b.date || (b.endDate || b.date) >= today);
  const unbooked = bookings.filter((b) => b.pending).length;
  // What still has to be bought is never hidden
  const nextUp = (upcoming.length > 0 ? upcoming : bookings)
    .filter((b) => !b.pending)
    .slice(0, Math.max(2, SHORT_LIST - unbooked));
  const short = bookings.filter((b) => b.pending || nextUp.includes(b));
  // One hidden row isn't worth a button
  const canShorten = bookings.length > short.length + 1;
  const shown = canShorten && !showAll ? short : bookings;

  async function handleCopy(booking: TripBooking) {
    try {
      await navigator.clipboard.writeText(booking.confirmation);
      setCopiedId(booking.id);
      window.setTimeout(() => setCopiedId(null), 1_500);
    } catch {
      // The code is on screen and selectable, so it can still be copied by hand
    }
  }

  const addButton = (
    <button
      type="button"
      onClick={() => setDraft(EMPTY)}
      className="inline-flex h-8 items-center gap-1 rounded-lg px-2 text-[11px] font-medium text-ink-soft hover:bg-line/[0.07] hover:text-ink"
    >
      <Plus className="h-3 w-3" />
      Add booking
    </button>
  );

  return (
    <section
      aria-label="Bookings"
      className="rounded-2xl border border-line/[0.08] px-3 py-2"
      style={{ backgroundColor: "var(--bg-card)" }}
    >
      <div className="flex items-center justify-between gap-2 pl-1">
        <h2 className="text-[13px] font-semibold text-ink">
          Bookings
          {unbooked > 0 && (
            <span className="ml-2 text-[11px] font-normal text-warn">{unbooked} still to book</span>
          )}
        </h2>
        {addButton}
      </div>

      {bookings.length === 0 ? (
        <p className="px-1 pb-1.5 text-[11px] text-ink-muted">
          Keep flights, hotels, trains and tickets here.
        </p>
      ) : (
        <ul className="divide-y divide-line/[0.06]">
          {shown.map((booking) => {
            const Icon = ICONS[booking.type] ?? Ticket;
            const when = [
              booking.date && formatDay(booking.date),
              booking.endDate && `– ${formatDay(booking.endDate)}`,
              booking.time && `· ${formatClock(booking.time)}`,
            ]
              .filter(Boolean)
              .join(" ");
            return (
              <li key={booking.id} className="flex items-center gap-2.5 px-1 py-2">
                <span style={{ color: "var(--ws-accent)" }}>
                  <Icon className="h-4 w-4 shrink-0" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[13px] font-medium text-ink">
                    {booking.title}
                  </div>
                  <div className="text-[11px] text-ink-muted">
                    {when || "No date yet"}
                    {booking.pending && <span className="text-warn"> · Not booked yet</span>}
                  </div>
                  {booking.seat && (
                    <div className="text-[12px] font-medium text-ink select-text">{booking.seat}</div>
                  )}
                  {booking.notes && (
                    <p className="mt-0.5 text-[11px] text-ink-soft select-text">{booking.notes}</p>
                  )}
                  {hasTicket(booking) ? (
                    <button
                      type="button"
                      onClick={() => onShowTicket(booking.id)}
                      aria-label={`Show ticket for ${booking.title}`}
                      className={`${TICKET_BUTTON} mt-1.5 bg-[var(--ws-accent-soft)] text-[var(--ws-accent)]`}
                    >
                      <QrCode className="h-3.5 w-3.5" />
                      Show ticket
                    </button>
                  ) : (
                    !booking.pending &&
                    booking.type !== "Hotel" && (
                      <TicketPicker
                        label="Add ticket"
                        name={`Add ticket screenshots for ${booking.title}`}
                        className={`${TICKET_BUTTON} -ml-3 text-ink-soft hover:text-ink`}
                        onPick={async (added) => {
                          await saveTickets(added);
                          onSave({ ...booking, tickets: added.map((t) => t.id) });
                        }}
                      />
                    )
                  )}
                </div>
                {booking.confirmation && (
                  <button
                    type="button"
                    onClick={() => void handleCopy(booking)}
                    aria-label={`Copy code ${booking.confirmation}`}
                    title="Copy code"
                    className="inline-flex h-8 max-w-[40%] shrink-0 items-center gap-1.5 rounded-lg border border-line/[0.1] bg-canvas px-2 font-mono text-[12px] text-ink select-text hover:border-line/[0.22]"
                  >
                    <span className="truncate">{booking.confirmation}</span>
                    {copiedId === booking.id ? (
                      <Check className="h-3 w-3 shrink-0 text-good" />
                    ) : (
                      <Copy className="h-3 w-3 shrink-0 text-ink-muted" />
                    )}
                  </button>
                )}
                <div className="flex shrink-0">
                  <button
                    type="button"
                    onClick={() => setDraft(booking)}
                    aria-label={`Edit ${booking.title}`}
                    className="rounded p-1.5 text-ink-soft hover:bg-line/[0.08]"
                  >
                    <Pencil className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDelete(booking.id)}
                    aria-label={`Delete ${booking.title}`}
                    className="rounded p-1.5 text-ink-muted hover:bg-red-500/15 hover:text-danger"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {canShorten && (
        <button
          type="button"
          aria-expanded={showAll}
          onClick={() => setShowAll(!showAll)}
          className="h-9 w-full rounded-lg text-[12px] font-medium text-ink-soft hover:bg-line/[0.05] hover:text-ink"
        >
          {showAll ? "Show fewer" : `Show all ${bookings.length} bookings`}
        </button>
      )}

      <Dialog open={draft !== null} onOpenChange={(o) => !o && setDraft(null)}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto border-line/[0.1] bg-sidebar text-ink sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{draft?.id ? "Edit booking" : "Add booking"}</DialogTitle>
            <DialogDescription className="text-ink-soft">
              Saved with your trip and included in the .ics export.
            </DialogDescription>
          </DialogHeader>
          {draft && (
            <BookingForm
              draft={draft}
              onChange={setDraft}
              onCancel={() => setDraft(null)}
              onSubmit={async (added) => {
                const before = bookings.find((b) => b.id === draft.id)?.tickets ?? [];
                const kept = draft.tickets ?? [];
                await saveTickets(added);
                void deleteTickets(before.filter((id) => !kept.includes(id)));
                const tickets = [...kept, ...added.map((t) => t.id)];
                onSave({
                  ...draft,
                  tickets: tickets.length > 0 ? tickets : undefined,
                  url: ticketLink(draft.url),
                  title: draft.title.trim(),
                  confirmation: draft.confirmation.trim(),
                  notes: draft.notes?.trim() || undefined,
                  endDate: draft.endDate || undefined,
                  seat: draft.seat?.trim() || undefined,
                  pending: draft.pending || undefined,
                  nameJa: draft.nameJa?.trim() || undefined,
                  addressJa: draft.addressJa?.trim() || undefined,
                });
                setDraft(null);
              }}
            />
          )}
        </DialogContent>
      </Dialog>
    </section>
  );
}

function BookingForm({
  draft,
  onChange,
  onCancel,
  onSubmit,
}: {
  draft: Draft;
  onChange: (draft: Draft) => void;
  onCancel: () => void;
  onSubmit: (added: TicketImage[]) => Promise<void>;
}) {
  const set = (patch: Partial<Draft>) => onChange({ ...draft, ...patch });
  const isHotel = draft.type === "Hotel";
  const [saved, setSaved] = useState<TicketImage[]>([]);
  const [added, setAdded] = useState<TicketImage[]>([]);
  const [problem, setProblem] = useState("");
  // The ones there when it opened; removing one only takes effect on Save
  const [ids] = useState(draft.tickets ?? []);
  useEffect(() => {
    let current = true;
    void loadTickets(ids).then((found) => current && setSaved(found));
    return () => {
      current = false;
    };
  }, [ids]);
  const kept = draft.tickets ?? [];
  const pictures = [...saved.filter((t) => kept.includes(t.id)), ...added];
  const room = MAX_TICKETS - kept.length - added.length;

  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (!draft.title.trim()) return;
        if (draft.url?.trim() && !ticketLink(draft.url)) {
          setProblem("That link doesn't look right. It should start with https://");
          return;
        }
        onSubmit(added).catch(() => setProblem("Couldn't save. This device may be out of space."));
      }}
    >
      <div className="grid grid-cols-[7rem_minmax(0,1fr)] gap-3">
        <label className="block">
          <span className={LABEL}>Type</span>
          <select
            value={draft.type}
            onChange={(e) => set({ type: e.target.value as TripBookingType })}
            className={FIELD}
          >
            {TRIP_BOOKING_TYPES.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className={LABEL}>Name</span>
          <input
            type="text"
            required
            value={draft.title}
            onChange={(e) => set({ title: e.target.value })}
            placeholder={isHotel ? "Hotel name" : "e.g. JL061 LAX → NRT"}
            className={FIELD}
          />
        </label>
      </div>
      <label className="block">
        <span className={LABEL}>Confirmation code</span>
        <input
          type="text"
          autoComplete="off"
          autoCapitalize="characters"
          value={draft.confirmation}
          onChange={(e) => set({ confirmation: e.target.value })}
          className={`${FIELD} font-mono`}
        />
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label className="block min-w-0">
          <span className={LABEL}>{isHotel ? "Check-in" : "Date"}</span>
          <input
            type="date"
            value={draft.date}
            onChange={(e) => set({ date: e.target.value })}
            className={FIELD}
          />
        </label>
        <label className="block min-w-0">
          <span className={LABEL}>
            {isHotel ? "Check-out" : "End date (optional)"}
          </span>
          <input
            type="date"
            min={draft.date || undefined}
            value={draft.endDate ?? ""}
            onChange={(e) => set({ endDate: e.target.value })}
            className={FIELD}
          />
        </label>
        <label className="block min-w-0">
          <span className={LABEL}>Local time</span>
          <input
            type="time"
            value={draft.time}
            onChange={(e) => set({ time: e.target.value })}
            className={FIELD}
          />
        </label>
        {!isHotel && (
          <label className="block min-w-0">
            <span className={LABEL}>Seat</span>
            <input
              type="text"
              autoComplete="off"
              value={draft.seat ?? ""}
              onChange={(e) => set({ seat: e.target.value })}
              placeholder="e.g. Car 5, seat 12E"
              className={FIELD}
            />
          </label>
        )}
      </div>
      <label className="flex min-h-10 items-center gap-2.5 text-[13px] text-ink">
        <input
          type="checkbox"
          checked={!draft.pending}
          onChange={(e) => set({ pending: !e.target.checked })}
          className="h-4 w-4 accent-[var(--ws-accent)]"
        />
        Booked
      </label>
      <fieldset className="rounded-xl border border-line/[0.09] p-3">
        <legend className="px-1 text-[11px] font-medium text-ink-soft">Ticket or QR code</legend>
        {pictures.length > 0 && (
          <ul className="mb-2 flex flex-wrap gap-3">
            {pictures.map(({ id, image }, i) => (
              <li key={id} className="relative">
                <img src={image} alt={`Ticket ${i + 1}`} className="h-24 w-16 rounded-lg bg-white object-cover" />
                <button
                  type="button"
                  onClick={() => {
                    setAdded(added.filter((t) => t.id !== id));
                    set({ tickets: kept.filter((k) => k !== id) });
                  }}
                  aria-label={`Remove ticket ${i + 1}`}
                  className="absolute -top-2 -right-2 flex h-8 w-8 items-center justify-center rounded-full border border-line/[0.16] bg-canvas text-ink"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </li>
            ))}
          </ul>
        )}
        {room > 0 && (
          <TicketPicker
            label={pictures.length > 0 ? "Add another" : "Add screenshots"}
            room={room}
            onPick={(next) => setAdded((prev) => [...prev, ...next])}
            className={`${TICKET_BUTTON} border border-line/[0.12] text-ink hover:bg-line/[0.05]`}
          />
        )}
        <label className="mt-3 block">
          <span className={LABEL}>Ticket page (optional)</span>
          <input
            type="text"
            inputMode="url"
            autoComplete="off"
            autoCapitalize="none"
            value={draft.url ?? ""}
            onChange={(e) => set({ url: e.target.value })}
            placeholder="https://"
            className={FIELD}
          />
        </label>
        <p className="mt-2 text-[11px] text-ink-muted">
          Private: saved on your devices and in your own Dropbox. Never on your public page.
        </p>
      </fieldset>
      <label className="block">
        <span className={LABEL}>Notes</span>
        <textarea
          rows={2}
          value={draft.notes ?? ""}
          onChange={(e) => set({ notes: e.target.value })}
          placeholder="Terminal, address, seat…"
          className={`${FIELD} resize-y`}
        />
      </label>
      {draft.type !== "Flight" && (
        <JapaneseFields
          query={draft.title}
          city=""
          value={draft}
          onChange={set}
        />
      )}
      {problem && <p role="alert" className="text-[12px] text-danger">{problem}</p>}
      <div className="flex justify-end gap-2 pt-1">
        <Button type="button" variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
        <Button
          type="submit"
          className="border-transparent text-on-accent"
          style={{ backgroundColor: "var(--ws-accent)" }}
        >
          Save booking
        </Button>
      </div>
    </form>
  );
}
