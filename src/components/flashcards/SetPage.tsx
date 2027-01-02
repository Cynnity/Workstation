import { useState, type ComponentType } from "react";
import { ArrowLeft, CalendarClock, Download, FileUp, GraduationCap, Layers2, ListChecks, Pencil, Plus, Puzzle, Repeat2 } from "lucide-react";
import { useConfirm } from "@/components/ConfirmDialog";
import { EmptyState } from "@/components/EmptyState";
import { FIELD } from "@/components/formStyles";
import { Button } from "@/components/ui/button";
import type { Flashcards } from "@/hooks/useFlashcards";
import { plain } from "@/lib/cards";
import { shareOrDownload } from "@/lib/download";
import { examPlan, reviewSummary } from "@/lib/flashcardReview";
import { exportCards } from "@/lib/flashcards";
import { askable, matchTiles } from "@/lib/flashcardStudy";
import { formatDay } from "@/lib/when";
import type { Flashcard, FlashcardSet } from "@/types/flashcards";
import type { WorkspaceItem } from "@/types/records";
import { CardDialog } from "./CardDialog";
import { ExamDialog } from "./ExamDialog";
import { ImportDialog } from "./ImportDialog";
import { count, PANEL, ROUND_BUTTON, SpeakButton, StarButton, ToggleChip } from "./parts";
import { SetDialog } from "./SetDialog";

export type Mode = "flip" | "learn" | "test" | "match" | "review";

/** Longer lists are only drawn in full when asked */
const SHOWN = 100;

