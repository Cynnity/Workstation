import { useTripPlace } from "./tripPlaceContext";
import { useState } from "react";
import {
  BedDouble,
  Check,
  ChevronLeft,
  ChevronRight,
  Languages,
  Navigation,
  RotateCcw,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { getTodayDateKey } from "@/config/widgets";
import { useNow } from "@/hooks/useNow";
import type { useTrip } from "@/hooks/useTrip";
import { lookupJapanesePlace } from "@/lib/liveApis";
import { getCurrentTripStatus } from "@/lib/today";
import { expenseYen } from "@/lib/tripExpenses";
import {
  bookingsOn,
  dailyYen,
  directionsUrl,
  hotelFor,
  nextStop,
  TAXI_PHRASE,
  tonightsLastTrain,
} from "@/lib/travel";
import { ticketsOn } from "@/lib/tickets";
import { TicketButtons } from "./TripBookings";
import { formatClock, formatDay } from "@/lib/when";
import { ALL_EXPENSE_CATEGORIES, mapQuery, type TripExpenseCategory } from "@/types/trip";
import { FIELD } from "@/components/formStyles";
import { LastTrainBanner, LastTrainRow } from "./LastTrain";
import { TripNotes } from "./TripNotes";
import {
  JapaneseCard,
  PhraseCards,
  type JapaneseCardContent,
} from "./JapaneseCard";

const CARD = "rounded-2xl border border-line/[0.08] bg-card p-4 sm:p-5";
const ACTION =
  "inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-xl border border-line/[0.12] bg-line/[0.04] px-3 text-[13px] font-medium whitespace-nowrap text-ink hover:bg-line/[0.08]";
const pause = (ms: number) => new Promise((done) => setTimeout(done, ms));

interface TravelDayProps {
  trip: ReturnType<typeof useTrip>;
  onShowTicket: (bookingId: string) => void;
}

/** One day of the trip at a time, for use while walking around. */
export function TravelDay({ trip, onShowTicket }: TravelDayProps) {
  const { state, stats } = trip;
  const { place: where, rate, symbol, word, cents, money: text, round, inUsd } = useTripPlace();
  const now = useNow(30_000);
  const todayKey = getTodayDateKey(new Date(now));
  const status = getCurrentTripStatus(state.days, now);
  const travelling = status?.phase === "during";

  const [pickedId, setPickedId] = useState<string | null>(null);
  const [openStopId, setOpenStopId] = useState<string | null>(null);
  const [card, setCard] = useState<JapaneseCardContent | null>(null);
  const [preparing, setPreparing] = useState<string | null>(null);
  const [amount, setAmount] = useState("");
  const [what, setWhat] = useState("");
  const [category, setCategory] = useState<TripExpenseCategory>("Food");

  const day =
    state.days.find((d) => d.id === pickedId) ??
    (status && "day" in status ? status.day : state.days[0]);
  if (!day) {
    return (
      <section
        className={`${CARD} py-14 text-center text-[13px] text-ink-soft`}
      >
        Add a day to your itinerary and it shows up here.
      </section>
    );
  }

  const index = state.days.indexOf(day);
  const next = nextStop(day);
  const tonight = tonightsLastTrain(state.days, now, where.timeZone);
  const visited = day.stops.filter((s) => s.visited).length;
  const bookings = state.bookings ?? [];
  const hotel = hotelFor(bookings, day.date);
  const others = bookingsOn(bookings, day.date).filter((b) => b !== hotel);
  const typed = Number(amount.replace(/,/g, ""));
  const typedUsd = inUsd(typed);
  const logDate = travelling || !day.date ? todayKey : day.date;
  const money = dailyYen(
    stats.totalBudgetJpy,
    state.expenses.map((e) => ({ date: e.date, amountJpy: expenseYen(e, rate) })),
    state.days,
    logDate,
  );
  const missing = state.days.flatMap((d) =>
    d.stops
      .filter((s) => !s.nameJa && s.category !== "Transit")
      .map((stop) => ({ day: d, stop })),
  );
  const hotelsMissing = bookings.filter((b) => b.type === "Hotel" && !b.nameJa);
  const toPrepare = missing.length + hotelsMissing.length;

  function showPlace(place: {
    title: string;
    nameJa?: string;
    addressJa?: string;
  }) {
    setCard({
      english: `Please take me here: ${place.title}`,
      japanese: `${place.nameJa || place.title}`,
      detail: `${place.addressJa ? `${place.addressJa}\n\n` : ""}${TAXI_PHRASE}`,
    });
  }

  /** OpenStreetMap's search allows one request per second. */
  async function handlePrepare() {
    let found = 0;
    let done = 0;
    const jobs = [
      ...hotelsMissing.map((b) => ({
        query: b.title,
        city: "",
        save: (ja: { nameJa: string; addressJa: string }) =>
          trip.saveBooking({ ...b, ...ja }),
      })),
      ...missing.map(({ day: d, stop }) => ({
        query: stop.title,
        city: d.city,
        save: (ja: { nameJa: string; addressJa: string }) =>
          trip.updateStop(d.id, stop.id, ja),
      })),
    ];
    for (const job of jobs) {
      done += 1;
      setPreparing(`Looking up ${done} of ${jobs.length}…`);
      try {
        const place = await lookupJapanesePlace(job.query, job.city);
        if (place) {
          job.save({ nameJa: place.name, addressJa: place.address });
          found += 1;
        }
      } catch {
        setPreparing(`Stopped: no connection. ${found} found so far.`);
        return;
      }
      if (done < jobs.length) await pause(1_100);
    }
    setPreparing(
      found === jobs.length
        ? "Every place now has its Japanese name."
        : `Found ${found} of ${jobs.length}. Add the rest by editing the stop or booking.`,
    );
  }

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      {tonight?.day.lastTrain && (
        <LastTrainBanner
          dayId={tonight.day.id}
          lastTrain={tonight.day.lastTrain}
          minutes={tonight.minutes}
        />
      )}

      <div className="flex items-center gap-2">
        <button
          type="button"
          aria-label="Previous day"
          disabled={index === 0}
          onClick={() => setPickedId(state.days[index - 1].id)}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-ink-soft hover:bg-line/[0.06] disabled:opacity-25"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>
        <div className="min-w-0 flex-1 text-center">
          <h2 className="truncate text-[17px] font-semibold tracking-tight text-ink">
            Day {day.dayNumber} · {day.city}
          </h2>
          <p className="text-[12px] text-ink-soft">
            {day.date ? formatDay(day.date, todayKey) : "No date yet"} ·{" "}
            {visited} of {day.stops.length} visited
            {status?.phase === "before" &&
              ` · starts in ${status.daysLeft} ${status.daysLeft === 1 ? "day" : "days"}`}
          </p>
        </div>
        <button
          type="button"
          aria-label="Next day"
          disabled={index === state.days.length - 1}
          onClick={() => setPickedId(state.days[index + 1].id)}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-ink-soft hover:bg-line/[0.06] disabled:opacity-25"
        >
          <ChevronRight className="h-5 w-5" />
        </button>
      </div>

      <TicketButtons className="" bookings={ticketsOn(bookings, day.date)} onShow={onShowTicket} />

      <section className={CARD}>
        {next ? (
          <>
            <p className="text-[12px] font-medium text-[var(--ws-accent)]">
              Next stop{next.time && ` · ${formatClock(next.time)}`}
            </p>
            <h3 className="mt-0.5 text-2xl font-semibold tracking-tight text-ink">
              {next.title}
            </h3>
            {next.nameJa && (
              <p lang="ja" className="text-[14px] text-ink-soft">
                {next.nameJa}
              </p>
            )}
            {next.notes && (
              <p className="mt-2 text-[14px] leading-relaxed text-ink-soft">
                {next.notes}
              </p>
            )}
            {next.costJpy > 0 && (
              <p className="mt-2 text-[13px] text-ink-soft">
                About {text(next.costJpy)}
              </p>
            )}
            <div className="mt-4 flex flex-wrap gap-2">
              <a
                href={directionsUrl(mapQuery(next, day.city))}
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-[var(--ws-accent)] px-3 text-[13px] font-semibold text-on-accent hover:opacity-90"
              >
                <Navigation className="h-4 w-4" />
                Directions
              </a>
              {where.japan && (
                <button type="button" onClick={() => showPlace(next)} className={ACTION}>
                  <Languages className="h-4 w-4" />
                  Show in Japanese
                </button>
              )}
              <button
                type="button"
                onClick={() => trip.toggleStopVisited(day.id, next.id)}
                className={ACTION}
              >
                <Check className="h-4 w-4" />
                Been here
              </button>
            </div>
          </>
        ) : (
          <p className="py-4 text-center text-[14px] text-ink-soft">
            {day.stops.length === 0
              ? "Nothing planned for this day."
              : "That’s every stop for this day."}
          </p>
        )}

        {day.stops.length > 0 && (
          <ol className="mt-4 border-t border-line/[0.07] pt-2">
            {day.stops
              .filter((stop) => stop !== next)
              .map((stop) => (
                <li key={stop.id} className="flex min-h-11 flex-wrap items-center gap-x-3">
                  <button
                    type="button"
                    aria-expanded={openStopId === stop.id}
                    onClick={() => setOpenStopId(openStopId === stop.id ? null : stop.id)}
                    className="flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-lg text-left"
                  >
                    <span className="w-16 shrink-0 text-[12px] text-ink-muted tabular-nums">
                      {stop.time && formatClock(stop.time)}
                    </span>
                    <span
                      className={`min-w-0 flex-1 text-[14px] ${openStopId === stop.id ? "" : "truncate"} ${
                        stop.visited ? "text-ink-muted line-through" : "text-ink"
                      }`}
                    >
                      {stop.title}
                    </span>
                  </button>
                  {stop.visited ? (
                    <button
                      type="button"
                      aria-label={`Mark ${stop.title} as not visited`}
                      onClick={() => trip.toggleStopVisited(day.id, stop.id)}
                      className="flex h-10 w-10 items-center justify-center rounded-lg text-ink-muted hover:bg-line/[0.06]"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                    </button>
                  ) : where.japan && (
                    <button
                      type="button"
                      aria-label={`Show ${stop.title} in Japanese`}
                      onClick={() => showPlace(stop)}
                      className="flex h-10 w-10 items-center justify-center rounded-lg text-ink-soft hover:bg-line/[0.06]"
                    >
                      <Languages className="h-4 w-4" />
                    </button>
                  )}
                  {openStopId === stop.id && (
                    <div className="w-full pb-3 pl-19 text-[13px] leading-relaxed text-ink-soft">
                      {stop.notes && <p className="select-text">{stop.notes}</p>}
                      {stop.costJpy > 0 && <p>About {text(stop.costJpy)}</p>}
                      <a
                        href={directionsUrl(mapQuery(stop, day.city))}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-2 inline-flex h-10 items-center gap-2 rounded-lg border border-line/[0.12] bg-line/[0.04] px-3 font-medium text-ink hover:bg-line/[0.08]"
                      >
                        <Navigation className="h-3.5 w-3.5" />
                        Directions
                      </a>
                    </div>
                  )}
                </li>
              ))}
          </ol>
        )}
        <LastTrainRow
          key={day.id}
          day={day}
          onSave={(lastTrain) => trip.setLastTrain(day.id, lastTrain)}
        />
      </section>

      {(hotel || others.length > 0) && (
        <section className={CARD} aria-label="Bookings for this day">
          {hotel && (
            <div className="flex items-center gap-3">
              <BedDouble className="h-5 w-5 shrink-0 text-[var(--ws-accent)]" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[14px] font-medium text-ink">
                  {hotel.title}
                </p>
                <p className="truncate text-[12px] text-ink-soft select-text">
                  Tonight’s hotel
                  {hotel.confirmation && ` · ${hotel.confirmation}`}
                </p>
                {hotel.notes && (
                  <p className="mt-0.5 text-[12px] text-ink-soft select-text">{hotel.notes}</p>
                )}
              </div>
              {where.japan ? (
                <Button variant="outline" onClick={() => showPlace(hotel)} className="h-10">
                  Show address
                </Button>
              ) : (
                <a
                  href={directionsUrl(mapQuery(hotel, day.city))}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={`Directions to ${hotel.title}`}
                  className="inline-flex h-10 items-center gap-2 rounded-lg border border-line/[0.12] bg-line/[0.04] px-3 text-[13px] font-medium text-ink hover:bg-line/[0.08]"
                >
                  <Navigation className="h-3.5 w-3.5" />
                  Directions
                </a>
              )}
            </div>
          )}
          {others.map((b) => (
            <div
              key={b.id}
              className="mt-3 flex items-center justify-between gap-3 text-[13px] first:mt-0"
            >
              <span className="min-w-0 text-ink">
                {b.time && `${formatClock(b.time)} · `}
                {b.title}
                {(b.seat || b.pending) && (
                  <span className={`block text-[12px] ${b.pending ? "text-warn" : "text-ink-soft"}`}>
                    {b.pending ? "Not booked yet" : b.seat}
                  </span>
                )}
              </span>
              <span className="shrink-0 font-mono text-ink-soft select-text">
                {b.confirmation}
              </span>
            </div>
          ))}
        </section>
      )}

      <section className={CARD} aria-label="Log spending">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="text-[14px] font-semibold text-ink">Spending</h2>
          <p className="text-[13px] text-ink-soft">
            <span
              className={
                money.spent > money.allowance ? "text-danger" : "text-ink"
              }
            >
              {text(money.spent)}
            </span>{" "}
            of {text(money.allowance)} for the day
          </p>
        </div>
        <form
          className="mt-3 space-y-2.5"
          onSubmit={(e) => {
            e.preventDefault();
            const amountJpy = round(typed);
            if (!(amountJpy > 0)) return;
            trip.addExpense({
              title: what.trim() || category,
              amountJpy,
              category,
              date: logDate,
              dayId: day.id,
            });
            setAmount("");
            setWhat("");
          }}
        >
          <div className="grid grid-cols-[8.5rem_minmax(0,1fr)] gap-2">
            <input
              type="text"
              inputMode={cents ? "decimal" : "numeric"}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder={symbol}
              aria-label={`Amount in ${word}`}
              className={`${FIELD} h-11 text-lg! font-medium`}
            />
            <input
              type="text"
              value={what}
              onChange={(e) => setWhat(e.target.value)}
              placeholder="What for? (optional)"
              aria-label="What it was for"
              className={`${FIELD} h-11`}
            />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {ALL_EXPENSE_CATEGORIES.map((c) => (
              <button
                key={c}
                type="button"
                aria-pressed={category === c}
                onClick={() => setCategory(c)}
                className={`min-h-9 rounded-full border px-3 text-[12px] ${
                  category === c
                    ? "border-line/[0.3] bg-line/[0.1] font-medium text-ink"
                    : "border-line/[0.1] text-ink-soft hover:text-ink"
                }`}
              >
                {c}
              </button>
            ))}
          </div>
          <Button type="submit" variant="outline" className="h-11 w-full">
            {typed > 0 ? `Log ${text(typed)}${typedUsd ? ` (about ${typedUsd})` : ""}` : "Log expense"}
          </Button>
        </form>
      </section>

      {where.japan && <PhraseCards onShow={setCard} />}

      {state.notes && <TripNotes notes={state.notes} onSave={trip.setNotes} />}

      {where.japan && (toPrepare > 0 || preparing) && (
        <section className={CARD}>
          <h2 className="text-[14px] font-semibold text-ink">Before you go</h2>
          <p className="mt-0.5 text-[13px] text-ink-soft" role="status">
            {preparing ??
              `${toPrepare} ${toPrepare === 1 ? "place has" : "places have"} no Japanese name yet. Look them up while you’re online and the cards work offline.`}
          </p>
          {toPrepare > 0 && !preparing?.startsWith("Looking") && (
            <Button
              variant="outline"
              onClick={() => void handlePrepare()}
              className="mt-3 h-10"
            >
              Look up Japanese names
            </Button>
          )}
        </section>
      )}

      <JapaneseCard card={card} onClose={() => setCard(null)} />
    </div>
  );
}
