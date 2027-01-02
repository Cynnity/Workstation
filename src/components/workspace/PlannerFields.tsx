import { useState } from "react";
import { lengthOptions } from "@/components/planner/planner";
import { Button } from "@/components/ui/button";
import { classFor, formatLength, isDeadline, lengthOf } from "@/lib/dayPlan";
import { schoolClock } from "@/lib/dueTime";
import { requestNotifications } from "@/lib/notify";
import { REPEAT_LABELS } from "@/lib/recurrence";
import { REMINDER_OPTIONS } from "@/lib/reminders";
import { dateAndTime } from "@/lib/when";
import type { HubClass } from "@/types/hub";
import type { RepeatRule, WorkspaceItem } from "@/types/records";

const FIELD =
  "w-full rounded-md border border-line/[0.08] bg-canvas px-2 py-1 text-[11px] text-ink focus:border-line/[0.2] focus:outline-none disabled:opacity-50";
const LABEL =
  "text-[11px] font-medium tracking-wider text-ink-muted uppercase";

interface PlannerFieldsProps {
  item: WorkspaceItem;
  classes: HubClass[];
  onChange: (patch: Partial<WorkspaceItem>) => void;
}

/** Time, reminder, repeat rule and plan of a planner task. */
export function PlannerFields({ item, classes, onChange }: PlannerFieldsProps) {
  const [blocked, setBlocked] = useState(false);
  const there = schoolClock(item);
  const start = item.time ?? (isDeadline(item) ? undefined : item.plannedAt);
  const hasReminder = start && item.remindBefore !== undefined;
  const schoolwork = classes.length > 0 && (item.tag === "School" || isDeadline(item));
  const course = classFor(item, classes);

  return (
    <>
      <label className="space-y-1">
        <span className={LABEL}>Time</span>
        <input
          type="time"
          value={item.time ?? ""}
          onChange={(e) => onChange({ time: e.target.value || undefined })}
          className={`${FIELD} font-mono`}
        />
      </label>
      <label className="space-y-1">
        <span className={LABEL}>Repeat</span>
        <select
          value={item.repeat ?? ""}
          onChange={(e) =>
            onChange({ repeat: (e.target.value || undefined) as RepeatRule })
          }
          className={FIELD}
        >
          <option value="">Never</option>
          {Object.entries(REPEAT_LABELS).map(([rule, label]) => (
            <option key={rule} value={rule}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <label className={`space-y-1 ${schoolwork ? "" : "col-span-2"}`}>
        <span className={LABEL}>Length</span>
        <select
          value={lengthOf(item)}
          onChange={(e) => onChange({ minutes: Number(e.target.value) })}
          className={FIELD}
        >
          {lengthOptions(lengthOf(item)).map((m) => (
            <option key={m} value={m}>
              {formatLength(m)}
            </option>
          ))}
        </select>
      </label>
      {schoolwork && (
        <label className="space-y-1">
          <span className={LABEL}>Class</span>
          <select
            value={course?.id ?? ""}
            onChange={(e) => onChange({ classId: e.target.value })}
            className={FIELD}
          >
            {!course && <option value="">Pick a class</option>}
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
      )}
      <label className="col-span-2 space-y-1">
        <span className={LABEL}>Reminder</span>
        <select
          value={item.remindBefore ?? ""}
          disabled={!start}
          onChange={(e) => {
            const remindBefore =
              e.target.value === "" ? undefined : Number(e.target.value);
            onChange({ remindBefore });
            if (remindBefore !== undefined) {
              void requestNotifications().then((ok) => setBlocked(!ok));
            }
          }}
          className={FIELD}
        >
          <option value="">{start ? "None" : "Set a time first"}</option>
          {REMINDER_OPTIONS.map((o) => (
            <option key={o.minutes} value={o.minutes}>
              {o.label}
            </option>
          ))}
        </select>
      </label>
      {item.plannedAt && (
        <p className="col-span-2 flex items-center justify-between gap-2 text-[12px] text-ink-soft">
          Planned for {dateAndTime(item.plannedAt)}
          <Button variant="ghost" size="sm" onClick={() => onChange({ plannedAt: undefined })}>
            Clear
          </Button>
        </p>
      )}
      {there && <p className="col-span-2 text-[12px] text-ink-soft">Due {there}, shown in your local time.</p>}
      {(hasReminder || item.repeat) && (
        <p className="col-span-2 text-[11px] leading-relaxed text-ink-muted">
          {hasReminder &&
            (blocked
              ? "Notifications are off, so this only shows inside the app. "
              : "Reminders appear while Workstation is open. ")}
          {item.repeat && "Marking this Done adds the next one."}
        </p>
      )}
    </>
  );
}
