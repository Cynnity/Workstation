import { useMemo } from "react";
import { useToast } from "@/components/ToastProvider";
import { usePersistedState } from "@/hooks/usePersistedState";
import { makeId } from "@/lib/id";
import { setPaycheck } from "@/lib/pay";
import { removeById } from "@/lib/removeById";
import { addShift, changeRule, dropDays, emptyShifts, holidaysOff, makeRule, moveDays, putBackDays, setDay, stopRule, type DateRange, type RuleInput } from "@/lib/shifts";
import { shortDate } from "@/lib/when";
import type { Paycheck, ShiftHours, ShiftsState } from "@/types/shifts";

type Removable = "added" | "timeOff" | "extraTime";

export function useShifts() {
  const { state, settled, update } = usePersistedState<ShiftsState>({
    fileName: "shifts.json",
    createInitial: emptyShifts,
    isValid: (s) => s.version === 1 && Array.isArray(s.rules),
  });
  const { undo, show } = useToast();

  const actions = useMemo(
    () => ({
      update,
      /** One regular shift for each weekday */
      addRules: (weekdays: number[], from: string, input: Omit<RuleInput, "weekday">) =>
        update((s) => ({
          ...s,
          rules: [...s.rules, ...weekdays.map((weekday) => makeRule(`${makeId("shift")}${weekday}`, from, { ...input, weekday }))],
        })),
      changeRule: (id: string, from: string, input: RuleInput) => {
        const newId = makeId("shift");
        update((s) => changeRule(s, id, from, input, newId));
      },
      stopRule: (id: string, from: string) =>
        update((s) => {
          const old = s.rules.find((r) => r.id === id);
          if (old) {
            show({
              key: "undo",
              message: from > old.from ? `No more of these shifts from ${shortDate(from)}` : "Regular shift deleted",
              action: {
                label: "Undo",
                run: () => update((now) => ({ ...now, rules: [...now.rules.filter((r) => r.id !== id), old] })),
              },
              durationMs: 8_000,
            });
          }
          return stopRule(s, id, from);
        }),
      setDay: (ruleId: string, date: string, hours: ShiftHours | "usual" | undefined) =>
        update((s) => setDay(s, ruleId, date, hours)),
      /** Adds a shift on one day, or changes the one with this id */
      saveAdded: (date: string, hours: ShiftHours, id = makeId("extra")) =>
        update((s) =>
          addShift(s, { ...hours, id, date, createdAt: s.added.find((a) => a.id === id)?.createdAt ?? Date.now() }),
        ),
      addTimeOff: ({ from, to }: DateRange) =>
        update((s) => ({ ...s, timeOff: [...s.timeOff, { id: makeId("off"), from, to, createdAt: Date.now() }] })),
      addExtraTime: (date: string, minutes: number) =>
        update((s) => ({ ...s, extraTime: [...s.extraTime, { id: makeId("time"), date, minutes }] })),
      remove: (list: Removable, id: string, name: string) =>
        update((s) => {
          const { removed, rest, restore } = removeById<{ id: string }>(s[list], id);
          if (removed) undo(name, () => update((now) => ({ ...now, [list]: restore(now[list]) })));
          return { ...s, [list]: rest };
        }),
      /** Several days at once, with one Undo for all of them */
      changeDays: (dates: string[], what: "drop" | "putBack" | { moveBy: number }) => {
        const count = dates.length === 1 ? "1 day" : `${dates.length} days`;
        update((s) => {
          show({
            key: "undo",
            message: what === "drop" ? `Dropped the shifts on ${count}` : what === "putBack" ? `Put back the shifts on ${count}` : `Moved the shifts on ${count}`,
            action: { label: "Undo", run: () => update((now) => ({ ...now, exceptions: s.exceptions, added: s.added })) },
            durationMs: 8_000,
          });
          if (what === "drop") return dropDays(s, dates);
          if (what === "putBack") return putBackDays(s, dates);
          return moveDays(s, dates, what.moveBy, () => makeId("extra"), Date.now());
        });
      },
      setHoliday: (id: string, off: boolean) =>
        update((s) => ({ ...s, holidays: [...holidaysOff(s).filter((h) => h !== id), ...(off ? [id] : [])] })),
      savePaycheck: (periodFrom: string, paid: Omit<Paycheck, "id">) => update((s) => setPaycheck(s, periodFrom, paid)),
    }),
    [update, undo, show],
  );

  return { state, settled, ...actions };
}

export type Shifts = ReturnType<typeof useShifts>;
