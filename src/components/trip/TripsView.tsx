import { useEffect, useState } from "react";
import { ChevronsUpDown } from "lucide-react";
import type { Shelf } from "@/hooks/useShelf";
import type { Shopping } from "@/hooks/useShopping";
import type { Trips } from "@/hooks/useTrips";
import { TRIP_PREFIX, type DueItem } from "@/lib/canvasImport";
import { taskPrefix, tasksFor } from "@/lib/trips";
import type { WorkspaceItem } from "@/types/records";
import { AllTrips } from "./AllTrips";
import { TripPlaceProvider } from "./tripPlaceContext";
import { TripView } from "./TripView";

interface TripsViewProps {
  trips: Trips;
  shopping: Shopping;
  shelf: Shelf;
  tasks: WorkspaceItem[];
  onImportTasks: (tasks: DueItem[]) => () => void;
  /** Picked in search: something to buy, or "" for the trip itself */
  openRequest: string | null;
  onOpenHandled: () => void;
}

/** One trip, with a way to the others. */
export function TripsView({ trips, shopping, shelf, tasks, onImportTasks, openRequest, onOpenHandled }: TripsViewProps) {
  const [listing, setListing] = useState(false);
  useEffect(() => {
    if (openRequest === null) return;
    setListing(false);
    if (openRequest === "") onOpenHandled();
  }, [openRequest, onOpenHandled]);

  if (listing) {
    return (
      <AllTrips
        trips={trips}
        onOpen={(id) => {
          trips.show(id);
          setListing(false);
        }}
        onCreated={() => setListing(false)}
      />
    );
  }

  const { entry, trip } = trips.shown;
  const prefix = taskPrefix(entry.id);
  return (
    <TripPlaceProvider state={trip.state}>
      <TripView
        // Nothing picked or typed for one trip may end up in another
        key={entry.id}
        tripId={entry.id}
        trip={trip}
        shopping={shopping}
        shelf={shelf}
        tasks={tasksFor(tasks, entry.id, trips.allIds, trips.active.entry.id)}
        taskPrefix={prefix}
        onImportTasks={(list) => onImportTasks(list.map((t) => ({ ...t, id: prefix + t.id.slice(TRIP_PREFIX.length) })))}
        openShopping={Boolean(openRequest)}
        onOpenHandled={onOpenHandled}
        switcher={
          <button
            type="button"
            onClick={() => setListing(true)}
            aria-label={`${trip.state.tripName}. Show all trips`}
            className="inline-flex max-w-full min-w-0 items-center gap-2 rounded-full border border-line/[0.09] bg-sidebar py-1.5 pr-2.5 pl-3 text-[13px] font-medium text-ink transition-colors hover:border-line/[0.2] pointer-coarse:py-2"
          >
            <span aria-hidden className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: entry.color }} />
            <span className="truncate">{trip.state.tripName}</span>
            <ChevronsUpDown aria-hidden className="h-3.5 w-3.5 shrink-0 text-ink-muted" />
          </button>
        }
      />
    </TripPlaceProvider>
  );
}
