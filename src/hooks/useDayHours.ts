import { usePersistedState } from "@/hooks/usePersistedState";
import { toMinutes, type Span } from "@/lib/dayPlan";

/** `data/day-planner.json` */
interface DayPlannerState {
  version: 1;
  updatedAt: number;
  /** "HH:MM", the hours that Fill my day uses */
  start: string;
  end: string;
}

const USUAL = { start: "08:00", end: "22:00" };

export function useDayHours() {
  const { state, settled, update } = usePersistedState<DayPlannerState>({
    fileName: "day-planner.json",
    createInitial: () => ({ version: 1, updatedAt: 0, ...USUAL }),
    isValid: (s) => s.version === 1 && typeof s.start === "string" && typeof s.end === "string",
  });
  // Two devices can each change one of them, which may leave no day at all
  const { start, end } = state.start < state.end ? state : USUAL;
  const hours: Span = { start: toMinutes(start), end: toMinutes(end) };
  return {
    settled,
    start,
    end,
    hours,
    setHours: (next: typeof USUAL) => update((prev) => ({ ...prev, ...next })),
  };
}

export type DayHours = ReturnType<typeof useDayHours>;
