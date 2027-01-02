import { useState } from "react";
import { Brain, CalendarClock, FileUp, FolderPlus, Pencil, Plus } from "lucide-react";
import { EmptyState } from "@/components/EmptyState";
import { Button } from "@/components/ui/button";
import type { Flashcards } from "@/hooks/useFlashcards";
import { examState, NEW_PER_DAY, type reviewSummary } from "@/lib/flashcardReview";
import { formatDay } from "@/lib/when";
import type { FlashcardFolder, FlashcardSet } from "@/types/flashcards";
import type { HubClass } from "@/types/hub";
import type { WorkspaceItem } from "@/types/records";
import { FolderDialog } from "./FolderDialog";
import { ImportDialog } from "./ImportDialog";
import { count, PANEL, ROUND_BUTTON, ToggleChip } from "./parts";
import { SetDialog } from "./SetDialog";

const PER_DAY = [0, 5, 10, 20, 30, 50, 100];

export function Library({
  flashcards,
  classes,
  tasks,
  today,
  due,
  folder,
  onFolder,
  onOpenSet,
  onReview,
}: {
  flashcards: Flashcards;
  classes: HubClass[];
  tasks: WorkspaceItem[];
  today: string;
  due: ReturnType<typeof reviewSummary>;
  /** Id of the only folder shown, or null for all */
  folder: string | null;
  onFolder: (id: string | null) => void;
  onOpenSet: (id: string) => void;
  onReview: () => void;
}) {
  const { sets, folders, progress } = flashcards;
  const [dialog, setDialog] = useState<"set" | "import" | "folder" | FlashcardFolder | null>(null);
  // It may have been deleted on another device
  const chosen = folders.find((f) => f.id === folder);
  const groups: { folder?: FlashcardFolder; sets: FlashcardSet[] }[] = [
    ...(chosen ? [chosen] : folders).map((f) => ({ folder: f, sets: sets.filter((s) => s.folderId === f.id) })),
    ...(chosen ? [] : [{ sets: sets.filter((s) => !folders.some((f) => f.id === s.folderId)) }]),
  ];
  const perDay = progress.newPerDay ?? NEW_PER_DAY;

  return (
    <>
      {sets.length > 0 && (
        <section className={PANEL}>
          <div className="flex items-center justify-between gap-4">
            <div className="min-w-0">
              <p className="text-[26px] leading-tight font-semibold tracking-tight text-ink tabular-nums">
                {due.total === 0 ? "All caught up" : `${count(due.total, "card")} today`}
              </p>
              <p className="mt-0.5 text-[13px] text-ink-soft">
                {due.total === 0
                  ? "Nothing to review until tomorrow."
                  : [due.due > 0 && `${due.due} to go over again`, due.fresh > 0 && `${due.fresh} new`].filter(Boolean).join(", ")}
              </p>
            </div>
            {due.total > 0 && (
              <Button variant="accent" className="h-11 px-5" onClick={onReview}>Review</Button>
            )}
          </div>
          <label className="mt-3 flex items-center gap-2 border-t border-line/[0.07] pt-3 text-[12.5px] text-ink-soft">
            New cards a day
            <select
              value={perDay}
              onChange={(e) => flashcards.setNewPerDay(Number(e.target.value))}
              className="rounded-lg border border-line/[0.09] bg-canvas px-2 py-1 text-[13px] text-ink"
            >
              {[...new Set([...PER_DAY, perDay])].sort((a, b) => a - b).map((n) => (
                <option key={n} value={n}>{n}</option>
              ))}
            </select>
          </label>
        </section>
      )}

      {(sets.length > 0 || folders.length > 0) && (
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="accent" onClick={() => setDialog("set")}><Plus /> New set</Button>
          <Button variant="outline" onClick={() => setDialog("import")}><FileUp /> Import</Button>
          <Button variant="outline" onClick={() => setDialog("folder")}><FolderPlus /> New folder</Button>
        </div>
      )}
      {(folders.length > 1 || chosen) && (
        <div role="group" aria-label="Show one folder" className="flex flex-wrap gap-1.5">
          <ToggleChip pressed={!chosen} onClick={() => onFolder(null)}>All</ToggleChip>
          {folders.map((f) => (
            <ToggleChip key={f.id} pressed={f === chosen} onClick={() => onFolder(f.id)}>{f.name}</ToggleChip>
          ))}
        </div>
      )}

      {sets.length === 0 && folders.length === 0 && (
        <section className="rounded-2xl border border-line/[0.08] bg-card">
          <EmptyState
            icon={Brain}
            title="Make your first set"
            hint="Type your cards, or import a list with a term, a tab and a definition on every line. It all works without internet."
          >
            <Button variant="accent" onClick={() => setDialog("set")}><Plus /> New set</Button>
            <Button variant="outline" onClick={() => setDialog("import")}><FileUp /> Import</Button>
          </EmptyState>
        </section>
      )}

      {groups.map(({ folder: f, sets: inside }) =>
        !f && inside.length === 0 ? null : (
          <section key={f?.id ?? "none"}>
            {(f || folders.length > 0) && (
              <div className="mb-1 flex min-h-10 items-center gap-1">
                <h2 className="min-w-0 truncate text-[14px] font-semibold text-ink">{f?.name ?? "No folder"}</h2>
                {f && (
                  <button type="button" onClick={() => setDialog(f)} aria-label={`Edit folder ${f.name}`} className={ROUND_BUTTON}>
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            )}
            {inside.length === 0 ? (
              <p className="text-[13px] text-ink-soft">Nothing in this folder yet. Pick it when you make or edit a set.</p>
            ) : (
              <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {inside.map((set) => {
                  const exam = examState(set, tasks, today);
                  const started = set.cards.filter((c) => flashcards.cardProgress.get(c.id)?.schedule).length;
                  return (
                    <li key={set.id}>
                      <button
                        type="button"
                        onClick={() => onOpenSet(set.id)}
                        className="flex h-full min-h-20 w-full flex-col justify-between gap-2 rounded-xl border border-line/[0.08] bg-card px-4 py-3 text-left hover:border-line/[0.18]"
                      >
                        <span className="line-clamp-2 text-[14.5px] font-medium break-words text-ink">{set.title}</span>
                        <span className="flex w-full items-center justify-between gap-2 text-[12px] text-ink-soft tabular-nums">
                          <span>
                            {count(set.cards.length, "card")}
                            {started > 0 && `, ${started} started`}
                          </span>
                          {exam && (
                            <span className="flex items-center gap-1 text-[var(--ws-accent)]">
                              <CalendarClock className="h-3.5 w-3.5" /> {formatDay(exam.date, today)}
                            </span>
                          )}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        ),
      )}

      {dialog === "set" && (
        <SetDialog flashcards={flashcards} set={null} startFolder={chosen?.id} onSaved={onOpenSet} onClose={() => setDialog(null)} />
      )}
      {dialog === "import" && (
        <ImportDialog flashcards={flashcards} startFolder={chosen?.id} onDone={onOpenSet} onClose={() => setDialog(null)} />
      )}
      {(dialog === "folder" || (dialog !== null && typeof dialog === "object")) && (
        <FolderDialog
          flashcards={flashcards}
          folder={typeof dialog === "object" ? dialog : null}
          classes={classes}
          onClose={() => setDialog(null)}
        />
      )}
    </>
  );
}
