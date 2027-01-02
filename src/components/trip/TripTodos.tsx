import { useState } from "react";
import { CalendarPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CalendarAlerts } from "@/components/workspace/CalendarAlerts";
import { useTodayKey } from "@/hooks/useNow";
import { tripDatesAt, upcomingTripTasks } from "@/lib/taskIcs";
import { formatDay } from "@/lib/when";
import type { WorkspaceItem } from "@/types/records";
import type { TripDay } from "@/types/trip";
import { useTripPlace } from "./tripPlaceContext";

interface TripTodosProps {
  tasks: WorkspaceItem[];
  days: TripDay[];
}

/** The trip's open to-dos, with a way into the phone's own calendar for alerts. */
export function TripTodos({ tasks, days }: TripTodosProps) {
  const upcoming = upcomingTripTasks(tasks, useTodayKey());
  const { place } = useTripPlace();
  const [open, setOpen] = useState(false);
  if (upcoming.length === 0) return null;

  return (
    <section
      aria-label="Trip to-dos"
      className="flex items-center gap-3 rounded-2xl border border-line/[0.08] bg-card px-4 py-3"
    >
      <div className="min-w-0 flex-1">
        <h2 className="text-[13px] font-semibold text-ink">
          {upcoming.length} trip {upcoming.length === 1 ? "to-do" : "to-dos"} ahead
        </h2>
        <p className="mt-0.5 line-clamp-2 text-[12px] text-ink-soft">
          Next: {upcoming[0].title} · {formatDay(upcoming[0].date)}
        </p>
      </div>
      <Button variant="outline" className="h-10 shrink-0 gap-1.5" onClick={() => setOpen(true)}>
        <CalendarPlus className="h-4 w-4" />
        Get alerts
      </Button>

      <CalendarAlerts
        open={open}
        onOpenChange={setOpen}
        tasks={upcoming}
        description="You get an alert 15 minutes before, or at 9 AM when there’s no time."
        fileName="trip-to-dos.ics"
        away={tripDatesAt(days, place)}
      />
    </section>
  );
}
