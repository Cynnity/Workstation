import { useState } from "react";
import { Check, RotateCcw, Shuffle, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useKeys } from "@/hooks/useKeys";
import { shuffled } from "@/lib/flashcardStudy";
import type { CardProgress } from "@/types/flashcards";
import { count, Finish, ROUND_BUTTON, StudyPage } from "../parts";
import { FlipCard } from "./FlipCard";
import { SwapButton, useSession, type StudyProps } from "./shared";

export function FlipStudy({ flashcards, set, cards, pictures, onExit }: StudyProps) {
  const studied = useSession(flashcards);
  const [order, setOrder] = useState(() => cards.map((c) => c.id));
  const [at, setAt] = useState(0);
  const [turned, setTurned] = useState(false);
  const [mixed, setMixed] = useState(false);
  const [history, setHistory] = useState<{ id: string; known: boolean; before: CardProgress | undefined }[]>([]);
  const definitionFirst = Boolean(flashcards.progress.sets.find((s) => s.id === set.id)?.flipped);
  const byId = new Map(set.cards.map((c) => [c.id, c]));
  // One may have been deleted on another device
  const queue = order.filter((id) => byId.has(id));
  const card = byId.get(queue[at]);
  const learning = history.filter((h) => !h.known).map((h) => h.id);

  function start(ids: string[], mix = mixed) {
    setOrder(mix ? shuffled(ids) : set.cards.map((c) => c.id).filter((id) => ids.includes(id)));
    setAt(0);
    setTurned(false);
    setHistory([]);
  }
  function sort(known: boolean) {
    if (!card) return;
    studied();
    setHistory((h) => [...h, { id: card.id, known, before: flashcards.cardProgress.get(card.id) }]);
    flashcards.patchCard(card.id, { known });
    setTurned(false);
    setAt((i) => i + 1);
  }
  function back() {
    const last = history[history.length - 1];
    if (!last) return;
    flashcards.restoreCard(last.id, last.before);
    setHistory((h) => h.slice(0, -1));
    setTurned(false);
    setAt((i) => Math.max(0, i - 1));
  }
  function shuffle() {
    const rest = queue.slice(at);
    const next = mixed ? set.cards.map((c) => c.id).filter((id) => rest.includes(id)) : shuffled(rest);
    setOrder([...queue.slice(0, at), ...next]);
    setMixed(!mixed);
    setTurned(false);
  }

  useKeys({
    " ": () => setTurned((t) => !t),
    ArrowUp: () => setTurned((t) => !t),
    ArrowDown: () => setTurned((t) => !t),
    ArrowRight: () => sort(true),
    ArrowLeft: () => sort(false),
    Backspace: back,
  });

  return (
    <StudyPage
      title="Flashcards"
      detail={set.title}
      done={at}
      total={queue.length}
      onExit={onExit}
      tools={
        <>
          <button type="button" onClick={back} disabled={history.length === 0} aria-label="Back to the last card" title="Back to the last card" className={`${ROUND_BUTTON} disabled:opacity-30`}>
            <Undo2 className="h-4.5 w-4.5" />
          </button>
          <button type="button" aria-pressed={mixed} onClick={shuffle} aria-label="Shuffle" title="Shuffle" className={`${ROUND_BUTTON} ${mixed ? "text-[var(--ws-accent)]" : ""}`}>
            <Shuffle className="h-4.5 w-4.5" />
          </button>
          <SwapButton
            label={definitionFirst ? "Show terms first" : "Show definitions first"}
            onClick={() => {
              flashcards.patchSetProgress(set.id, { flipped: !definitionFirst });
              setTurned(false);
            }}
          />
        </>
      }
    >
      {card ? (
        <>
          <p className="text-center text-[12.5px] text-ink-soft tabular-nums">
            {at + 1} of {queue.length}
          </p>
          <FlipCard
            key={`${card.id}-${at}`}
            flashcards={flashcards}
            set={set}
            card={card}
            picture={card.picture && pictures[card.picture]}
            definitionFirst={definitionFirst}
            turned={turned}
            onTurn={() => setTurned(!turned)}
            onSwipe={sort}
          />
          <div className="grid grid-cols-2 gap-3">
            <Button variant="outline" className="h-12" onClick={() => sort(false)}>
              <RotateCcw /> Still learning
            </Button>
            <Button variant="outline" className="h-12" onClick={() => sort(true)}>
              <Check /> Know it
            </Button>
          </div>
          <p className="text-center text-[12px] text-ink-muted">Tap to turn it over. Swipe right if you know it, left if not.</p>
        </>
      ) : (
        <Finish
          title={learning.length === 0 ? "You know them all" : `${history.length - learning.length} of ${history.length} known`}
          hint={learning.length > 0 && "Go over what you’re still learning while it’s fresh."}
        >
          {learning.length > 0 && (
            <Button variant="accent" onClick={() => start(learning)}>
              Study {count(learning.length, "card")} again
            </Button>
          )}
          <Button variant="outline" onClick={() => start(cards.map((c) => c.id))}>Start over</Button>
          <Button variant="ghost" onClick={onExit}>Done</Button>
        </Finish>
      )}
    </StudyPage>
  );
}
