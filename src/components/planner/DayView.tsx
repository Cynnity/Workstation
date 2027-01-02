import { useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronLeft, ChevronRight, Clock, ListTodo, Plus, Settings2, Sparkles } from "lucide-react";
import { EmptyState } from "@/components/EmptyState";
import { PANEL, ToggleChip } from "@/components/flashcards/parts";
import { useToast } from "@/components/ToastProvider";
import { Button } from "@/components/ui/button";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { useTodayKey } from "@/hooks/useNow";
import {
  afterDue,
  blocksOn,
  changeBack,
  dueOn,
  fillDay,
  findTime,
  formatLength,
  leftovers,
  lengthOf,
  planPatch,
  runLate,
  slotOf,
  toClock,
  visibleHours,
  waitingTasks,
  waitPatch,
  type Placed,
} from "@/lib/dayPlan";
import { weekOf } from "@/lib/shifts";
import { daysBetween, formatClock, formatDay, shiftDateKey, shortDate } from "@/lib/when";
import type { WorkspaceItem } from "@/types/records";
import { FillDialog, HoursDialog, LateDialog } from "./DayDialogs";
import { PlanDialog } from "./PlanDialog";
import { dueText, type Change, type DayContext } from "./planner";
import { Timeline } from "./Timeline";
import { useDrag, type BeginDrag } from "./useDrag";

const nowMinute = () => new Date().getHours() * 60 + new Date().getMinutes();
const SHORT_LIST = 12;
const ICON_BUTTON = "flex h-9 w-9 items-center justify-center rounded-lg text-ink-soft hover:bg-line/[0.07] hover:text-ink pointer-coarse:h-10 pointer-coarse:w-10";

type Popup =
  | { kind: "plan"; id: string; date: string; start: number | null }
  | { kind: "fill"; placed: Placed[]; noRoom: WorkspaceItem[] }
  | { kind: "late" }
  | { kind: "hours" };

interface DayViewProps extends DayContext {
  tasks: WorkspaceItem[];
  onUpdateItem: (id: string, patch: Partial<WorkspaceItem>) => void;
  onOpenNote: (item: WorkspaceItem) => void;
  onNewTask: (date: string) => void;
}

