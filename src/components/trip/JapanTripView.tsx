import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowDown,
  ArrowUp,
  Braces,
  CalendarPlus,
  Check,
  ChevronDown,
  ChevronRight,
  Clock,
  ExternalLink,
  FileUp,
  Map as MapIcon,
  Plus,
  Trash2,
  Wallet,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { geocodeJapanPlace } from "@/lib/liveApis";
import { downloadTripIcs } from "@/lib/tripIcs";
import type { useJapanTrip } from "@/hooks/useJapanTrip";
import {
  ALL_TRIP_CATEGORIES,
  TRIP_CATEGORY_COLORS,
  type TripCategory,
  type TripStop,
} from "@/types/trip";
import { JapanMap } from "./JapanMap";
import { TripBudgetPanel } from "./TripBudgetPanel";
import { TripImportDialog } from "./TripImportDialog";

interface JapanTripViewProps {
  trip: ReturnType<typeof useJapanTrip>;
}

export function JapanTripView({ trip }: JapanTripViewProps) {
  const { state, stats } = trip;
  const [subTab, setSubTab] = useState<"itinerary" | "budget">("itinerary");
  const [selectedDayId, setSelectedDayId] = useState<string | null>(null);
  const [collapsedDays, setCollapsedDays] = useState<Record<string, boolean>>({});
  const [focusedStop, setFocusedStop] = useState<{
    dayId: string;
    stop: TripStop;
  } | null>(null);
  const [importOpen, setImportOpen] = useState(false);

  // Add Stop inline form state
  const [addingStopDayId, setAddingStopDayId] = useState<string | null>(null);
  const [stopTime, setStopTime] = useState("10:00");
  const [stopTitle, setStopTitle] = useState("");
  const [stopCat, setStopCat] = useState<TripCategory>("Sightseeing");
  const [stopCost, setStopCost] = useState("0");
  const [stopNotes, setStopNotes] = useState("");
  const [geocoding, setGeocoding] = useState(false);
  const [clockNow, setClockNow] = useState(() => new Date());

  useEffect(() => {
    const id = window.setInterval(() => setClockNow(new Date()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  const tokyoTime = clockNow.toLocaleTimeString(undefined, {
    timeZone: "Asia/Tokyo",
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

  function toggleDayCollapse(id: string) {
    setCollapsedDays((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  async function handleAddStop(e: React.FormEvent, dayId: string, city: string) {
    e.preventDefault();
    if (!stopTitle.trim()) return;
    setGeocoding(true);
    let coords: { lat: number; lng: number } | undefined;
    try {
      const geo = await geocodeJapanPlace(stopTitle, city);
      if (geo) coords = { lat: geo.lat, lng: geo.lng };
    } catch {
      // Fallback to built-in landmark lookup if offline
    } finally {
      setGeocoding(false);
    }
    trip.addStop(dayId, {
      time: stopTime,
      title: stopTitle.trim(),
      category: stopCat,
      costJpy: Number.parseInt(stopCost, 10) || 0,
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

  const visibleDays = selectedDayId
    ? state.days.filter((d) => d.id === selectedDayId)
    : state.days;

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
      className="space-y-4"
    >
      {/* Top Bar: Sub-tabs + Trip Summary + Gemini .txt Import */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div
            className="inline-flex items-center gap-0.5 rounded-full border border-white/[0.08] p-1"
            style={{ backgroundColor: "var(--bg-sidebar)" }}
            role="tablist"
            aria-label="Japan Trip sections"
          >
            {(
              [
                { id: "itinerary", label: "Itinerary & Map", icon: MapIcon },
                { id: "budget", label: "Trip Budget", icon: Wallet },
              ] as const
            ).map((item) => {
              const active = subTab === item.id;
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSubTab(item.id)}
                  className={`relative inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[12px] font-medium transition-colors ${
                    active
                      ? "text-[#ececea]"
                      : "text-[#a1a19e] hover:text-[#ececea]"
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="japan-subtab-pill"
                      transition={{ type: "spring", stiffness: 420, damping: 32 }}
                      className="absolute inset-0 rounded-full border border-white/[0.1] bg-white/[0.08]"
                    />
                  )}
                  <Icon className="relative z-10 h-3.5 w-3.5" />
                  <span className="relative z-10">{item.label}</span>
                </button>
              );
            })}
          </div>

          <span
            className="hidden items-center gap-1.5 rounded-full border border-white/[0.08] px-2.5 py-1 font-mono text-[10px] text-[#a1a19e] sm:inline-flex"
            style={{ backgroundColor: "var(--bg-sidebar)" }}
          >
            <Braces
              className="h-3 w-3"
              style={{ color: "var(--ws-accent)" }}
            />
            data/japan-trip.json
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            className="hidden items-center gap-1.5 rounded-full border border-white/[0.08] px-2.5 py-1 font-mono text-[10px] text-[#a1a19e] xl:inline-flex"
            style={{ backgroundColor: "var(--bg-sidebar)" }}
            title="Live local time vs. Japan Standard Time (JST)"
          >
            <Clock className="h-3 w-3 text-[#e07a8f]" />
            <span>{localTime}</span>
            <span className="text-[#6e6e6b]">↔</span>
            <span className="text-[#ececea]">{tokyoTime} JST</span>
          </span>

          <button
            type="button"
            onClick={() => downloadTripIcs(state)}
            title="Export itinerary to Apple / Google Calendar (.ics)"
            className="inline-flex h-8 items-center gap-1.5 rounded-full border border-white/[0.09] px-2.5 text-[11px] font-medium text-[#a1a19e] transition-colors hover:border-white/[0.2] hover:text-[#ececea]"
            style={{ backgroundColor: "var(--bg-sidebar)" }}
          >
            <CalendarPlus className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">.ics</span>
          </button>

          <button
            type="button"
            onClick={() => setSubTab("budget")}
            className="rounded-full border border-white/[0.09] px-2.5 py-1 font-mono text-[11px] font-medium text-[#ececea] hover:border-white/[0.2]"
            style={{ backgroundColor: "var(--bg-sidebar)" }}
          >
            <span style={{ color: "var(--ws-accent)" }}>
              ${Math.round(stats.remainingUsd).toLocaleString()}
            </span>{" "}
            left
          </button>

          <Button
            size="sm"
            onClick={() => setImportOpen(true)}
            className="h-8 gap-1.5 border-transparent text-[#141414] hover:opacity-90"
            style={{ backgroundColor: "var(--ws-accent)" }}
          >
            <FileUp className="h-3.5 w-3.5" />
            Import .txt
          </Button>
        </div>
      </div>

      {/* Main Content */}
      {subTab === "budget" ? (
        <TripBudgetPanel
          totalBudgetUsd={state.totalBudgetUsd}
          jpyPerUsd={state.jpyPerUsd}
          stats={stats}
          expenses={state.expenses}
          onSetBudgetUsd={trip.setTotalBudgetUsd}
          onAddExpense={trip.addExpense}
          onDeleteExpense={trip.deleteExpense}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Left: Wanderlog-style Day-by-Day Itinerary */}
          <div className="space-y-3 lg:col-span-6">
            {/* Day Filter Pills */}
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setSelectedDayId(null);
                  setFocusedStop(null);
                }}
                className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                  selectedDayId === null
                    ? "border-transparent text-[#141414]"
                    : "border-white/[0.08] bg-white/[0.03] text-[#a1a19e] hover:text-[#ececea]"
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
                      setSelectedDayId(active ? null : d.id);
                      setFocusedStop(null);
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                      active
                        ? "border-white/25 bg-white/[0.1] text-[#ececea]"
                        : "border-white/[0.08] bg-white/[0.025] text-[#a1a19e] hover:text-[#ececea]"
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
                className="inline-flex items-center gap-1 rounded-full border border-dashed border-white/[0.16] px-2.5 py-1 text-[11px] text-[#a1a19e] hover:border-white/[0.3] hover:text-[#ececea]"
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
                    className="flex flex-wrap items-center gap-2 rounded-xl border border-white/[0.1] p-3"
                    style={{ backgroundColor: "var(--bg-card)" }}
                  >
                    <input
                      type="text"
                      required
                      value={newCity}
                      onChange={(e) => setNewCity(e.target.value)}
                      placeholder="City / area (e.g. Nara)"
                      className="min-w-[140px] flex-1 rounded-lg border border-white/[0.09] bg-[#141414] px-2.5 py-1.5 text-[12px] text-[#ececea] outline-none"
                    />
                    <input
                      type="date"
                      value={newDate}
                      onChange={(e) => setNewDate(e.target.value)}
                      className="rounded-lg border border-white/[0.09] bg-[#141414] px-2 py-1.5 font-mono text-[11px] text-[#ececea] outline-none"
                    />
                    <Button
                      type="submit"
                      size="xs"
                      className="border-transparent text-[#141414]"
                      style={{ backgroundColor: "var(--ws-accent)" }}
                    >
                      Add Day
                    </Button>
                  </div>
                </motion.form>
              )}
            </AnimatePresence>

            {/* Day Accordions */}
            <div className="space-y-3">
              {visibleDays.map((day) => {
                const isCollapsed = collapsedDays[day.id] ?? false;
                const dayCost = day.stops.reduce((s, st) => s + st.costJpy, 0);

                return (
                  <section
                    key={day.id}
                    className="overflow-hidden rounded-2xl border border-white/[0.08]"
                    style={{ backgroundColor: "var(--bg-card)" }}
                  >
                    {/* Day Header */}
                    <div className="flex items-center justify-between gap-2 border-b border-white/[0.07] px-4 py-3">
                      <button
                        type="button"
                        onClick={() => toggleDayCollapse(day.id)}
                        className="flex min-w-0 flex-1 items-center gap-2 text-left"
                      >
                        {isCollapsed ? (
                          <ChevronRight className="h-4 w-4 shrink-0 text-[#6e6e6b]" />
                        ) : (
                          <ChevronDown className="h-4 w-4 shrink-0 text-[#6e6e6b]" />
                        )}
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: day.color }}
                        />
                        <div className="min-w-0">
                          <div className="truncate text-[14px] font-semibold text-[#ececea]">
                            Day {day.dayNumber} · {day.city}
                          </div>
                          <div className="font-mono text-[10px] text-[#6e6e6b]">
                            {day.date || "Unscheduled"} · {day.stops.length}{" "}
                            stops · ¥{dayCost.toLocaleString()} (~$
                            {Math.round(dayCost / (state.jpyPerUsd || 151.5))})
                          </div>
                        </div>
                      </button>

                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            setAddingStopDayId(
                              addingStopDayId === day.id ? null : day.id,
                            )
                          }
                          title="Add stop"
                          className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/[0.08] bg-white/[0.03] text-[#a1a19e] hover:bg-white/[0.08] hover:text-[#ececea]"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => trip.deleteDay(day.id)}
                          aria-label={`Delete Day ${day.dayNumber}`}
                          title="Delete day"
                          className="flex h-7 w-7 items-center justify-center rounded-lg text-[#6e6e6b] hover:bg-red-500/15 hover:text-red-300"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    </div>

                    {!isCollapsed && (
                      <div className="space-y-1.5 p-3">
                        {/* Add Stop inline form */}
                        {addingStopDayId === day.id && (
                          <form
                            onSubmit={(e) => void handleAddStop(e, day.id, day.city)}
                            className="mb-2 space-y-2 rounded-xl border border-white/[0.1] p-2.5"
                            style={{ backgroundColor: "var(--bg-sidebar)" }}
                          >
                            <div className="grid grid-cols-4 gap-2">
                              <input
                                type="text"
                                value={stopTime}
                                onChange={(e) => setStopTime(e.target.value)}
                                placeholder="10:00"
                                className="rounded-md border border-white/[0.09] bg-[#141414] px-2 py-1 font-mono text-[11px] text-[#ececea] outline-none"
                              />
                              <input
                                type="text"
                                required
                                value={stopTitle}
                                onChange={(e) => setStopTitle(e.target.value)}
                                placeholder="Place or event name"
                                className="col-span-3 rounded-md border border-white/[0.09] bg-[#141414] px-2 py-1 text-[12px] text-[#ececea] outline-none"
                              />
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                              <select
                                value={stopCat}
                                onChange={(e) =>
                                  setStopCat(e.target.value as TripCategory)
                                }
                                className="rounded-md border border-white/[0.09] bg-[#141414] px-2 py-1 text-[11px] text-[#ececea]"
                              >
                                {ALL_TRIP_CATEGORIES.map((c) => (
                                  <option key={c} value={c}>
                                    {c}
                                  </option>
                                ))}
                              </select>
                              <input
                                type="number"
                                min={0}
                                value={stopCost}
                                onChange={(e) => setStopCost(e.target.value)}
                                placeholder="Cost ¥"
                                className="rounded-md border border-white/[0.09] bg-[#141414] px-2 py-1 font-mono text-[11px] text-[#ececea]"
                              />
                            </div>
                            <input
                              type="text"
                              value={stopNotes}
                              onChange={(e) => setStopNotes(e.target.value)}
                              placeholder="Optional note…"
                              className="w-full rounded-md border border-white/[0.09] bg-[#141414] px-2 py-1 text-[11px] text-[#ececea] outline-none"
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
                              <Button
                                type="submit"
                                size="xs"
                                disabled={geocoding}
                                className="border-transparent text-[#141414]"
                                style={{ backgroundColor: "var(--ws-accent)" }}
                              >
                                {geocoding ? "Pinning GPS…" : "Add Stop"}
                              </Button>
                            </div>
                          </form>
                        )}

                        {day.stops.length === 0 ? (
                          <p className="py-4 text-center text-[11px] text-[#6e6e6b]">
                            No stops yet. Tap + to add one.
                          </p>
                        ) : (
                          day.stops.map((stop, idx) => {
                            const isFocused = focusedStop?.stop.id === stop.id;
                            return (
                              <div
                                key={stop.id}
                                onClick={() =>
                                  setFocusedStop({ dayId: day.id, stop })
                                }
                                className={`group flex cursor-pointer items-start justify-between gap-2.5 rounded-xl border px-3 py-2.5 transition-colors ${
                                  isFocused
                                    ? "border-white/[0.24] bg-white/[0.06]"
                                    : "border-white/[0.06] bg-white/[0.02] hover:border-white/[0.14]"
                                } ${stop.visited ? "opacity-60" : ""}`}
                              >
                                <div className="flex min-w-0 items-start gap-2.5">
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      trip.toggleStopVisited(day.id, stop.id);
                                    }}
                                    title={
                                      stop.visited
                                        ? "Mark unvisited"
                                        : "Mark visited"
                                    }
                                    className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full font-mono text-[10px] font-bold transition-transform active:scale-90"
                                    style={{
                                      backgroundColor: stop.visited
                                        ? "#2a2a2d"
                                        : day.color,
                                      color: stop.visited
                                        ? "#ececea"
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
                                      <span
                                        className={`truncate text-[13px] font-medium text-[#ececea] ${
                                          stop.visited ? "line-through" : ""
                                        }`}
                                      >
                                        {stop.title}
                                      </span>
                                      <span
                                        className="rounded px-1.5 py-0.2 text-[9px] font-medium"
                                        style={{
                                          backgroundColor: `${TRIP_CATEGORY_COLORS[stop.category]}22`,
                                          color:
                                            TRIP_CATEGORY_COLORS[stop.category],
                                        }}
                                      >
                                        {stop.category}
                                      </span>
                                    </div>
                                    <div className="mt-0.5 flex flex-wrap items-center gap-2 font-mono text-[10px] text-[#6e6e6b]">
                                      {stop.time && <span>{stop.time}</span>}
                                      {stop.costJpy > 0 && (
                                        <span>
                                          ¥{stop.costJpy.toLocaleString()}
                                        </span>
                                      )}
                                    </div>
                                    {stop.notes && (
                                      <p className="mt-1 line-clamp-2 text-[11px] text-[#a1a19e]">
                                        {stop.notes}
                                      </p>
                                    )}
                                  </div>
                                </div>

                                <div className="flex shrink-0 items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100">
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      trip.moveStop(day.id, stop.id, -1);
                                    }}
                                    disabled={idx === 0}
                                    aria-label="Move stop up"
                                    className="rounded p-1 text-[#a1a19e] hover:bg-white/[0.08] disabled:opacity-25"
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
                                    className="rounded p-1 text-[#a1a19e] hover:bg-white/[0.08] disabled:opacity-25"
                                  >
                                    <ArrowDown className="h-3 w-3" />
                                  </button>
                                  <a
                                    href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${stop.title} ${day.city}`)}`}
                                    target="_blank"
                                    rel="noreferrer"
                                    onClick={(e) => e.stopPropagation()}
                                    title="Open in Google Maps"
                                    className="rounded p-1 text-[#a1a19e] hover:bg-white/[0.08] hover:text-[#ececea]"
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
                                    className="rounded p-1 text-[#6e6e6b] hover:bg-red-500/15 hover:text-red-300"
                                  >
                                    <Trash2 className="h-3 w-3" />
                                  </button>
                                </div>
                              </div>
                            );
                          })
                        )}
                      </div>
                    )}
                  </section>
                );
              })}
            </div>
          </div>

          {/* Right: Sticky Live Interactive Map */}
          <div className="lg:col-span-6">
            <div className="lg:sticky lg:top-4">
              <JapanMap
                days={state.days}
                selectedDayId={selectedDayId}
                focusedStop={focusedStop}
                jpyPerUsd={state.jpyPerUsd}
                onSelectStop={(dayId, stop) => setFocusedStop({ dayId, stop })}
              />
            </div>
          </div>
        </div>
      )}

      {/* Gemini .txt Itinerary Importer Modal */}
      <TripImportDialog
        open={importOpen}
        onOpenChange={setImportOpen}
        onImport={trip.importDays}
      />
    </motion.div>
  );
}
