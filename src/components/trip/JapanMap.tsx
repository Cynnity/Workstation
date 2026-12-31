import { inkOf } from "@/lib/utils";
import { formatClock } from "@/lib/when";
import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { googleMapsUrl, isInJapan, type TripDay, type TripStop } from "@/types/trip";

const VECTOR_ATTRIBUTION =
  '<a href="https://openfreemap.org" target="_blank" rel="noreferrer">OpenFreeMap</a> &copy; <a href="https://www.openmaptiles.org/" target="_blank" rel="noreferrer">OpenMapTiles</a> Data from <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a>';

interface JapanMapProps {
  days: TripDay[];
  selectedDayId: string | null;
  focusedStopId: string | null;
  jpyPerUsd: number;
  onSelectStop: (stopId: string) => void;
}

function createPinIcon(
  day: TripDay,
  stop: TripStop,
  index: number,
  focused: boolean,
): L.DivIcon {
  const size = focused ? 30 : 24;
  const pin = document.createElement("div");
  pin.className = "ws-map-pin-dot";
  pin.style.background = stop.visited ? "var(--bg-raised)" : day.color;
  pin.style.color = stop.visited ? "var(--text-primary)" : "#141414";
  pin.style.borderColor = focused ? "var(--text-primary)" : "#141414";
  pin.textContent = stop.visited ? "✓" : String(index + 1);
  return L.divIcon({
    className: "ws-map-pin",
    html: pin,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  });
}

/**
 * Built from DOM nodes, never an HTML string: titles and notes can come from
 * an imported file and must not be able to inject markup.
 */
function createPopup(
  day: TripDay,
  stop: TripStop,
  jpyPerUsd: number,
): HTMLElement {
  const root = document.createElement("div");
  root.className = "ws-map-popup";

  const addLine = (className: string, text: string) => {
    const el = document.createElement("div");
    el.className = className;
    el.textContent = text;
    root.append(el);
    return el;
  };

  addLine(
    "ws-map-popup-meta",
    [`DAY ${day.dayNumber}`, stop.time && formatClock(stop.time), stop.category]
      .filter(Boolean)
      .join(" · "),
  ).style.color = inkOf(day.color);
  addLine("ws-map-popup-title", stop.title);
  addLine(
    "ws-map-popup-cost",
    stop.costJpy > 0
      ? `¥${stop.costJpy.toLocaleString()} (~$${(stop.costJpy / (jpyPerUsd || 151.5)).toFixed(2)})`
      : "Free",
  );
  if (stop.notes) addLine("ws-map-popup-notes", stop.notes);

  const link = document.createElement("a");
  link.href = googleMapsUrl(stop, day.city);
  link.target = "_blank";
  link.rel = "noreferrer";
  link.style.color = inkOf(day.color);
  link.textContent = "Open in Google Maps →";
  root.append(link);
  return root;
}

/** On its own, so an unreachable map server isn't mistaken for an outdated app */
const loadVectorLayer = () => import("./vectorBaseLayer");