export function DayView({ tasks, classes, shifts, dayHours, onStudy, onWorkout, onUpdateItem, onOpenNote, onNewTask }: DayViewProps) {
  const today = useTodayKey();
  const { show, hide } = useToast();
  const wide = useMediaQuery("(min-width: 1024px)");
  // Without a picked day it follows today past midnight
  const [picked, setPicked] = useState<string | null>(null);
  const [week, setWeek] = useState(false);
  const [popup, setPopupState] = useState<Popup | null>(null);
  const [showAll, setShowAll] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);

  function setPopup(next: Popup) {
    // The Undo message would cover the buttons of the pop-up
    hide("undo");
    setPopupState(next);
  }

  const date = picked ?? today;
  const showWeek = week && wide;
  const sources = useMemo(() => ({ tasks, classes, shifts }), [tasks, classes, shifts]);
  const first = showWeek ? weekOf(date, shifts.weekStartsOn).from : date;
  const days = useMemo(
    () =>
      Array.from({ length: showWeek ? 7 : 1 }, (_, i) => shiftDateKey(first, i)).map((day) => ({
        date: day,
        blocks: blocksOn(day, sources),
      })),
    [first, showWeek, sources],
  );
  const { from, to } = visibleHours(days.flatMap((d) => d.blocks), dayHours.hours);
  const waiting = waitingTasks(tasks, today > date ? today : date);
  const unfinished = leftovers(tasks, today);
  const due = showWeek ? [] : dueOn(tasks, date);
  const toMove = tasks.some((t) => slotOf(t)?.date === today && t.status !== "Done");
  const dayName = formatDay(date, today);

  const fixedOn = (day: string) => blocksOn(day, sources).filter((b) => b.kind !== "task");
  const planning = (day: string) => ({ day, today, now: nowMinute(), busy: blocksOn(day, sources), hours: dayHours.hours });

  /** Saves changes and offers to take them back. */
  function apply(changes: Change[], message: string, detail?: string) {
    for (const { item, patch } of changes) onUpdateItem(item.id, patch);
    show({
      key: "undo",
      message,
      detail,
      durationMs: 8_000,
      action: {
        label: "Undo",
        run: () => changes.forEach(({ item, patch }) => onUpdateItem(item.id, changeBack(item, patch))),
      },
    });
  }
  function move(item: WorkspaceItem, day: string, start: number) {
    const late = afterDue(item, day, start) ? "That's after it's due." : undefined;
    apply([{ item, patch: planPatch(item, day, start) }], `${item.title}: ${formatDay(day, today)}, ${formatClock(toClock(start))}`, late);
  }

  const { drag, begin, wasDragged } = useDrag(scroller, ({ kind, item, date: day, start, minutes }) => {
    if (kind === "resize") {
      if (minutes !== lengthOf(item)) apply([{ item, patch: { minutes } }], `${item.title}: ${formatLength(minutes)}`);
      return;
    }
    const slot = slotOf(item);
    if (slot?.date !== day || slot.start !== start) move(item, day, start);
  });

  const suggest = (item: WorkspaceItem, day: string) =>
    setPopup({ kind: "plan", id: item.id, date: day, start: findTime(item, planning(day)) });
  /** Opens on the time it has, or on the first one that is free */
  const openPlan = (item: WorkspaceItem) => {
    if (wasDragged()) return;
    const slot = slotOf(item);
    if (slot) setPopup({ kind: "plan", id: item.id, date: slot.date, start: slot.start });
    else suggest(item, date < today ? today : date);
  };
  const openTask = popup?.kind === "plan" ? tasks.find((t) => t.id === popup.id) : undefined;
  const close = () => setPopupState(null);

  function late(by: number) {
    close();
    const { moved, stuck } = runLate({ tasks, day: today, now: nowMinute(), by, fixed: fixedOn(today) });
    const noRoom = stuck.length > 0 ? `No room left for ${stuck.map((i) => i.title).join(", ")}.` : undefined;
    if (moved.length === 0) {
      show({ key: "undo", message: noRoom ?? "Nothing left to move today", durationMs: 6_000 });
      return;
    }
    apply(
      moved.map(({ item, start }) => ({ item, patch: planPatch(item, today, start) })),
      moved.length === 1 ? "1 task moved" : `${moved.length} tasks moved`,
      noRoom,
    );
  }
  function moveToToday(item: WorkspaceItem) {
    const start = findTime(item, planning(today));
    if (start === null) show({ key: "undo", message: "No open time left today", detail: "Pick another day for it.", durationMs: 6_000 });
    else move(item, today, start);
  }

  const step = showWeek ? 7 : 1;
  const title = showWeek
    ? `${shortDate(first)} – ${shortDate(shiftDateKey(first, 6))}`
    : Math.abs(daysBetween(today, date)) < 7 && date >= shiftDateKey(today, -1)
      ? `${dayName}, ${shortDate(date)}`
      : shortDate(date, true);

  return (
    <div className="space-y-4">
      {unfinished.length > 0 && (
        <Unfinished
          items={unfinished}
          today={today}
          onToday={moveToToday}
          onOther={(item) => suggest(item, shiftDateKey(today, 1))}
          onWait={(items) =>
            apply(
              items.flatMap((item) => {
                const patch = waitPatch(item, today);
                return patch ? [{ item, patch }] : [];
              }),
              "Back on the waiting list",
            )
          }
          onDone={(item) => apply([{ item, patch: { status: "Done" } }], `${item.title} is done`)}
        />
      )}

      <div className="flex flex-wrap items-center gap-x-2 gap-y-3">
        <div className="flex min-w-0 items-center gap-0.5 max-sm:w-full">
          <button type="button" aria-label={showWeek ? "Week before" : "Day before"} className={ICON_BUTTON} onClick={() => setPicked(shiftDateKey(date, -step))}>
            <ChevronLeft className="h-4.5 w-4.5" />
          </button>
          <h2 aria-live="polite" className="min-w-0 truncate px-1 text-[15px] font-semibold text-ink">
            {title}
          </h2>
          <button type="button" aria-label={showWeek ? "Next week" : "Next day"} className={ICON_BUTTON} onClick={() => setPicked(shiftDateKey(date, step))}>
            <ChevronRight className="h-4.5 w-4.5" />
          </button>
          {date !== today && (
            <Button variant="ghost" size="sm" onClick={() => setPicked(null)}>
              Today
            </Button>
          )}
          <Button variant="outline" size="sm" className="ml-auto h-9 sm:hidden" onClick={() => onNewTask(date)}>
            <Plus className="h-3.5 w-3.5" />
            New
          </Button>
        </div>
        {wide && (
          <div className="flex gap-1">
            <ToggleChip pressed={!week} onClick={() => setWeek(false)}>
              Day
            </ToggleChip>
            <ToggleChip pressed={week} onClick={() => setWeek(true)}>
              Week
            </ToggleChip>
          </div>
        )}
        <div className="flex flex-1 items-center gap-2 sm:justify-end">
          {!showWeek && date >= today && waiting.length > 0 && (
            <Button
              variant="accent"
              size="sm"
              className="h-9 max-sm:flex-1"
              onClick={() => setPopup({ kind: "fill", ...fillDay({ ...planning(date), tasks: waiting }) })}
            >
              <Sparkles className="h-3.5 w-3.5" />
              Fill my day
            </Button>
          )}
          {toMove && (showWeek || date === today) && (
            <Button variant="outline" size="sm" className="h-9 max-sm:flex-1" onClick={() => setPopup({ kind: "late" })}>
              <Clock className="h-3.5 w-3.5" />
              Running late
            </Button>
          )}
          <Button variant="outline" size="sm" className="h-9 max-sm:hidden" onClick={() => onNewTask(date)}>
            <Plus className="h-3.5 w-3.5" />
            New task
          </Button>
          <button type="button" aria-label="Day hours" title="Day hours" className={`${ICON_BUTTON} max-sm:ml-auto`} onClick={() => setPopup({ kind: "hours" })}>
            <Settings2 className="h-4 w-4" />
          </button>
        </div>
      </div>

      {due.length > 0 && (
        <p className="flex flex-wrap items-center gap-1.5 text-[12.5px] text-ink-soft">
          {date === today ? "Also for today:" : "Also that day:"}
          {due.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => openPlan(item)}
              className="max-w-full truncate rounded-full border border-line/[0.1] bg-line/[0.03] px-2.5 py-1 text-ink hover:bg-line/[0.07] pointer-coarse:py-2"
            >
              {item.title}
              {item.time && <span className="text-ink-soft"> {formatClock(item.time)}</span>}
            </button>
          ))}
        </p>
      )}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_17rem] lg:items-start">
        <Timeline
          days={days}
          from={from}
          to={to}
          today={today}
          drag={drag}
          scroller={scroller}
          onOpen={openPlan}
          onOpenDay={
            showWeek
              ? (day) => {
                  setPicked(day);
                  setWeek(false);
                }
              : undefined
          }
          onBegin={begin}
        />
        <section className={PANEL}>
          <h3 className="text-[14px] font-semibold text-ink">Waiting for a time</h3>
          {waiting.length === 0 ? (
            <EmptyState icon={ListTodo} title="Nothing is waiting" hint="Tasks without a time show up here." />
          ) : (
            <>
              <p className="mt-0.5 text-[12px] text-ink-soft">{wide ? "Drag one to a time, or click it." : "Tap one to pick a time."}</p>
              <ul className="-mx-2 mt-2">
                {(showAll ? waiting : waiting.slice(0, SHORT_LIST)).map((item) => (
                  <WaitingRow key={item.id} item={item} today={today} onOpen={() => openPlan(item)} onBegin={begin} />
                ))}
              </ul>
              {waiting.length > SHORT_LIST && (
                <Button variant="ghost" size="sm" className="mt-1 w-full" onClick={() => setShowAll(!showAll)}>
                  {showAll ? "Show fewer" : `Show all ${waiting.length}`}
                </Button>
              )}
            </>
          )}
        </section>
      </div>

      {drag && !drag.date &&
        createPortal(
          <div
            aria-hidden
            style={{ left: drag.x + 10, top: drag.y + 8 }}
            className="pointer-events-none fixed z-[60] max-w-56 truncate rounded-lg border-2 border-[var(--ws-accent)] bg-raised px-2.5 py-1.5 text-[12.5px] font-medium text-ink shadow-lg"
          >
            {drag.item.title}
          </div>,
          document.body,
        )}

      {popup?.kind === "plan" && openTask && (
        <PlanDialog
          key={openTask.id}
          item={openTask}
          today={today}
          initial={popup}
          classes={classes}
          fixedOn={fixedOn}
          onSave={(patch) => onUpdateItem(openTask.id, patch)}
          onStudy={onStudy}
          onWorkout={onWorkout}
          onOpenNote={() => onOpenNote(openTask)}
          onClose={close}
        />
      )}
      {popup?.kind === "fill" && (
        <FillDialog
          placed={popup.placed}
          noRoom={popup.noRoom}
          date={date}
          today={today}
          onClose={close}
          onAccept={(chosen) => {
            close();
            apply(
              chosen.map(({ item, start }) => ({ item, patch: planPatch(item, date, start) })),
              chosen.length === 1 ? "1 task planned" : `${chosen.length} tasks planned`,
            );
          }}
        />
      )}
      {popup?.kind === "late" && <LateDialog onMove={late} onClose={close} />}
      {popup?.kind === "hours" && <HoursDialog dayHours={dayHours} onClose={close} />}
    </div>
  );
}

