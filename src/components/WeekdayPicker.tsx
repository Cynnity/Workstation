import { LABEL } from "@/components/formStyles";
import { WEEK, weekdayName } from "@/lib/when";

/** Seven toggles, Monday first. Days are numbered like Date.getDay(): Sunday is 0. */
export function WeekdayPicker({
  value,
  onChange,
}: {
  value: number[];
  onChange: (days: number[]) => void;
}) {
  return (
    <fieldset>
      <legend className={LABEL}>Days</legend>
      <div className="grid grid-cols-7 gap-1">
        {WEEK.map((day) => {
          const on = value.includes(day);
          return (
            <button
              key={day}
              type="button"
              aria-pressed={on}
              aria-label={weekdayName(day, "long")}
              onClick={() => onChange(on ? value.filter((d) => d !== day) : [...value, day])}
              className={`h-10 rounded-lg text-[12px] font-medium transition-colors ${
                on ? "bg-[var(--ws-accent)] text-on-accent" : "bg-line/[0.05] text-ink-soft hover:text-ink"
              }`}
            >
              {weekdayName(day, "short")}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}
