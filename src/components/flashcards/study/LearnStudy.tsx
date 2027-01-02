import { useEffect, useMemo, useRef, useState } from "react";
import { Check, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useKeys } from "@/hooks/useKeys";
import { sameAnswer } from "@/lib/flashcards";
import { answerStep, askable, choicesFor, learnRound } from "@/lib/flashcardStudy";
import type { LearnStage } from "@/types/flashcards";
import { count, Finish, PANEL, SideText, SpeakButton, StarButton, StudyPage } from "../parts";
import { SwapButton, TypedAnswer, useAnswerSide, useSession, type StudyProps } from "./shared";

/** How long a right answer stays on screen */
const PAUSE_MS = 900;

export function LearnStudy({ flashcards, set, cards, pictures, onExit }: StudyProps) {
  const studied = useSession(flashcards);
  const [answer, swap] = useAnswerSide(flashcards, set);
  const prompt = answer === "term" ? "definition" : "term";
  const usable = askable(cards);
  const stages: Record<string, LearnStage> = Object.fromEntries(
    usable.map((c) => [c.id, flashcards.cardProgress.get(c.id)?.learn ?? 0]),
  );
  const [queue, setQueue] = useState(() => learnRound(usable, stages).map((c) => c.id));
  const [roundSize, setRoundSize] = useState(queue.length);
  const [turn, setTurn] = useState(0);
  /** What was answered, until the next question */
  const [given, setGiven] = useState<{ text: string; right: boolean } | null>(null);

  const byId = new Map(usable.map((c) => [c.id, c]));
  const open = queue.filter((id) => byId.has(id));
  const card = byId.get(open[0]);
  const stage = card ? stages[card.id] : 0;
  const learned = usable.filter((c) => stages[c.id] === 2).length;
  const points = usable.reduce((sum, c) => sum + stages[c.id], 0);
  // The same choices for as long as the question is up
  const choices = useMemo(
    () => (card && stage === 0 ? choicesFor(card, set.cards, answer) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [card?.id, turn, answer],
  );

  function next(right: boolean) {
    if (!card) return;
    const step = answerStep(open, stage, right);
    flashcards.patchCard(card.id, { learn: step.stage });
    setQueue(step.queue);
    setGiven(null);
    setTurn((t) => t + 1);
  }
  function check(text: string) {
    if (!card || given) return;
    studied();
    setGiven({ text, right: sameAnswer(text, card[answer]) });
  }
  const nextRef = useRef(next);
  useEffect(() => {
    nextRef.current = next;
  });
  useEffect(() => {
    if (!given?.right) return;
    const timer = window.setTimeout(() => nextRef.current(true), PAUSE_MS);
    return () => window.clearTimeout(timer);
  }, [given]);

  function startRound(from = stages) {
    const round = learnRound(usable, from).map((c) => c.id);
    setQueue(round);
    setRoundSize(round.length);
    setTurn((t) => t + 1);
  }
  function startOver() {
    flashcards.forget(usable.map((c) => c.id), "learn");
    startRound({});
  }

  useKeys({
    ...(!given && choices ? Object.fromEntries(choices.map((c, i) => [String(i + 1), () => check(c)])) : {}),
    Enter: given && !given.right ? () => next(false) : undefined,
  });

  return (
    <StudyPage
      title="Learn"
      detail={`${learned} of ${usable.length} learned`}
      done={points}
      total={usable.length * 2}
      onExit={onExit}
      tools={
        <SwapButton
          label={answer === "term" ? "Answer with the definition" : "Answer with the term"}
          onClick={() => {
            swap();
            setGiven(null);
            setTurn((t) => t + 1);
          }}
        />
      }
    >
      {card ? (
        <section className={PANEL}>
          <div className="flex items-start justify-between">
            <p className="pt-2 text-[12px] text-ink-muted">{prompt === "term" ? "Term" : "Definition"}</p>
            <div className="-mt-1 -mr-2 flex">
              <SpeakButton card={card} side={prompt} set={set} />
              <StarButton card={card} flashcards={flashcards} />
            </div>
          </div>
          <div className="flex min-h-28 flex-col justify-center gap-3 pb-5">
            <SideText card={card} side={prompt} picture={prompt === "definition" && card.picture ? pictures[card.picture] : undefined} />
          </div>

          {choices ? (
            <div role="group" aria-label={`Choose the ${answer}`} className="grid gap-2 sm:grid-cols-2">
              {choices.map((choice, i) => {
                const isAnswer = given && choice === card[answer];
                const isMiss = given && !given.right && choice === given.text;
                return (
                  <button
                    key={`${turn}-${i}`}
                    type="button"
                    disabled={Boolean(given)}
                    onClick={() => check(choice)}
                    className={`flex min-h-12 items-center gap-3 rounded-xl border px-3.5 py-2.5 text-left text-[14px] text-ink transition-colors ${
                      isAnswer ? "border-good bg-good/10" : isMiss ? "border-danger bg-danger/10" : "border-line/[0.1] enabled:hover:bg-line/[0.05]"
                    }`}
                  >
                    <span aria-hidden className="w-4 shrink-0 text-[12px] text-ink-muted">
                      {isAnswer ? <Check className="h-4 w-4 text-good" /> : isMiss ? <X className="h-4 w-4 text-danger" /> : i + 1}
                    </span>
                    <span className="min-w-0 break-words">{choice}</span>
                  </button>
                );
              })}
            </div>
          ) : (
            !given && <TypedAnswer key={turn} side={answer} onAnswer={check} />
          )}

          <div role="status">
            {given?.right && <p className="mt-3 text-[14px] font-medium text-good">Right{!choices && `: ${card[answer]}`}</p>}
            {given && !given.right && (
              <div className="mt-3 space-y-3">
                {choices ? (
                  <p className="text-[13.5px] text-ink-soft">Not quite. The right one is marked, and this card comes back in a bit.</p>
                ) : (
                  <dl className="space-y-2 text-[14px]">
                    {given.text && (
                      <div>
                        <dt className="text-[12px] text-ink-muted">You wrote</dt>
                        <dd className="break-words text-danger">{given.text}</dd>
                      </div>
                    )}
                    <div>
                      <dt className="text-[12px] text-ink-muted">Answer</dt>
                      <dd className="font-medium break-words whitespace-pre-line text-good">{card[answer]}</dd>
                    </div>
                  </dl>
                )}
                <div className="flex gap-2">
                  {!choices && given.text && (
                    <Button variant="outline" className="h-11 flex-1" onClick={() => next(true)}>I was right</Button>
                  )}
                  <Button autoFocus variant="accent" className="h-11 flex-1" onClick={() => next(false)}>Continue</Button>
                </div>
              </div>
            )}
          </div>
        </section>
      ) : learned === usable.length ? (
        <Finish title="All learned" hint="You chose and typed every answer. Review brings them back over time so they stick.">
          <Button variant="accent" onClick={onExit}>Done</Button>
          <Button variant="outline" onClick={startOver}>Start over</Button>
        </Finish>
      ) : (
        <Finish title={`${count(roundSize, "card")} learned`} hint={`${count(usable.length - learned, "card")} to go.`}>
          <Button autoFocus variant="accent" onClick={() => startRound()}>Next round</Button>
          <Button variant="ghost" onClick={onExit}>Stop here</Button>
        </Finish>
      )}
    </StudyPage>
  );
}