function WaitingRow({ item, today, onOpen, onBegin }: { item: WorkspaceItem; today: string; onOpen: () => void; onBegin: BeginDrag }) {
  return (
    <li>
      <button
        type="button"
        onClick={onOpen}
        onPointerDown={(e) => onBegin(e, item)}
        onContextMenu={(e) => {
          if ((e.nativeEvent as globalThis.PointerEvent).pointerType === "touch") e.preventDefault();
        }}
        className="flex w-full cursor-grab items-start gap-2 rounded-lg px-2 py-2 text-left select-none [-webkit-touch-callout:none] hover:bg-line/[0.05]"
      >
        <span className="min-w-0 flex-1">
          <span className="line-clamp-2 text-[13px] text-ink">{item.title || "Untitled task"}</span>
          <span className={`block text-[11.5px] ${item.date < today ? "text-danger" : "text-ink-soft"}`}>{dueText(item, today)}</span>
        </span>
        <span className="shrink-0 pt-0.5 text-[11.5px] text-ink-soft">{formatLength(lengthOf(item))}</span>
      </button>
    </li>
  );
}

function Unfinished({
  items,
  today,
  onToday,
  onOther,
  onWait,
  onDone,
}: {
  items: WorkspaceItem[];
  today: string;
  onToday: (item: WorkspaceItem) => void;
  onOther: (item: WorkspaceItem) => void;
  onWait: (items: WorkspaceItem[]) => void;
  onDone: (item: WorkspaceItem) => void;
}) {
  const [showAll, setShowAll] = useState(false);
  const canWait = items.filter((i) => waitPatch(i, today));
  return (
    <section className={PANEL} aria-label="Unfinished tasks">
      <h2 className="text-[14px] font-semibold text-ink">
        {items.length === 1 ? "1 task wasn't finished" : `${items.length} tasks weren't finished`}
      </h2>
      <p className="mt-0.5 text-[12px] text-ink-soft">When do you want to do {items.length === 1 ? "it" : "them"}?</p>
      <ul className="mt-2 divide-y divide-line/[0.07]">
        {(showAll ? items : items.slice(0, 3)).map((item) => (
          <li key={item.id} className="flex flex-wrap items-center gap-x-3 gap-y-1.5 py-2.5">
            <span className="min-w-0 flex-1 basis-40">
              <span className="block text-[13.5px] break-words text-ink">{item.title}</span>
              <span className="block text-[12px] text-ink-soft">{formatDay(slotOf(item)!.date, today)}</span>
            </span>
            <span className="flex flex-wrap gap-1.5">
              <Button variant="outline" size="sm" className="max-sm:px-2 pointer-coarse:h-10" onClick={() => onToday(item)}>
                Today
              </Button>
              <Button variant="outline" size="sm" className="max-sm:px-2 pointer-coarse:h-10" onClick={() => onOther(item)}>
                Another day
              </Button>
              {waitPatch(item, today) && (
                <Button variant="outline" size="sm" className="max-sm:px-2 pointer-coarse:h-10" onClick={() => onWait([item])}>
                  Waiting list
                </Button>
              )}
              <Button variant="outline" size="sm" className="max-sm:px-2 pointer-coarse:h-10" onClick={() => onDone(item)}>
                Done
              </Button>
            </span>
          </li>
        ))}
      </ul>
      {items.length > 3 && (
        <div className="flex flex-wrap gap-1">
          <Button variant="ghost" size="sm" onClick={() => setShowAll(!showAll)}>
            {showAll ? "Show fewer" : `Show all ${items.length}`}
          </Button>
          {canWait.length > 3 && (
            <Button variant="ghost" size="sm" onClick={() => onWait(canWait)}>
              Put {canWait.length} on the waiting list
            </Button>
          )}
        </div>
      )}
    </section>
  );
}
