import { inkOf } from "@/lib/utils";
import { useEffect, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowDown,
  ArrowUp,
  CalendarPlus,
  Check,
  ChevronDown,
  ChevronRight,
  Clock,
  ExternalLink,
  FileDown,
  FileUp,
  Luggage,
  Map as MapIcon,
  Moon,
  Navigation,
  Pencil,
  Plus,
  ShoppingBag,
  Trash2,
  Wallet,
} from "lucide-react";
import { useConfirm } from "@/components/ConfirmDialog";
import { useToast } from "@/components/ToastProvider";
import { getTodayDateKey } from "@/config/widgets";
import { shareOrDownload } from "@/lib/download";
import { storage } from "@/lib/storage";
import { buildTripFile } from "@/lib/tripExport";
import { SectionPage } from "@/components/SectionPage";
import { SectionTabs, type SectionTab } from "@/components/SectionTabs";
import { Button } from "@/components/ui/button";
import { useNow } from "@/hooks/useNow";
import type { DueItem } from "@/lib/canvasImport";
import { geocodePlace } from "@/lib/liveApis";
import { getCurrentTripStatus } from "@/lib/today";
import { formatClock } from "@/lib/when";
import { ticketsOn } from "@/lib/tickets";
import { directionsUrl } from "@/lib/travel";
import { canExportTripIcs, downloadTripIcs, fileStem } from "@/lib/tripIcs";
import type { useTrip } from "@/hooks/useTrip";
import type { Shelf } from "@/hooks/useShelf";
import type { Shopping } from "@/hooks/useShopping";
import {
  ALL_TRIP_CATEGORIES,
  TRIP_CATEGORY_COLORS,
  googleMapsUrl,
  mapQuery,
  type TripCategory,
  type TripDay,
  type TripStop,
} from "@/types/trip";
import type { WorkspaceItem } from "@/types/records";
import { TripMap } from "./TripMap";
import { OfflineMapButton } from "./OfflineMapButton";
import { StopEditorDialog } from "./StopEditorDialog";
import { PackingList } from "./PackingList";
import { ShoppingList } from "./ShoppingList";
import { TravelDay } from "./TravelDay";
import { TicketDialog } from "./TicketDialog";
import { TicketButtons, TripBookings } from "./TripBookings";
import { TripBudgetPanel } from "./TripBudgetPanel";
import { TripImportDialog } from "./TripImportDialog";
import { TripNotes } from "./TripNotes";
import { useTripPlace } from "./tripPlaceContext";
import { TripTodos } from "./TripTodos";

interface TripViewProps {
  /** Opens the list of all trips */
  switcher: ReactNode;
  tripId: string;
  /** What the ids of its imported to-dos start with */
  taskPrefix: string;
  trip: ReturnType<typeof useTrip>;
  shopping: Shopping;
  shelf: Shelf;
  tasks: WorkspaceItem[];
  /** Puts to-dos in the planner and returns how to undo that */
  onImportTasks: (tasks: DueItem[]) => () => void;
  /** Something to buy was picked in search */
  openShopping: boolean;
  onOpenHandled: () => void;
}

type TripTab = "travel" | "itinerary" | "shopping" | "packing" | "budget";

const TRIP_TABS: SectionTab<TripTab>[] = [
  { id: "travel", label: "Day", icon: Navigation },
  { id: "itinerary", label: "Plan", icon: MapIcon },
  { id: "shopping", label: "Shopping", icon: ShoppingBag },
  { id: "packing", label: "Packing", icon: Luggage },
  { id: "budget", label: "Budget", icon: Wallet },
];

