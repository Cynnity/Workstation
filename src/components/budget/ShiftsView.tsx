import { useState, type FormEvent } from "react";
import { CalendarClock, Pencil, Plus, TriangleAlert } from "lucide-react";
import { EmptyState } from "@/components/EmptyState";
import { FIELD, LABEL } from "@/components/formStyles";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useNow, useTodayKey } from "@/hooks/useNow";
import type { Shifts } from "@/hooks/useShifts";
import { formatCurrency } from "@/lib/budget";
import { earnedIn, periodOf } from "@/lib/pay";
import { describeRepeat, formatHours, formatRange, hoursIn, weekOf, weeksOfMonth, type DateRange } from "@/lib/shifts";
import { shortDate } from "@/lib/when";
import type { BudgetState, MonthKey } from "@/types/budget";
import type { ShiftRule } from "@/types/shifts";
import { HolidaysCard } from "./HolidaysCard";
import { IncomeOffer } from "./IncomeOffer";
import { PaydaysCard } from "./PaydaysCard";
import { PaySettingsDialog } from "./PaySettingsDialog";
import { ShiftCalendar } from "./ShiftCalendar";
import { clockRange, ShiftDayDialog } from "./ShiftDayDialog";
import { ShiftRuleDialog } from "./ShiftRuleDialog";

const CARD = "rounded-2xl border border-line/[0.08] bg-card p-5";
const HEADING = "text-[14px] font-semibold tracking-tight text-ink";

type Open = { day: string } | { rule: ShiftRule | null } | "pay" | "off" | null;