export function SetPage({
  flashcards,
  set,
  tasks,
  today,
  pictures,
  starredOnly,
  onStarredOnly,
  onStudy,
  onOpenSet,
  onBack,
}: {
  flashcards: Flashcards;
  set: FlashcardSet;
  tasks: WorkspaceItem[];
  today: string;
  pictures: Record<string, string>;
  starredOnly: boolean;
  onStarredOnly: (only: boolean) => void;
  onStudy: (mode: Mode) => void;
  onOpenSet: (id: string) => void;
  onBack: () => void;
}) {
  const confirm = useConfirm();
  const [dialog, setDialog] = useState<"edit" | "import" | "exam" | "add" | Flashcard | null>(null);
  const [query, setQuery] = useState("");
  const [all, setAll] = useState(false);

  const progressOf = (card: Flashcard) => flashcards.cardProgress.get(card.id);
  const starred = set.cards.filter((c) => progressOf(c)?.starred);
  const cards = starredOnly ? starred : set.cards;
  const writable = askable(cards).length;
  const canMatch = matchTiles(cards).length >= 4;
  const due = reviewSummary([set], flashcards.progress, tasks, today, set.id);
  const plan = examPlan(set, flashcards.progress, tasks, today);
  const known = cards.filter((c) => progressOf(c)?.known).length;
  const learned = cards.filter((c) => progressOf(c)?.learn === 2).length;
  const found = cards.filter((c) => plain(`${c.term} ${c.definition}`).includes(plain(query.trim())));
  const shown = all ? found : found.slice(0, SHOWN);

  const modes: { mode: Mode; label: string; hint: string; icon: ComponentType<{ className?: string }>; off: boolean }[] = [
    { mode: "flip", label: "Flashcards", hint: known > 0 ? `${known} known` : "Turn them over", icon: Layers2, off: cards.length === 0 },
    { mode: "learn", label: "Learn", hint: learned > 0 ? `${learned} learned` : "Choose, then type", icon: GraduationCap, off: writable === 0 },
    { mode: "test", label: "Test", hint: "Get a grade", icon: ListChecks, off: writable === 0 },
    { mode: "match", label: "Match", hint: "Beat your time", icon: Puzzle, off: !canMatch },
    { mode: "review", label: "Review", hint: due.total > 0 ? `${due.total} today` : "Done for today", icon: Repeat2, off: due.total === 0 },
  ];

  async function remove() {
    const ok = await confirm({
      title: `Delete “${set.title}”?`,
      description: `Its ${count(set.cards.length, "card")} and what you know about them are deleted on all your devices. This can’t be undone.`,
      confirmLabel: "Delete set",
    });
    if (!ok) return;
    flashcards.removeSet(set);
    onBack();
  }

  return (
    <>
      <div className="flex items-center gap-1">
        <button type="button" onClick={onBack} aria-label="Back to all sets" className={`${ROUND_BUTTON} -ml-2`}>
          <ArrowLeft className="h-5 w-5" />
        </button>
        <div className="min-w-0 flex-1">
          <h2 className="text-[18px] leading-snug font-semibold tracking-tight break-words text-ink">{set.title}</h2>
          <p className="text-[12.5px] text-ink-soft">
            {count(set.cards.length, "card")}
            {set.reviewOff && ", not in your daily review"}
          </p>
        </div>
        <button type="button" onClick={() => setDialog("edit")} aria-label="Edit set" title="Edit set" className={ROUND_BUTTON}>
          <Pencil className="h-4 w-4" />
        </button>
      </div>

      {set.cards.length === 0 ? (
        <section className="rounded-2xl border border-line/[0.08] bg-card">
          <EmptyState icon={Layers2} title="No cards yet" hint="Add them one by one, or import a whole list.">
            <Button variant="accent" onClick={() => setDialog("add")}><Plus /> Add cards</Button>
            <Button variant="outline" onClick={() => setDialog("import")}><FileUp /> Import</Button>
          </EmptyState>
        </section>
      ) : (
        <>
          {(starred.length > 0 || starredOnly) && (
            <div role="group" aria-label="Which cards to study" className="flex gap-1.5">
              <ToggleChip pressed={!starredOnly} onClick={() => onStarredOnly(false)}>All {set.cards.length}</ToggleChip>
              <ToggleChip pressed={starredOnly} onClick={() => onStarredOnly(true)}>Starred {starred.length}</ToggleChip>
            </div>
          )}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
            {modes.map(({ mode, label, hint, icon: Icon, off }) => (
              <button
                key={mode}
                type="button"
                disabled={off}
                onClick={() => onStudy(mode)}
                className="flex min-h-16 items-center gap-3 rounded-xl border border-line/[0.08] bg-card px-3.5 py-3 text-left enabled:hover:border-line/[0.18] disabled:opacity-50 last:col-span-2 sm:flex-col sm:items-start sm:last:col-span-1"
              >
                <Icon className="h-5 w-5 shrink-0 text-[var(--ws-accent)]" />
                <span className="min-w-0">
                  <span className="block text-[14px] font-medium text-ink">{label}</span>
                  <span className="block truncate text-[12px] text-ink-soft">{hint}</span>
                </span>
              </button>
            ))}
          </div>

          <section className={`${PANEL} flex items-center justify-between gap-3`}>
            <div className="min-w-0">
              <h3 className="flex items-center gap-2 text-[14px] font-semibold text-ink">
                <CalendarClock className="h-4 w-4 shrink-0 text-[var(--ws-accent)]" />
                {plan ? `Exam ${plan.daysLeft === 0 ? "today" : plan.daysLeft === 1 ? "tomorrow" : `in ${plan.daysLeft} days`}` : "Got an exam?"}
              </h3>
              <p className="mt-0.5 text-[12.5px] text-ink-soft">
                {!plan
                  ? "Spread these cards over the days you have left."
                  : plan.toCover === 0
                    ? "You’ve been through every card. Keep up the daily review."
                    : `${count(plan.perDay, "new card")} a day, all seen ${plan.doneBy === today ? "today" : `by ${formatDay(plan.doneBy, today)}`}.`}
              </p>
            </div>
            <Button variant="outline" onClick={() => setDialog("exam")}>{plan ? "Change" : "Set a date"}</Button>
          </section>

          <section className={PANEL}>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="mr-auto text-[14px] font-semibold text-ink">Cards</h3>
              <Button size="sm" variant="outline" onClick={() => setDialog("add")}><Plus /> Add</Button>
              <Button size="sm" variant="outline" onClick={() => setDialog("import")}><FileUp /> Import</Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => void shareOrDownload(`${set.title.replace(/[\\/:*?"<>|]+/g, " ").trim() || "flashcards"}.txt`, exportCards(set.cards), "text/plain")}
              >
                <Download /> Export
              </Button>
            </div>
            {set.cards.length > 8 && (
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                aria-label="Search these cards"
                placeholder="Search these cards"
                className={`${FIELD} mt-3`}
              />
            )}
            <ul className="mt-2 divide-y divide-line/[0.06]">
              {shown.map((card) => (
                <li key={card.id} className="flex items-center gap-1 py-1.5">
                  <button
                    type="button"
                    onClick={() => setDialog(card)}
                    className="grid min-h-11 min-w-0 flex-1 items-center gap-x-5 gap-y-0.5 rounded-lg px-1 py-1 text-left hover:bg-line/[0.04] sm:grid-cols-[2fr_3fr]"
                  >
                    <span className="min-w-0 text-[14px] font-medium break-words whitespace-pre-line text-ink">
                      <span className="sr-only">Edit </span>
                      {card.term}
                    </span>
                    <span className="flex min-w-0 items-center gap-3">
                      {card.picture && pictures[card.picture] && (
                        <img src={pictures[card.picture]} alt="" loading="lazy" className="h-11 w-11 shrink-0 rounded-md object-cover" />
                      )}
                      <span className="line-clamp-4 min-w-0 text-[13px] break-words whitespace-pre-line text-ink-soft">{card.definition}</span>
                    </span>
                  </button>
                  <SpeakButton card={card} side="term" set={set} />
                  <StarButton card={card} flashcards={flashcards} />
                </li>
              ))}
            </ul>
            {found.length === 0 && (
              <p className="py-3 text-[13px] text-ink-soft">
                {query.trim() ? "No card has that in it." : "No starred cards left. Tap a star to add one."}
              </p>
            )}
            {shown.length < found.length && (
              <Button variant="ghost" className="mt-2 w-full" onClick={() => setAll(true)}>
                Show all {found.length.toLocaleString()}
              </Button>
            )}
          </section>
        </>
      )}

      {dialog === "edit" && (
        <SetDialog
          flashcards={flashcards}
          set={set}
          onDelete={() => {
            setDialog(null);
            void remove();
          }}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog === "import" && <ImportDialog flashcards={flashcards} startSet={set.id} onDone={onOpenSet} onClose={() => setDialog(null)} />}
      {dialog === "exam" && <ExamDialog flashcards={flashcards} set={set} tasks={tasks} onClose={() => setDialog(null)} />}
      {(dialog === "add" || (dialog !== null && typeof dialog === "object")) && (
        <CardDialog
          flashcards={flashcards}
          setId={set.id}
          card={typeof dialog === "object" ? dialog : null}
          picture={typeof dialog === "object" && dialog.picture ? pictures[dialog.picture] : undefined}
          onClose={() => setDialog(null)}
        />
      )}
    </>
  );
}