export function JapanMap({
  days,
  selectedDayId,
  focusedStopId,
  jpyPerUsd,
  onSelectStop,
}: JapanMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);
  const markersRef = useRef(
    new Map<string, { marker: L.Marker; setFocused: (on: boolean) => void }>(),
  );
  const onSelectStopRef = useRef(onSelectStop);
  const focusedStopIdRef = useRef(focusedStopId);
  const tappedPinRef = useRef<string | null>(null);

  useEffect(() => {
    onSelectStopRef.current = onSelectStop;
    focusedStopIdRef.current = focusedStopId;
  });

  // Initialize Leaflet map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [35.6762, 139.73],
      zoom: 11,
      zoomControl: false,
    });
    // Bottom corner, so popups on the short phone map don't cover the buttons
    L.control.zoom({ position: "bottomleft" }).addTo(map);

    map.setMaxZoom(19);
    map.attributionControl.setPrefix(false);

    // The vector map can be saved for offline use. OpenStreetMap's own image
    // tiles can't, but they work on devices without WebGL.
    let cancelled = false;
    loadVectorLayer()
      .then((m) => m.createVectorBaseLayer())
      .then((layer) => {
        if (cancelled) return;
        layer.addTo(map);
        map.attributionControl.addAttribution(VECTOR_ATTRIBUTION);
      })
      .catch((err) => {
        if (cancelled) return;
        console.warn("[map] Using image tiles instead of the vector map:", err);
        L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
          attribution: "&copy; OpenStreetMap contributors",
          maxZoom: 19,
          className: "ws-dark-tiles",
        }).addTo(map);
      });

    mapRef.current = map;
    layerRef.current = L.layerGroup().addTo(map);

    // Keep tiles aligned through mount animations, rotation and sidebar resizes
    const observer = new ResizeObserver(() => map.invalidateSize());
    observer.observe(containerRef.current);

    return () => {
      cancelled = true;
      observer.disconnect();
      map.remove();
      mapRef.current = null;
      layerRef.current = null;
    };
  }, []);

  // Re-render markers & route polylines whenever days or day filter changes
  useEffect(() => {
    const group = layerRef.current;
    if (!group) return;

    group.clearLayers();
    markersRef.current.clear();

    for (const day of days) {
      if (selectedDayId && day.id !== selectedDayId) continue;

      day.stops.forEach((stop, idx) => {
        const marker = L.marker([stop.lat, stop.lng], {
          icon: createPinIcon(
            day,
            stop,
            idx,
            stop.id === focusedStopIdRef.current,
          ),
          title: `Day ${day.dayNumber}, stop ${idx + 1}: ${stop.title}`,
        }).bindPopup(createPopup(day, stop, jpyPerUsd), {
          className: "ws-dark-popup",
          autoPanPadding: [10, 10],
        });
        marker.on("click", () => {
          tappedPinRef.current = stop.id;
          onSelectStopRef.current(stop.id);
        });
        marker.addTo(group);
        markersRef.current.set(stop.id, {
          marker,
          setFocused: (on) => marker.setIcon(createPinIcon(day, stop, idx, on)),
        });
      });

      const route = day.stops.filter(isInJapan);
      if (route.length > 1) {
        L.polyline(
          route.map((s): [number, number] => [s.lat, s.lng]),
          { color: day.color, weight: 2.5, opacity: 0.72, dashArray: "5 6" },
        ).addTo(group);
      }
    }
  }, [days, selectedDayId, jpyPerUsd]);

  // Frame the visible stops, but only when that set changes or focus is cleared
  const boundsKey = days
    .filter((d) => !selectedDayId || d.id === selectedDayId)
    .flatMap((d) => d.stops.map((s) => `${s.lat},${s.lng}`))
    .sort()
    .join("|");
  const hasFocus = focusedStopId !== null;
  useEffect(() => {
    if (!boundsKey || hasFocus) return;
    const points = boundsKey
      .split("|")
      .map((p) => p.split(",").map(Number) as [number, number]);
    // An airport back home would zoom the map out to half the world
    const inJapan = points.filter(([lat, lng]) => isInJapan({ lat, lng }));
    mapRef.current?.fitBounds(inJapan.length > 0 ? inJapan : points, { padding: [36, 36], maxZoom: 13 });
  }, [boundsKey, hasFocus]);

  // Highlight and fly to a stop when it's picked from the itinerary list
  useEffect(() => {
    const entry = focusedStopId ? markersRef.current.get(focusedStopId) : null;
    if (!entry) return;
    entry.setFocused(true);
    // A tapped pin is already in view, and flying would clip its popup
    if (tappedPinRef.current !== focusedStopId) {
      mapRef.current?.flyTo(entry.marker.getLatLng(), 14, { duration: 0.7 });
    }
    tappedPinRef.current = null;
    // Look it up again: markers are rebuilt when the itinerary changes
    return () => markersRef.current.get(focusedStopId!)?.setFocused(false);
  }, [focusedStopId]);

  return (
    // `isolate` keeps Leaflet's z-indexes (up to 1000) under the app's own chrome
    <div className="relative isolate h-[min(240px,36dvh)] w-full overflow-hidden rounded-2xl border border-line/[0.09] bg-popover lg:h-[calc(100dvh-220px)] lg:min-h-[460px]">
      <div
        ref={containerRef}
        role="region"
        aria-label="Trip map"
        className="h-full w-full"
      />
    </div>
  );
}
