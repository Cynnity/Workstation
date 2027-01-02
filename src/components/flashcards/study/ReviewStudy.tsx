import { useState } from "react";
import { Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Flashcards } from "@/hooks/useFlashcards";
import { useKeys } from "@/hooks/useKeys";
import { useTodayKey } from "@/hooks/useNow";
import { comesBack, nextSchedule, reviewed, reviewList, type Grade } from "@/lib/flashcardReview";
import { daysBetween, shiftDateKey } from "@/lib/when";
import type { CardProgress, FlashcardSet } from "@/types/flashcards";
import type { WorkspaceItem } from "@/types/records";
import { count, Finish, ROUND_BUTTON, StudyPage } from "../parts";
import { FlipCard } from "./FlipCard";
import { useSession } from "./shared";

const GRADES: [Grade, string][] = [
  ["again", "Again"],
  ["hard", "Hard"],
  ["good", "Good"],
  ["easy", "Easy"],
];

interface Waiting {
  setId: string;
  cardId: string;
  fresh: boolean;
}

/** What's due today, from every set or only one. */
export function ReviewStudy({
  flashcards,
  tasks,
  onlySet,
  pictures,
  onExit,
}: {
  flashcards: Flashcards;
  tasks: WorkspaceItem[];
  onlySet?: FlashcardSet;
  pictures: Record<string, string>;
  onExit: () => void;
}) {
  const today = useTodayKey();
  const studied = useSession(flashcards);
  const { sets, progress, cardProgress } = flashcards;
  const list = (day: string): Waiting[] =>
    reviewList(sets, progress, tasks, day, onlySet?.id).map((r) => ({ setId: r.set.id, cardId: r.card.id, fresh: r.fresh }));
  const [queue, setQueue] = useState(() => list(today));
  const [turned, setTurned] = useState(false);
  const [history, setHistory] = useState<{ queue: Waiting[]; id: string; before: CardProgress | undefined; again: boolean }[]>([]);

  const find = (w: Waiting) => {
    const set = sets.find((s) => s.id === w.setId);
    const card = set?.cards.find((c) => c.id === w.cardId);
    return set && card ? { ...w, set, card } : null;
  };
  // One may have been deleted on another device
  const open = queue.flatMap((w) => find(w) ?? []);
  const current = open[0];
  const known = current && cardProgress.get(current.cardId);
  const done = history.filter((h) => !h.again).length;

  function grade(how: Grade) {
    if (!current || !turned) return;
    studied();
    setHistory((h) => [...h, { queue, id: current.cardId, before: known, again: how === "again" }]);
    flashcards.patchCard(current.cardId, reviewed(known, current.cardId, how, today, current.fresh));
    const rest = open.slice(1).map(({ setId, cardId, fresh }) => ({ setId, cardId, fresh }));
    const again = { setId: current.setId, cardId: current.cardId, fresh: false };
    setQueue(how === "again" ? [...rest.slice(0, 4), again, ...rest.slice(4)] : rest);
    setTurned(false);
  }
  function back() {
    const last = history[history.length - 1];
    if (!last) return;
    flashcards.restoreCard(last.id, last.before);
    setQueue(last.queue);
    setHistory((h) => h.slice(0, -1));
    setTurned(false);
  }

  useKeys({
    " ": () => setTurned((t) => !t),
    Enter: () => setTurned((t) => !t),
    "1": () => grade("again"),
    "2": () => grade("hard"),
    "3": () => grade("good"),
    "4": () => grade("easy"),
    Backspace: back,
  });

  const wait = (how: Grade) => {
    if (!current || how === "again") return "soon";
    const days = daysBetween(today, comesBack(current.set, nextSchedule(known?.schedule, how, today), tasks, today));
    return days === 1 ? "1 day" : days < 31 ? `${days} days` : days < 365 ? `${Math.round(days / 30)} mo` : "1 year";
  };
  const tomorrow = current ? 0 : list(shiftDateKey(today, 1)).length;

  return (
    <StudyPage
      title="Review"
      detail={current?.set.title ?? onlySet?.title}
      done={done}
      total={done + open.length}
      onExit={onExit}
      tools={
        <button type="button" onClick={back} disabled={history.length === 0} aria-label="Back to the last card" title="Back to the last card" className={`${ROUND_BUTTON} disabled:opacity-30`}>
          <Undo2 className="h-4.5 w-4.5" />
        </button>
      }
    >
      {current ? (
        <>
          <p className="text-center text-[12.5px] text-ink-soft tabular-nums">
            {count(open.length, "card")} left{current.fresh && ", this one is new"}
          </p>
          <FlipCard
            key={`${current.cardId}-${history.length}`}
            flashcards={flashcards}
            set={current.set}
            card={current.card}
            picture={current.card.picture && pictures[current.card.picture]}
            definitionFirst={Boolean(progress.sets.find((s) => s.id === current.setId)?.flipped)}
            turned={turned}
            onTurn={() => setTurned(!turned)}
          />
          {turned ? (
            <div>
              <div role="group" aria-label="How well did you know it?" className="grid grid-cols-4 gap-2">
                {GRADES.map(([how, label]) => (
                  <Button
                    key={how}
                    variant={how === "good" ? "accent" : "outline"}
                    onClick={() => grade(how)}
                    className="h-14 flex-col gap-0 px-1 pointer-coarse:px-1"
                  >
                    <span>{label}</span>
                    <span className={`text-[11px] font-normal ${how === "good" ? "" : "text-ink-soft"}`}>{wait(how)}</span>
                  </Button>
                ))}
              </div>
              <p className="mt-3 text-center text-[12px] text-ink-muted">How well did you know it? Each button says when the card comes back.</p>
            </div>
          ) : (
            <Button variant="accent" className="h-12 w-full" onClick={() => setTurned(true)}>
              Show the answer
            </Button>
          )}
        </>
      ) : (
        <Finish
          title={done > 0 ? "Done for today" : "Nothing to review today"}
          hint={
            <>
              {done > 0 && `You went over ${count(done, "card")}. `}
              {tomorrow > 0 ? `${count(tomorrow, "card")} will be ready tomorrow.` : "Nothing is waiting tomorrow."}
            </>
          }
        >
          <Button variant="accent" onClick={onExit}>Done</Button>
        </Finish>
      )}
    </StudyPage>
  );
}
