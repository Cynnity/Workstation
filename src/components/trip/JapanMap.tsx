import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { TripDay, TripStop } from "@/types/trip";

interface JapanMapProps {
  days: TripDay[];
  selectedDayId: string | null;
  focusedStop: { dayId: string; stop: TripStop } | null;
  jpyPerUsd: number;
  onSelectStop: (dayId: string, stop: TripStop) => void;
}

export function JapanMap({
  days,
  selectedDayId,
  focusedStop,
  jpyPerUsd,
  onSelectStop,
}: JapanMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);

  // Initialize Leaflet map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [35.6762, 139.73],
      zoom: 11,
      zoomControl: true,
    });

    // Free OpenStreetMap tiles styled into matte dark charcoal via CSS filter (zero API key)
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors",
      maxZoom: 19,
      className: "ws-dark-tiles",
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerRef.current = group;

    // Ensure proper tile sizing after flex/animation mount
    const timer = window.setTimeout(() => map.invalidateSize(), 250);

    return () => {
      window.clearTimeout(timer);
      map.remove();
      mapRef.current = null;
      layerRef.current = null;
    };
  }, []);

  // Re-render markers & route polylines whenever days or day filter changes
  useEffect(() => {
    const map = mapRef.current;
    const group = layerRef.current;
    if (!map || !group) return;

    group.clearLayers();
    const visibleDays = selectedDayId
      ? days.filter((d) => d.id === selectedDayId)
      : days;

    const bounds: [number, number][] = [];

    for (const day of visibleDays) {
      const coords: [number, number][] = [];

      day.stops.forEach((stop, idx) => {
        const pt: [number, number] = [stop.lat, stop.lng];
        coords.push(pt);
        bounds.push(pt);

        const isFocused = focusedStop?.stop.id === stop.id;
        const size = isFocused ? 30 : 24;

        const icon = L.divIcon({
          className: "ws-map-pin",
          html: `<div style="
            width:${size}px;
            height:${size}px;
            border-radius:9999px;
            background:${stop.visited ? "#262626" : day.color};
            color:${stop.visited ? "#ececea" : "#141414"};
            border:${isFocused ? "2.5px solid #ececea" : "2px solid #141414"};
            box-shadow:0 4px 12px rgba(0,0,0,0.55);
            display:flex;
            align-items:center;
            justify-content:center;
            font-size:11px;
            font-weight:700;
            font-family:ui-monospace,monospace;
            transition:all 150ms ease;
          ">${stop.visited ? "✓" : idx + 1}</div>`,
          iconSize: [size, size],
          iconAnchor: [size / 2, size / 2],
        });

        const usd = Math.round((stop.costJpy / (jpyPerUsd || 151.5)) * 100) / 100;
        const gmapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
          `${stop.title} ${day.city}`,
        )}`;

        const marker = L.marker(pt, { icon }).bindPopup(
          `<div style="min-width:170px;font-family:inherit;color:#ececea;">
            <div style="font-size:10px;color:${day.color};font-weight:600;margin-bottom:2px;">
              DAY ${day.dayNumber}${stop.time ? ` · ${stop.time}` : ""} · ${stop.category}
            </div>
            <div style="font-size:13px;font-weight:600;margin-bottom:4px;">${stop.title}</div>
            ${
              stop.costJpy > 0
                ? `<div style="font-size:11px;font-family:ui-monospace,monospace;color:#a1a19e;margin-bottom:4px;">¥${stop.costJpy.toLocaleString()} (~$${usd})</div>`
                : `<div style="font-size:11px;color:#6e6e6b;margin-bottom:4px;">Free</div>`
            }
            ${
              stop.notes
                ? `<div style="font-size:11px;color:#a1a19e;line-height:1.4;margin-bottom:6px;">${stop.notes}</div>`
                : ""
            }
            <a href="${gmapsUrl}" target="_blank" rel="noreferrer" style="font-size:11px;color:${day.color};text-decoration:none;font-weight:500;">
              Open in Google Maps →
            </a>
          </div>`,
          { className: "ws-dark-popup" },
        );

        marker.on("click", () => onSelectStop(day.id, stop));
        marker.addTo(group);
      });

      if (coords.length > 1) {
        L.polyline(coords, {
          color: day.color,
          weight: 2.5,
          opacity: 0.72,
          dashArray: "5 6",
        }).addTo(group);
      }
    }

    if (bounds.length > 0 && !focusedStop) {
      map.fitBounds(bounds, { padding: [36, 36], maxZoom: 13 });
    }
  }, [days, selectedDayId, focusedStop, jpyPerUsd, onSelectStop]);

  // Smoothly fly to a stop when clicked from the itinerary list
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !focusedStop) return;
    map.flyTo([focusedStop.stop.lat, focusedStop.stop.lng], 14, {
      duration: 0.7,
    });
  }, [focusedStop]);

  return (
    <div className="relative h-[380px] w-full overflow-hidden rounded-2xl border border-white/[0.09] bg-[#161618] lg:h-[calc(100vh-220px)] lg:min-h-[460px]">
      <div ref={containerRef} className="h-full w-full" />
      <div className="pointer-events-none absolute top-3 right-3 z-[400] rounded-full border border-white/[0.1] bg-[#141414]/80 px-2.5 py-1 text-[10px] font-medium text-[#a1a19e] backdrop-blur-md">
        Live Dark Map · OpenStreetMap
      </div>
    </div>
  );
}
