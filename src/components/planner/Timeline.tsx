import { useLayoutEffect, type CSSProperties, type RefObject } from "react";
import { Briefcase, Check, GraduationCap } from "lucide-react";
import { useNow } from "@/hooks/useNow";
import { DAY, inLanes, toClock, type Block, type LaneBlock } from "@/lib/dayPlan";
import { formatClock, shortDate } from "@/lib/when";
import type { WorkspaceItem } from "@/types/records";
import { PX_PER_MINUTE, type BeginDrag, type Drag } from "./useDrag";

export interface DayColumn {
  date: string;
  blocks: Block[];
}

const clock = (minutes: number) => formatClock(toClock(Math.min(minutes, DAY)));
const hourName = (minutes: number) =>
  new Date(2000, 0, 1, minutes / 60).toLocaleTimeString(undefined, { hour: "numeric" });
const minuteOf = (at: number) => new Date(at).getHours() * 60 + new Date(at).getMinutes();

function NowLine({ from, to }: { from: number; to: number }) {
  const minute = minuteOf(useNow(30_000));
  if (minute < from || minute > to) return null;
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-x-0 z-20 h-0.5 bg-danger"
      style={{ top: (minute - from) * PX_PER_MINUTE }}
    >
      <span className="absolute -top-[3px] -left-1 h-2 w-2 rounded-full bg-danger" />
    </div>
  );
}

function place({ start, end, lane, lanes }: Pick<LaneBlock, "start" | "end" | "lane" | "lanes">, from: number): CSSProperties {
  return {
    top: (start - from) * PX_PER_MINUTE + 1,
    height: Math.max(20, (end - start) * PX_PER_MINUTE - 2),
    left: `calc(${(lane / lanes) * 100}% + 2px)`,
    width: `calc(${100 / lanes}% - 4px)`,
  };
}

/** Title and times. On a short block they share a line, and in the week view only the title fits. */
function Words({ title, detail, span, narrow }: { title: string; detail: string; span: number; narrow?: boolean }) {
  return (
    <span className={`flex min-w-0 ${span < 45 ? "items-baseline gap-2" : "flex-col"}`}>
      <span className={`min-w-0 font-medium ${span < 45 ? "truncate" : span < 75 ? "line-clamp-1" : "line-clamp-3"}`}>{title}</span>
      {!(narrow && span < 45) && <span className="shrink-0 truncate text-[11px] opacity-80">{detail}</span>}
    </span>
  );
}

function TaskBlock({
  block,
  from,
  narrow,
  drag,
  onOpen,
  onBegin,
}: {
  block: LaneBlock & { item: WorkspaceItem };
  from: number;
  narrow: boolean;
  drag: Drag | null;
  onOpen: (item: WorkspaceItem) => void;
  onBegin: BeginDrag;
}) {
  const { item, start, end } = block;
  const done = item.status === "Done";
  return (
    <li
      className={`group absolute z-10 transition-opacity ${drag?.item.id === item.id ? "opacity-30" : ""}`}
      style={place(block, from)}
    >
      <button
        type="button"
        onClick={() => onOpen(item)}
        title={narrow ? `${item.title}, ${clock(start)} – ${clock(end)}` : undefined}
        onPointerDown={(e) => onBegin(e, item, { kind: "move", start })}
        onContextMenu={(e) => {
          // A long press on a phone would open the browser's menu
          if ((e.nativeEvent as globalThis.PointerEvent).pointerType === "touch") e.preventDefault();
        }}
        className={`flex h-full w-full cursor-grab items-start gap-1.5 overflow-hidden rounded-lg border-l-[3px] border-[var(--ws-accent)] bg-[color-mix(in_srgb,var(--ws-accent)_18%,var(--bg-card))] px-2 py-0.5 text-left text-[12.5px] leading-tight text-ink shadow-sm select-none [-webkit-touch-callout:none] hover:brightness-110 ${
          done ? "opacity-60" : ""
        } ${end - start >= 45 ? "pt-1.5" : ""}`}
      >
        {done && <Check className="mt-px h-3.5 w-3.5 shrink-0 text-good" aria-label="Done" />}
        <Words title={item.title} detail={end - start < 45 ? clock(start) : `${clock(start)} – ${clock(end)}`} span={end - start} narrow={narrow} />
      </button>
      {!done && (
        <div
          aria-hidden
          onPointerDown={(e) => onBegin(e, item, { kind: "resize", start })}
          className="absolute inset-x-0 -bottom-1 flex h-3 cursor-ns-resize touch-none items-center justify-center pointer-coarse:-bottom-2 pointer-coarse:h-5"
        >
          <span className="h-1 w-7 rounded-full bg-line/25 opacity-0 transition-opacity group-hover:opacity-100 pointer-coarse:opacity-100" />
        </div>
      )}
    </li>
  );
}