export function ShiftsView({
  shifts,
  month,
  budget,
  onTakeIncome,
}: {
  shifts: Shifts;
  month: MonthKey;
  budget: BudgetState;
  onTakeIncome: (month: MonthKey, amount: number) => void;
}) {
  const { state } = shifts;
  const today = useTodayKey();
  const now = useNow(60_000);
  const [open, setOpen] = useState<Open>(null);
  const close = () => setOpen(null);

  const rules = state.rules
    .filter((r) => !r.until || r.until >= today)
    .sort((a, b) => ((a.weekday + 6) % 7) - ((b.weekday + 6) % 7) || a.from.localeCompare(b.from));
  const timeOff = state.timeOff.filter((t) => t.to >= today).sort((a, b) => a.from.localeCompare(b.from));
  const period = state.periods && periodOf(state.periods, today);

  const regularShifts = (
    <section className={CARD}>
      <div className="flex items-center justify-between gap-2">
        <h2 className={HEADING}>Regular shifts</h2>
        <Button variant="outline" size="sm" onClick={() => setOpen({ rule: null })}>
          <Plus className="h-3.5 w-3.5" />
          Add
        </Button>
      </div>
      {rules.length === 0 ? (
        <EmptyState icon={CalendarClock} title="No regular shifts yet" hint="Add the days you usually work, and the calendar fills itself in." />
      ) : (
        <ul className="mt-2 divide-y divide-line/[0.07]">
          {rules.map((rule) => (
            <li key={rule.id}>
              <button
                type="button"
                onClick={() => setOpen({ rule })}
                aria-label={`Change ${describeRepeat(rule)}, ${clockRange(rule)}`}
                className="flex min-h-12 w-full items-center justify-between gap-3 py-2 text-left"
              >
                <span className="min-w-0">
                  <span className="block text-[13px] font-medium text-ink">{describeRepeat(rule)}</span>
                  <span className="block text-[12px] text-ink-soft">
                    {clockRange(rule)}
                    {rule.from > today && `, from ${shortDate(rule.from)}`}
                    {rule.until && `, until ${shortDate(rule.until)}`}
                  </span>
                </span>
                <Pencil className="h-3.5 w-3.5 shrink-0 text-ink-muted" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );

  return (
    <>
      {/* The first thing to do, so it comes first until it's done */}
      {rules.length === 0 && regularShifts}

      <div className="grid gap-3 sm:grid-cols-2">
        <HoursTile title="This week" range={weekOf(today, state.weekStartsOn)} shifts={shifts} now={now} />
        {period ? (
          <HoursTile title="This pay period" range={period} shifts={shifts} now={now} />
        ) : (
          <button type="button" onClick={() => setOpen("pay")} className="rounded-2xl border border-dashed border-line/[0.14] p-4 text-left text-[12.5px] text-ink-soft hover:text-ink">
            Set up your pay period to see its hours and pay here.
          </button>
        )}
      </div>

      <IncomeOffer shifts={state} month={month} budget={budget} onTake={onTakeIncome} />

      <div className="grid gap-4 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-7">
          <ShiftCalendar shifts={shifts} month={month} onPickDay={(day) => setOpen({ day })} />

          <section className={CARD}>
            <h2 className={HEADING}>Hours by week</h2>
            <ul className="mt-2 divide-y divide-line/[0.07]">
              {weeksOfMonth(month, state.weekStartsOn).map((week) => {
                const hours = hoursIn(state, week.from, week.to, now);
                const over = state.weekLimit !== undefined && hours.total > state.weekLimit * 60;
                return (
                  <li key={week.from} className="flex flex-wrap items-center justify-between gap-x-3 py-2.5 text-[12.5px]">
                    <span className="text-ink">{formatRange(week)}</span>
                    <span className="text-ink-soft">
                      {formatHours(hours.scheduled)} scheduled, {formatHours(hours.worked)} worked
                    </span>
                    {over && (
                      <span className="flex basis-full items-center gap-1.5 pt-1 text-danger">
                        <TriangleAlert className="h-3.5 w-3.5 shrink-0" />
                        {formatHours(hours.total)} in all, over your limit of {formatHours(state.weekLimit! * 60)}
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        </div>

        <div className="space-y-4 lg:col-span-5">
          {rules.length > 0 && regularShifts}

          <PaydaysCard shifts={shifts} month={month} onSetUp={() => setOpen("pay")} />

          <section className={CARD}>
            <div className="flex items-center justify-between gap-2">
              <h2 className={HEADING}>Time off</h2>
              <Button variant="outline" size="sm" onClick={() => setOpen("off")}>
                <Plus className="h-3.5 w-3.5" />
                Add
              </Button>
            </div>
            {timeOff.length === 0 ? (
              <p className="mt-3 text-[12.5px] text-ink-soft">Shifts on days off are taken out of your hours and pay.</p>
            ) : (
              <ul className="mt-2 divide-y divide-line/[0.07]">
                {timeOff.map((off) => (
                  <li key={off.id} className="flex items-center justify-between gap-3 py-2 text-[13px] text-ink">
                    {formatRange(off)}
                    <Button variant="ghost" size="sm" className="text-danger" aria-label={`Remove time off, ${formatRange(off)}`} onClick={() => shifts.remove("timeOff", off.id, "Time off")}>
                      Remove
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <HolidaysCard shifts={shifts} />
        </div>
      </div>

      {open === "pay" && <PaySettingsDialog shifts={shifts} onClose={close} />}
      {open === "off" && <TimeOffDialog today={today} onSave={shifts.addTimeOff} onClose={close} />}
      {open && typeof open === "object" && "day" in open && <ShiftDayDialog date={open.day} shifts={shifts} onClose={close} />}
      {open && typeof open === "object" && "rule" in open && <ShiftRuleDialog rule={open.rule} shifts={shifts} onClose={close} />}
    </>
  );
}

function HoursTile({ title, range, shifts, now }: { title: string; range: DateRange; shifts: Shifts; now: number }) {
  const hours = hoursIn(shifts.state, range.from, range.to, now);
  const earned = earnedIn(shifts.state, range, now);
  return (
    <section className="rounded-2xl border border-line/[0.08] bg-card p-4">
      <div className="flex flex-wrap justify-between gap-x-2 text-[12px]">
        <h2 className="font-medium text-ink">{title}</h2>
        <span className="text-ink-soft">{formatRange(range)}</span>
      </div>
      <div className="mt-1 text-[22px] font-semibold tracking-tight text-ink">{formatHours(hours.scheduled)}</div>
      <p className="text-[12px] text-ink-soft">
        scheduled, {formatHours(hours.worked)} worked so far
        {hours.extra > 0 && ` with ${formatHours(hours.extra)} extra`}
      </p>
      {earned && (
        <p className="mt-2 text-[12.5px] text-ink">
          <span className="font-medium">{formatCurrency(earned.amount, true)}</span> earned so far,{" "}
          {earned.beforeTaxes ? "before taxes" : "take-home estimate"}
        </p>
      )}
    </section>
  );
}

function TimeOffDialog({ today, onSave, onClose }: { today: string; onSave: (range: DateRange) => void; onClose: () => void }) {
  const [from, setFrom] = useState(today);
  const [to, setTo] = useState(today);

  function save(e: FormEvent) {
    e.preventDefault();
    if (!from || !to || to < from) return;
    onSave({ from, to });
    onClose();
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Add time off</DialogTitle>
          <DialogDescription className="text-ink-soft">Your regular shifts come back by themselves afterwards.</DialogDescription>
        </DialogHeader>
        <form className="space-y-3" onSubmit={save}>
          <div className="grid grid-cols-2 gap-2.5">
            <label className="block min-w-0">
              <span className={LABEL}>First day off</span>
              <input
                type="date"
                required
                value={from}
                onChange={(e) => {
                  setFrom(e.target.value);
                  if (to < e.target.value) setTo(e.target.value);
                }}
                className={FIELD}
              />
            </label>
            <label className="block min-w-0">
              <span className={LABEL}>Last day off</span>
              <input type="date" required min={from} value={to} onChange={(e) => setTo(e.target.value)} className={FIELD} />
            </label>
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="ghost" onClick={onClose}>
              Cancel
            </Button>
            <Button variant="accent" type="submit">
              Add
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
