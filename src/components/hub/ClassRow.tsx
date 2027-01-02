import { ExternalLink, NotebookPen } from "lucide-react";
import { classStatus } from "@/lib/hub";
import { formatClock } from "@/lib/when";
import type { HubClass } from "@/types/hub";

const soon = (minutes: number) =>
  minutes < 60 ? `in ${minutes} min` : `in ${Math.floor(minutes / 60)} h${minutes % 60 ? ` ${minutes % 60} min` : ""}`;

/** One of today's classes, with how long until it starts. */
export function ClassRow({ item, now, onNotebook }: { item: HubClass; now: number; onNotebook: (classId: string) => void }) {
  const status = classStatus(item, new Date(now));
  return (
    <li className="flex min-h-12 items-center gap-3">
      <span
        aria-hidden
        className={`h-9 w-1 shrink-0 rounded-full ${status.phase === "now" ? "bg-[var(--ws-accent)]" : "bg-line/[0.14]"}`}
      />
      <span className="min-w-0 flex-1">
        <span className={`block truncate text-[14px] font-medium ${status.phase === "over" ? "text-ink-muted" : "text-ink"}`}>
          {item.name}
        </span>
        <span className="block truncate text-[12px] text-ink-soft">
          {formatClock(item.start)} to {formatClock(item.end)}
          {item.place && ` · ${item.place}`}
        </span>
      </span>
      <span className={`shrink-0 text-[12px] ${status.phase === "now" ? "font-medium text-[var(--ws-accent)]" : "text-ink-muted"}`}>
        {status.phase === "later" ? soon(status.minutes) : status.phase === "now" ? "Now" : "Over"}
      </span>
      <button
        type="button"
        onClick={() => onNotebook(item.id)}
        aria-label={`Notebook for ${item.name}`}
        title="Notebook"
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-ink-soft hover:bg-line/[0.06] hover:text-ink"
      >
        <NotebookPen className="h-4 w-4" />
      </button>
      {item.url && (
        <a
          href={item.url}
          target="_blank"
          rel="noreferrer"
          aria-label={`Open ${item.name}`}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-ink-soft hover:bg-line/[0.06] hover:text-ink"
        >
          <ExternalLink className="h-4 w-4" />
        </a>
      )}
    </li>
  );
}
