import { useEffect, useRef, useState } from "react";
import { Check, Download, RefreshCw, Trash2, X } from "lucide-react";
import {
  getOfflineMapInfo,
  offlineAreaKey,
  removeOfflineMap,
  saveOfflineMap,
  supportsOfflineMap,
  type OfflineMapInfo,
} from "@/lib/offlineMap";
import { isInJapan, type TripDay } from "@/types/trip";

/** Saves the map around every stop, for use without a connection. */
export function OfflineMapButton({ days }: { days: TripDay[] }) {
  const [info, setInfo] = useState<OfflineMapInfo | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    void getOfflineMapInfo().then(setInfo);
    return () => abortRef.current?.abort();
  }, []);

  const points = days.flatMap((d) => d.stops).filter(isInJapan);
  if (!supportsOfflineMap() || (points.length === 0 && !info)) return null;

  const outdated = info !== null && info.areaKey !== offlineAreaKey(points);

  async function handleSave() {
    const controller = new AbortController();
    abortRef.current = controller;
    setFailed(false);
    setProgress(0);
    try {
      setInfo(
        await saveOfflineMap(
          points,
          (done, total) => setProgress(Math.floor((done / total) * 100)),
          controller.signal,
        ),
      );
    } catch (err) {
      if (!controller.signal.aborted) {
        console.warn("[map] Offline download failed:", err);
        setFailed(true);
      }
    } finally {
      // The other parallel downloads stop too
      controller.abort();
      setProgress(null);
    }
  }

  const chip =
    "inline-flex h-7 items-center gap-1.5 rounded-lg px-2 font-medium transition-colors hover:bg-line/[0.08] hover:text-ink";

  return (
    <div className="flex min-h-7 flex-wrap items-center gap-1 text-[11px] text-ink-soft">
      {progress !== null ? (
        <>
          <span role="status" className="px-2 font-mono">
            Saving map… {progress}%
          </span>
          <button
            type="button"
            onClick={() => abortRef.current?.abort()}
            className={chip}
          >
            <X className="h-3 w-3" />
            Cancel
          </button>
        </>
      ) : (
        <>
          {info && !outdated ? (
            <span className="inline-flex items-center gap-1.5 px-2">
              <Check className="h-3 w-3 text-good" />
              Map saved offline · {Math.max(1, Math.round(info.bytes / 1e6))} MB
              {info.trimmed && " · some street detail left out"}
            </span>
          ) : (
            points.length > 0 && (
              <button
                type="button"
                onClick={() => void handleSave()}
                className={chip}
              >
                {info ? (
                  <RefreshCw className="h-3 w-3" />
                ) : (
                  <Download className="h-3 w-3" />
                )}
                {info ? "Update offline map for new stops" : "Save map offline"}
              </button>
            )
          )}
          {info && (
            <button
              type="button"
              onClick={() => void removeOfflineMap().then(() => setInfo(null))}
              className={chip}
            >
              <Trash2 className="h-3 w-3" />
              Remove
            </button>
          )}
          {failed && (
            <span role="alert" className="text-danger">
              Couldn&apos;t save the map. Check your connection and try again.
            </span>
          )}
        </>
      )}
    </div>
  );
}