export function Timeline({
  days,
  from,
  to,
  today,
  drag,
  scroller,
  onOpen,
  onOpenDay,
  onBegin,
}: {
  days: DayColumn[];
  /** The hours shown, in minutes */
  from: number;
  to: number;
  today: string;
  drag: Drag | null;
  scroller: RefObject<HTMLDivElement | null>;
  onOpen: (item: WorkspaceItem) => void;
  /** Shows a header above each day when given */
  onOpenDay?: (date: string) => void;
  onBegin: BeginDrag;
}) {
  const hours = Array.from({ length: (to - from) / 60 }, (_, i) => from + i * 60);
  const narrow = days.length > 1;
  const first = days[0].date;
  const showsToday = days.some((d) => d.date === today);
  const earliest = Math.min(...days.flatMap((d) => d.blocks.map((b) => b.start)));

  // Opens on the time it is, or on the first thing that day
  useLayoutEffect(() => {
    const target = showsToday ? minuteOf(Date.now()) - 60 : Number.isFinite(earliest) ? earliest - 30 : from;
    if (scroller.current) scroller.current.scrollTop = Math.max(0, target - from) * PX_PER_MINUTE;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when other days are shown, not on every change
  }, [first, days.length]);

  return (
    <div
      ref={scroller}
      tabIndex={0}
      role="region"
      aria-label="Timeline"
      className="relative max-h-[62dvh] overflow-x-hidden overflow-y-auto rounded-2xl border border-line/[0.08] bg-card lg:max-h-[max(28rem,calc(100dvh-15rem))]"
    >
      {onOpenDay && (
        <div className="sticky top-0 z-30 flex border-b border-line/[0.08] bg-card pl-14">
          {days.map(({ date }) => (
            <button
              key={date}
              type="button"
              onClick={() => onOpenDay(date)}
              aria-current={date === today ? "date" : undefined}
              className={`min-w-0 flex-1 truncate px-1 py-2.5 text-[12px] font-medium hover:bg-line/[0.05] ${
                date === today ? "text-[var(--ws-accent)]" : "text-ink-soft"
              }`}
            >
              {shortDate(date, true)}
            </button>
          ))}
        </div>
      )}
      <div className="relative my-3 flex pl-14" style={{ height: (to - from) * PX_PER_MINUTE }}>
        <div aria-hidden className="pointer-events-none absolute inset-0">
          {[...hours, to].map((minute) => (
            <div key={minute} className="absolute inset-x-0" style={{ top: (minute - from) * PX_PER_MINUTE }}>
              <span className="absolute -top-2 left-0 w-12 text-right text-[11px] leading-4 text-ink-muted tabular-nums">
                {hourName(minute)}
              </span>
              <span className="absolute right-0 left-14 border-t border-line/[0.07]" />
            </div>
          ))}
        </div>
        {days.map(({ date, blocks }) => {
          const ghost = drag?.date === date ? drag : null;
          return (
            <div key={date} data-day={date} data-from={from} className="relative min-w-0 flex-1 border-l border-line/[0.07] first-of-type:border-l-0">
              <ul aria-label={shortDate(date, true)}>
                {inLanes(blocks).map((block) =>
                  block.item ? (
                    <TaskBlock
                      key={block.key}
                      block={{ ...block, item: block.item }}
                      from={from}
                      narrow={narrow}
                      drag={drag}
                      onOpen={onOpen}
                      onBegin={onBegin}
                    />
                  ) : (
                    <li
                      key={block.key}
                      style={place(block, from)}
                      className="absolute flex items-start gap-1.5 overflow-hidden rounded-lg bg-[repeating-linear-gradient(135deg,rgb(var(--line-rgb)/0.06)_0_6px,transparent_6px_12px)] px-2 py-1 text-[12.5px] leading-tight text-ink-soft ring-1 ring-line/[0.1] ring-inset"
                    >
                      {block.kind === "class" ? (
                        <GraduationCap className="mt-px h-3.5 w-3.5 shrink-0" aria-label="Class" />
                      ) : (
                        <Briefcase className="mt-px h-3.5 w-3.5 shrink-0" aria-label="Shift" />
                      )}
                      <Words
                        title={block.title}
                        detail={`${clock(block.start)} – ${clock(block.end)}${block.place ? `, ${block.place}` : ""}`}
                        span={block.end - block.start}
                      />
                    </li>
                  ),
                )}
              </ul>
              {date === today && <NowLine from={from} to={to} />}
              {ghost && (
                <div
                  aria-hidden
                  style={place({ start: ghost.start, end: Math.min(DAY, ghost.start + ghost.minutes), lane: 0, lanes: 1 }, from)}
                  className="pointer-events-none absolute z-30 overflow-hidden rounded-lg border-2 border-[var(--ws-accent)] bg-raised px-2 py-0.5 text-[12.5px] leading-tight text-ink shadow-lg"
                >
                  <Words
                    title={ghost.item.title}
                    detail={`${clock(ghost.start)} – ${clock(ghost.start + ghost.minutes)}`}
                    span={ghost.minutes}
                  />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