export function TripView({
  switcher,
  tripId,
  taskPrefix,
  trip,
  shopping,
  shelf,
  tasks,
  onImportTasks,
  openShopping,
  onOpenHandled,
}: TripViewProps) {
  const { state, stats } = trip;
  const { place, symbol, word, cents, money, round, inUsd } = useTripPlace();
  const [subTab, setSubTab] = useState<TripTab>(() =>
    getCurrentTripStatus(state.days)?.phase === "during"
      ? "travel"
      : "itinerary",
  );
  useEffect(() => {
    if (!openShopping) return;
    setSubTab("shopping");
    onOpenHandled();
  }, [openShopping, onOpenHandled]);
  const [pickedDayId, setPickedDayId] = useState<string | null>(null);
  const [collapsedDays, setCollapsedDays] = useState<Record<string, boolean>>(
    {},
  );
  const [pickedStopId, setPickedStopId] = useState<string | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [ticketId, setTicketId] = useState<string | null>(null);
  const shownTicket = trip.state.bookings?.find((b) => b.id === ticketId);
  const [editing, setEditing] = useState<{
    dayId: string;
    stop: TripStop;
  } | null>(null);

  // Add Stop inline form state
  const [addingStopDayId, setAddingStopDayId] = useState<string | null>(null);
  const [stopTime, setStopTime] = useState("10:00");
  const [stopTitle, setStopTitle] = useState("");
  const [stopCat, setStopCat] = useState<TripCategory>("Sightseeing");
  const [stopCost, setStopCost] = useState("0");
  const [stopNotes, setStopNotes] = useState("");
  const [geocoding, setGeocoding] = useState(false);
  const clockNow = new Date(useNow(30_000));
  const confirm = useConfirm();
  const { show: showToast } = useToast();

  // The picked day or stop may since have been deleted or replaced by an import
  const selectedDayId = state.days.some((d) => d.id === pickedDayId)
    ? pickedDayId
    : null;
  const visibleDays = selectedDayId
    ? state.days.filter((d) => d.id === selectedDayId)
    : state.days;
  const focusedStopId = visibleDays.some((d) =>
    d.stops.some((s) => s.id === pickedStopId),
  )
    ? pickedStopId
    : null;
  const canExport = canExportTripIcs(state);

  const timeThere = clockNow.toLocaleTimeString(undefined, {
    timeZone: place.timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
  const localTime = clockNow.toLocaleTimeString(undefined, {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });

  // Add Day inline form state
  const [addingDay, setAddingDay] = useState(false);
  const [newCity, setNewCity] = useState("");
  const [newDate, setNewDate] = useState("");

  async function handleExport() {
    try {
      const own = tasks.filter((t) => t.tag === "Travel" || t.id.startsWith("trip-"));
      const withNotes = await Promise.all(
        own.map(async (t) => ({ ...t, note: (await storage.readMarkdown(t.pageId)) ?? "" })),
      );
      const text = buildTripFile(state, withNotes, taskPrefix);
      const saved = await shareOrDownload(`${fileStem(state)}-${getTodayDateKey()}.txt`, text, "text/plain");
      if (saved) showToast({ key: "export", durationMs: 6_000, message: "Trip exported", detail: "It holds your confirmation codes, so share it with care." });
    } catch (error) {
      console.error("Couldn't export the trip", error);
      showToast({ message: "The trip couldn’t be exported" });
    }
  }

  function toggleDayCollapse(id: string) {
    setCollapsedDays((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  async function handleAddStop(
    e: React.FormEvent,
    dayId: string,
    city: string,
  ) {
    e.preventDefault();
    if (!stopTitle.trim()) return;
    setGeocoding(true);
    let coords: { lat: number; lng: number } | undefined;
    try {
      const geo = await geocodePlace(stopTitle, city, place.country);
      if (geo) coords = { lat: geo.lat, lng: geo.lng };
    } catch {
      // Offline: known places in Japan are built in, others can be looked up later
    } finally {
      setGeocoding(false);
    }
    trip.addStop(dayId, {
      time: stopTime,
      title: stopTitle.trim(),
      category: stopCat,
      costJpy: round(Number.parseFloat(stopCost) || 0),
      notes: stopNotes.trim() || undefined,
      lat: coords?.lat,
      lng: coords?.lng,
    });
    setStopTitle("");
    setStopCost("0");
    setStopNotes("");
    setAddingStopDayId(null);
  }

  function handleAddDay(e: React.FormEvent) {
    e.preventDefault();
    if (!newCity.trim()) return;
    trip.addDay(newCity.trim(), newDate);
    setNewCity("");
    setNewDate("");
    setAddingDay(false);
  }

  async function handleDeleteDay(day: TripDay) {
    if (day.stops.length > 0) {
      const ok = await confirm({
        title: `Delete Day ${day.dayNumber}?`,
        description: `${day.city} and its ${day.stops.length} ${
          day.stops.length === 1 ? "stop" : "stops"
        } will be removed. Later days are renumbered.`,
        confirmLabel: "Delete day",
      });
      if (!ok) return;
    }
    trip.deleteDay(day.id);
  }

  return (
    <SectionPage>
      {switcher}
      {/* Top Bar: Sub-tabs + Trip Summary + Gemini .txt Import */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <SectionTabs label="Trip sections" tabs={TRIP_TABS} value={subTab} onChange={setSubTab} />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            className="hidden items-center gap-1.5 rounded-full border border-line/[0.08] px-2.5 py-1 font-mono text-[11px] text-ink-soft xl:inline-flex"
            style={{ backgroundColor: "var(--bg-sidebar)" }}
            title={`The time here and in ${place.name}`}
          >
            <Clock className="h-3 w-3 text-[var(--ws-accent)]" />
            <span>{localTime}</span>
            {(place.japan || timeThere !== localTime) && (
              <>
                <span className="text-ink-muted">↔</span>
                <span className="text-ink">
                  {timeThere} {place.japan ? "JST" : place.name}
                </span>
              </>
            )}
          </span>

          {subTab === "itinerary" && (
            <button
              type="button"
              onClick={() => void downloadTripIcs(state)}
              disabled={!canExport}
              aria-label="Calendar: add the itinerary to it"
              title={
                canExport
                  ? "Add the itinerary to Apple or Google Calendar"
                  : "Add a stop and a date to a day first"
              }
              className="inline-flex h-8 items-center gap-1.5 rounded-full border border-line/[0.09] px-2.5 text-[11px] font-medium text-ink-soft transition-colors not-disabled:hover:border-line/[0.2] not-disabled:hover:text-ink disabled:opacity-40"
              style={{ backgroundColor: "var(--bg-sidebar)" }}
            >
              <CalendarPlus className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Calendar</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setSubTab("budget")}
            className="rounded-full border border-line/[0.09] px-2.5 py-1 pointer-coarse:py-2 font-mono text-[11px] font-medium text-ink hover:border-line/[0.2]"
            style={{ backgroundColor: "var(--bg-sidebar)" }}
          >
            <span style={{ color: "var(--ws-accent)" }}>
              ${Math.round(stats.remainingUsd).toLocaleString()}
            </span>{" "}
            left
          </button>

          {subTab === "itinerary" && (
            <>
              <Button
                variant="outline"
                size="sm"
                onClick={() => void handleExport()}
                title="Save the trip as a text file you can edit and import again"
                className="h-8"
              >
                <FileDown className="h-3.5 w-3.5" />
                Export
              </Button>
              <Button variant="accent" size="sm" onClick={() => setImportOpen(true)} className="h-8">
                <FileUp className="h-3.5 w-3.5" />
                Import
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Main Content */}
      {subTab === "travel" ? (
        <TravelDay trip={trip} onShowTicket={setTicketId} />
      ) : subTab === "shopping" ? (
        <ShoppingList shopping={shopping} trip={trip} tripId={tripId} shelf={shelf} />
      ) : subTab === "packing" ? (
        <PackingList
          items={state.packing ?? []}
          onAdd={trip.addPacking}
          onToggle={trip.togglePacked}
          onDelete={trip.deletePacking}
          onReset={trip.unpackAll}
        />
      ) : subTab === "budget" ? (
        <TripBudgetPanel
          totalBudgetUsd={state.totalBudgetUsd}
          jpyPerUsd={state.jpyPerUsd}
          stats={stats}
          expenses={state.expenses}
          days={state.days}
          categoryBudgets={state.categoryBudgets}
          onSetCategoryBudget={trip.setCategoryBudget}
          onSetBudgetUsd={trip.setTotalBudgetUsd}
          onAddExpense={trip.addExpense}
          onDeleteExpense={trip.deleteExpense}
        />
      ) : (
        <div className="flex flex-col gap-4 lg:grid lg:grid-cols-12">
          {/* Left: Wanderlog-style Day-by-Day Itinerary */}
          <div className="space-y-3 lg:col-span-6 lg:row-start-1">
            {/* Day Filter Pills */}
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setPickedDayId(null);
                  setPickedStopId(null);
                }}
                aria-pressed={selectedDayId === null}
                className={`rounded-full border px-2.5 py-1 pointer-coarse:py-2 text-[11px] font-medium transition-colors ${
                  selectedDayId === null
                    ? "border-transparent text-on-accent"
                    : "border-line/[0.08] bg-line/[0.03] text-ink-soft hover:text-ink"
                }`}
                style={
                  selectedDayId === null
                    ? { backgroundColor: "var(--ws-accent)" }
                    : undefined
                }
              >
                All ({stats.totalStops})
              </button>
              {state.days.map((d) => {
                const active = selectedDayId === d.id;
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => {
                      setPickedDayId(active ? null : d.id);
                      setPickedStopId(null);
                    }}
                    aria-pressed={active}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 pointer-coarse:py-2 text-[11px] font-medium transition-colors ${
                      active
                        ? "border-line/25 bg-line/[0.1] text-ink"
                        : "border-line/[0.08] bg-line/[0.025] text-ink-soft hover:text-ink"
                    }`}
                  >
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: d.color }}
                    />
                    Day {d.dayNumber}
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => setAddingDay((v) => !v)}
                aria-expanded={addingDay}
                aria-label="Add a day"
                className="inline-flex items-center gap-1 rounded-full border border-dashed border-line/[0.16] px-2.5 py-1 pointer-coarse:py-2 text-[11px] text-ink-soft hover:border-line/[0.3] hover:text-ink"
              >
                <Plus className="h-3 w-3" />
                Day
              </button>
            </div>

            {/* Inline Add Day Form */}
            <AnimatePresence initial={false}>
              {addingDay && (
                <motion.form
                  onSubmit={handleAddDay}
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  className="overflow-hidden"
                >
                  <div
                    className="flex flex-wrap items-center gap-2 rounded-xl border border-line/[0.1] p-3"
                    style={{ backgroundColor: "var(--bg-card)" }}
                  >
                    <input
                      type="text"
                      required
                      value={newCity}
                      onChange={(e) => setNewCity(e.target.value)}
                      placeholder={place.japan ? "City / area (e.g. Nara)" : "City / area"}
                      aria-label="City or area"
                      className="min-w-[140px] flex-1 rounded-lg border border-line/[0.09] bg-canvas px-2.5 py-1.5 text-[12px] text-ink outline-none"
                    />
                    <input
                      type="date"
                      value={newDate}
                      onChange={(e) => setNewDate(e.target.value)}
                      aria-label="Date (optional)"
                      className="rounded-lg border border-line/[0.09] bg-canvas px-2 py-1.5 font-mono text-[11px] text-ink outline-none"
                    />
                    <Button variant="accent" type="submit" size="xs">
                      Add Day
                    </Button>
                  </div>
                </motion.form>
              )}
            </AnimatePresence>

            {/* One area fits on a device, and that one is for Japan */}
            {place.japan && <OfflineMapButton days={state.days} />}

            {selectedDayId === null && <TripTodos tasks={tasks} days={state.days} />}

            {selectedDayId === null && (
              <TripBookings
                bookings={state.bookings ?? []}
                onSave={trip.saveBooking}
                onDelete={trip.deleteBooking}
                onShowTicket={setTicketId}
              />
            )}

            {/* Day Accordions */}
            <div className="space-y-3">
              {visibleDays.map((day) => {
                const isCollapsed = collapsedDays[day.id] ?? false;
                const dayCost = day.stops.reduce((s, st) => s + st.costJpy, 0);

                return (
                  <section
                    key={day.id}
                    className="overflow-hidden rounded-2xl border border-line/[0.08]"
                    style={{ backgroundColor: "var(--bg-card)" }}
                  >
                    {/* Day Header */}
                    <div className="flex items-center justify-between gap-2 border-b border-line/[0.07] px-4 py-3">
                      <button
                        type="button"
                        onClick={() => toggleDayCollapse(day.id)}
                        aria-expanded={!isCollapsed}
                        className="flex min-w-0 flex-1 items-center gap-2 text-left"
                      >
                        {isCollapsed ? (
                          <ChevronRight className="h-4 w-4 shrink-0 text-ink-muted" />
                        ) : (
                          <ChevronDown className="h-4 w-4 shrink-0 text-ink-muted" />
                        )}
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: day.color }}
                        />
                        <div className="min-w-0">
                          <div className="truncate text-[14px] font-semibold text-ink">
                            Day {day.dayNumber} · {day.city}
                          </div>
                          <div className="font-mono text-[11px] text-ink-muted">
                            {day.date
                              ? new Date(`${day.date}T12:00:00`).toLocaleDateString(undefined, {
                                  weekday: "short",
                                  month: "short",
                                  day: "numeric",
                                })
                              : "Unscheduled"}{" "}
                            ·{" "}
                            {day.stops.length === 0
                              ? "open"
                              : `${day.stops.length} ${day.stops.length === 1 ? "stop" : "stops"}`}
                            {dayCost > 0 &&
                              ` · ${money(dayCost)}${inUsd(dayCost) ? ` (~${inUsd(dayCost, false)})` : ""}`}
                          </div>
                        </div>
                      </button>

                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setAddingStopDayId(
                              addingStopDayId === day.id ? null : day.id,
                            );
                            setCollapsedDays((prev) => ({
                              ...prev,
                              [day.id]: false,
                            }));
                          }}
                          aria-label={`Add stop to Day ${day.dayNumber}`}
                          title="Add stop"
                          className="flex h-8 w-8 items-center justify-center rounded-lg border border-line/[0.08] bg-line/[0.03] text-ink-soft hover:bg-line/[0.08] hover:text-ink"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteDay(day)}
                          aria-label={`Delete Day ${day.dayNumber}`}
                          title="Delete day"
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-ink-muted hover:bg-red-500/15 hover:text-danger"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    </div>

                    {!isCollapsed && (
                      <TicketButtons bookings={ticketsOn(state.bookings, day.date)} onShow={setTicketId} />
                    )}
                    {!isCollapsed && (
                      <div className="space-y-1.5 p-3">
                        {/* Add Stop inline form */}
                        {addingStopDayId === day.id && (
                          <form
                            onSubmit={(e) =>
                              void handleAddStop(e, day.id, day.city)
                            }
                            className="mb-2 space-y-2 rounded-xl border border-line/[0.1] p-2.5"
                            style={{ backgroundColor: "var(--bg-sidebar)" }}
                          >
                            <div className="grid grid-cols-[auto_1fr] gap-2">
                              <input
                                type="time"
                                value={stopTime}
                                onChange={(e) => setStopTime(e.target.value)}
                                aria-label="Time"
                                className="rounded-md border border-line/[0.09] bg-canvas px-2 py-1 font-mono text-[11px] text-ink outline-none"
                              />
                              <input
                                type="text"
                                required
                                value={stopTitle}
                                onChange={(e) => setStopTitle(e.target.value)}
                                placeholder="Place or event name"
                                aria-label="Place or event name"
                                className="min-w-0 rounded-md border border-line/[0.09] bg-canvas px-2 py-1 text-[12px] text-ink outline-none"
                              />
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                              <select
                                value={stopCat}
                                onChange={(e) =>
                                  setStopCat(e.target.value as TripCategory)
                                }
                                aria-label="Category"
                                className="rounded-md border border-line/[0.09] bg-canvas px-2 py-1 text-[11px] text-ink"
                              >
                                {ALL_TRIP_CATEGORIES.map((c) => (
                                  <option key={c} value={c}>
                                    {c}
                                  </option>
                                ))}
                              </select>
                              <input
                                type="number"
                                inputMode={cents ? "decimal" : "numeric"}
                                min={0}
                                step={cents ? "any" : 1}
                                value={stopCost}
                                onChange={(e) => setStopCost(e.target.value)}
                                placeholder={`Cost ${symbol}`}
                                aria-label={`Cost in ${word}`}
                                className="rounded-md border border-line/[0.09] bg-canvas px-2 py-1 font-mono text-[11px] text-ink"
                              />
                            </div>
                            <input
                              type="text"
                              value={stopNotes}
                              onChange={(e) => setStopNotes(e.target.value)}
                              placeholder="Optional note…"
                              aria-label="Note"
                              className="w-full rounded-md border border-line/[0.09] bg-canvas px-2 py-1 text-[11px] text-ink outline-none"
                            />
                            <div className="flex justify-end gap-1.5">
                              <Button
                                type="button"
                                variant="ghost"
                                size="xs"
                                onClick={() => setAddingStopDayId(null)}
                              >
                                Cancel
                              </Button>
                              <Button variant="accent" type="submit" size="xs" disabled={geocoding}>
                                {geocoding ? "Pinning GPS…" : "Add Stop"}
                              </Button>
                            </div>
                          </form>
                        )}

                        {day.stops.length === 0 ? (
                          <p className="py-4 text-center text-[11px] text-ink-muted">
                            No stops yet. Tap + to add one.
                          </p>
                        ) : (
                          day.stops.map((stop, idx) => {
                            const isFocused = focusedStopId === stop.id;
                            return (
                              <div
                                key={stop.id}
                                onClick={() => setPickedStopId(isFocused ? null : stop.id)}
                                className={`group flex cursor-pointer flex-wrap items-start justify-between gap-x-2.5 rounded-xl border px-3 py-2.5 transition-colors ${
                                  isFocused
                                    ? "border-line/[0.24] bg-line/[0.06]"
                                    : "border-line/[0.06] bg-line/[0.02] hover:border-line/[0.14]"
                                } ${stop.visited ? "opacity-60" : ""}`}
                              >
                                <div className="flex min-w-0 flex-1 items-start gap-2.5">
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      trip.toggleStopVisited(day.id, stop.id);
                                    }}
                                    aria-label={`${stop.title}: visited`}
                                    aria-pressed={stop.visited}
                                    title={
                                      stop.visited
                                        ? "Mark unvisited"
                                        : "Mark visited"
                                    }
                                    className="relative mt-0.5 flex h-5 w-5 before:absolute before:-inset-2.5 shrink-0 items-center justify-center rounded-full font-mono text-[11px] font-bold transition-transform active:scale-90"
                                    style={{
                                      backgroundColor: stop.visited
                                        ? "var(--muscle-idle)"
                                        : day.color,
                                      color: stop.visited
                                        ? "var(--text-primary)"
                                        : "#141414",
                                    }}
                                  >
                                    {stop.visited ? (
                                      <Check className="h-3 w-3" />
                                    ) : (
                                      idx + 1
                                    )}
                                  </button>

                                  <div className="min-w-0">
                                    <div className="flex flex-wrap items-center gap-1.5">
                                      {/* Click bubbles to the row; the button makes it keyboard-reachable */}
                                      <button
                                        type="button"
                                        title={isFocused ? "Close" : "Show details and map"}
                                        aria-expanded={isFocused}
                                        className={`max-w-full rounded ${isFocused ? "" : "truncate"} text-left text-[13px] font-medium text-ink ${
                                          stop.visited ? "line-through" : ""
                                        }`}
                                      >
                                        {stop.title}
                                      </button>
                                      <span
                                        className="rounded px-1.5 py-0.2 text-[11px] font-medium"
                                        style={{
                                          backgroundColor: `${TRIP_CATEGORY_COLORS[stop.category]}22`,
                                          color: inkOf(
                                            TRIP_CATEGORY_COLORS[stop.category],
                                          ),
                                        }}
                                      >
                                        {stop.category}
                                      </span>
                                    </div>
                                    <div className="mt-0.5 flex flex-wrap items-center gap-2 font-mono text-[11px] text-ink-muted">
                                      {stop.time && <span>{formatClock(stop.time)}</span>}
                                      {stop.costJpy > 0 && (
                                        <span>
                                          {money(stop.costJpy)}
                                        </span>
                                      )}
                                    </div>
                                    {stop.notes && !isFocused && (
                                      <p className="mt-1 line-clamp-2 text-[11px] text-ink-soft">
                                        {stop.notes}
                                      </p>
                                    )}
                                  </div>
                                </div>

                                {/* On phones only in an open stop, so the name and notes get the full width */}
                                <div
                                  className={`flex shrink-0 items-center gap-0.5 reveal-on-hover transition-opacity max-sm:order-last max-sm:mt-1 max-sm:w-full max-sm:justify-between max-sm:border-t max-sm:border-line/[0.08] max-sm:pt-1 max-sm:[&_svg]:size-4 max-sm:[&>*]:p-3 ${
                                    isFocused ? "" : "max-sm:hidden"
                                  }`}
                                >
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      trip.moveStop(day.id, stop.id, -1);
                                    }}
                                    disabled={idx === 0}
                                    aria-label="Move stop up"
                                    className="rounded p-1.5 text-ink-soft hover:bg-line/[0.08] disabled:opacity-25"
                                  >
                                    <ArrowUp className="h-3 w-3" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      trip.moveStop(day.id, stop.id, 1);
                                    }}
                                    disabled={idx === day.stops.length - 1}
                                    aria-label="Move stop down"
                                    className="rounded p-1.5 text-ink-soft hover:bg-line/[0.08] disabled:opacity-25"
                                  >
                                    <ArrowDown className="h-3 w-3" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setEditing({ dayId: day.id, stop });
                                    }}
                                    aria-label={`Edit ${stop.title}`}
                                    title="Edit stop"
                                    className="rounded p-1.5 text-ink-soft hover:bg-line/[0.08] hover:text-ink"
                                  >
                                    <Pencil className="h-3 w-3" />
                                  </button>
                                  <a
                                    href={googleMapsUrl(stop, day.city)}
                                    target="_blank"
                                    rel="noreferrer"
                                    onClick={(e) => e.stopPropagation()}
                                    aria-label={`Open ${stop.title} in Google Maps`}
                                    title="Open in Google Maps"
                                    className="rounded p-1.5 text-ink-soft hover:bg-line/[0.08] hover:text-ink"
                                  >
                                    <ExternalLink className="h-3 w-3" />
                                  </a>
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      trip.deleteStop(day.id, stop.id);
                                    }}
                                    aria-label={`Delete ${stop.title}`}
                                    className="rounded p-1.5 text-ink-muted hover:bg-red-500/15 hover:text-danger"
                                  >
                                    <Trash2 className="h-3 w-3" />
                                  </button>
                                </div>

                                {isFocused && (
                                  // Selecting text in here shouldn't close the stop
                                  <div
                                    onClick={(e) => e.stopPropagation()}
                                    className="mt-2 w-full cursor-auto space-y-2 pl-7.5 text-[13px] leading-relaxed text-ink-soft select-text"
                                  >
                                    {stop.notes && <p>{stop.notes}</p>}
                                    {stop.nameJa && (
                                      <p lang="ja">
                                        {stop.nameJa}
                                        {stop.addressJa && (
                                          <span className="block text-[12px]">{stop.addressJa}</span>
                                        )}
                                      </p>
                                    )}
                                    <a
                                      href={directionsUrl(mapQuery(stop, day.city))}
                                      target="_blank"
                                      rel="noreferrer"
                                      className="inline-flex h-10 items-center gap-2 rounded-lg border border-line/[0.12] bg-line/[0.04] px-3 font-medium text-ink select-none hover:bg-line/[0.08]"
                                    >
                                      <Navigation className="h-3.5 w-3.5" />
                                      Directions
                                    </a>
                                  </div>
                                )}
                              </div>
                            );
                          })
                        )}
                        {day.lastTrain && (
                          <p className="flex items-center gap-2 px-3 pt-1 text-[12px] text-ink-soft">
                            <Moon className="h-3.5 w-3.5 shrink-0" />
                            <span>
                              Last train home {formatClock(day.lastTrain.time)} from {day.lastTrain.from}
                            </span>
                          </p>
                        )}
                      </div>
                    )}
                  </section>
                );
              })}
            </div>

            {selectedDayId === null && <TripNotes notes={state.notes ?? ""} onSave={trip.setNotes} />}
          </div>

          {/* Map: pinned above the list on phones, beside it on desktop */}
          <div className="sticky top-2 z-20 -order-1 lg:static lg:order-none lg:col-span-6 lg:row-start-1">
            <div className="lg:sticky lg:top-4">
              <TripMap
                days={state.days}
                selectedDayId={selectedDayId}
                focusedStopId={focusedStopId}
                onSelectStop={setPickedStopId}
              />
            </div>
          </div>
        </div>
      )}

      {shownTicket && <TicketDialog booking={shownTicket} onClose={() => setTicketId(null)} />}

      <StopEditorDialog
        target={editing}
        days={state.days}
        onClose={() => setEditing(null)}
        onSave={trip.updateStop}
      />

      {/* Gemini .txt Itinerary Importer Modal */}
      <TripImportDialog
        open={importOpen}
        onOpenChange={setImportOpen}
        currentStopCount={stats.totalStops}
        onImport={(days, mode, meta) =>
          trip.importDays(days, mode, {
            ...meta,
            onUndo: meta?.tasks?.length ? onImportTasks(meta.tasks) : undefined,
          })
        }
      />
    </SectionPage>
  );
}
