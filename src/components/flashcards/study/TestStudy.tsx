import { useState } from "react";
import { Check, X } from "lucide-react";
import { FIELD, LABEL } from "@/components/formStyles";
import { Button } from "@/components/ui/button";
import { askable, gradeTest, makeTest, type Question, type QuestionKind } from "@/lib/flashcardStudy";
import type { Flashcard } from "@/types/flashcards";
import { count, PANEL, SideText, StudyPage, ToggleChip } from "../parts";
import { useAnswerSide, useSession, type StudyProps } from "./shared";

const KINDS: [QuestionKind, string][] = [
  ["choice", "Multiple choice"],
  ["truth", "True or false"],
  ["written", "Written"],
];

const spoken = (q: Question, given: string | undefined) =>
  !given ? "No answer" : q.kind !== "truth" ? given : given === "true" ? "True" : "False";

export function TestStudy({ flashcards, set, cards, pictures, onExit }: StudyProps) {
  const studied = useSession(flashcards);
  const [answer, swap] = useAnswerSide(flashcards, set);
  const prompt = answer === "term" ? "definition" : "term";
  const usable = askable(cards);
  const [size, setSize] = useState(String(Math.min(20, usable.length)));
  const [kinds, setKinds] = useState<QuestionKind[]>(KINDS.map(([k]) => k));
  const [test, setTest] = useState<Question[] | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [accepted, setAccepted] = useState<string[]>([]);
  const [finished, setFinished] = useState(false);
  const [asked, setAsked] = useState(false);
  const total = Math.min(usable.length, Math.max(0, Math.round(Number(size)) || 0));

  const toTop = () => document.querySelector("main")?.scrollTo({ top: 0 });
  function start(from: Flashcard[], howMany: number) {
    // Wrong choices come from the whole set, also when only a few cards are asked
    const ids = new Set(from.map((c) => c.id));
    const all = makeTest(set.cards, { count: set.cards.length, kinds, answer }).filter((q) => ids.has(q.id));
    setTest(all.slice(0, howMany));
    setAnswers({});
    setAccepted([]);
    setFinished(false);
    setAsked(false);
    toTop();
  }
  const put = (id: string, text: string) => setAnswers((a) => ({ ...a, [id]: text }));

  if (!test) {
    return (
      <StudyPage title="Test" detail={set.title} onExit={onExit}>
        <form
          className={`${PANEL} space-y-4`}
          onSubmit={(e) => {
            e.preventDefault();
            if (total > 0 && kinds.length > 0) start(usable, total);
          }}
        >
          <label className="block max-w-40">
            <span className={LABEL}>Questions (up to {usable.length})</span>
            <input type="number" inputMode="numeric" min={1} max={usable.length} value={size} onChange={(e) => setSize(e.target.value)} className={FIELD} />
          </label>
          <div>
            <p className={LABEL}>Kinds of questions</p>
            <div className="flex flex-wrap gap-1.5">
              {KINDS.map(([kind, label]) => (
                <ToggleChip
                  key={kind}
                  pressed={kinds.includes(kind)}
                  onClick={() => setKinds((k) => (k.includes(kind) ? k.filter((x) => x !== kind) : [...k, kind]))}
                >
                  {label}
                </ToggleChip>
              ))}
            </div>
          </div>
          <div>
            <p className={LABEL}>Answer with</p>
            <div className="flex gap-1.5">
              <ToggleChip pressed={answer === "term"} onClick={() => answer !== "term" && swap()}>The term</ToggleChip>
              <ToggleChip pressed={answer === "definition"} onClick={() => answer !== "definition" && swap()}>The definition</ToggleChip>
            </div>
          </div>
          <Button variant="accent" type="submit" className="h-11 w-full" disabled={total === 0 || kinds.length === 0}>
            Start the test
          </Button>
        </form>
      </StudyPage>
    );
  }

  const answered = test.filter((q) => answers[q.id]?.trim()).length;
  const pictureOf = (q: Question) => (prompt === "definition" && q.card.picture ? pictures[q.card.picture] : undefined);

  if (finished) {
    const result = gradeTest(test, answers, accepted);
    return (
      <StudyPage title="Test" detail={set.title} onExit={onExit}>
        <section className={`${PANEL} text-center`}>
          <p role="status" className="text-[44px] leading-none font-semibold tracking-tight text-ink tabular-nums">{result.percent}%</p>
          <p className="mt-2 text-[13.5px] text-ink-soft">{result.right} of {result.total} right</p>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            {result.missed.length > 0 && (
              <Button variant="accent" onClick={() => start(result.missed.map((q) => q.card), result.missed.length)}>
                Test what I missed
              </Button>
            )}
            <Button variant="outline" onClick={() => setTest(null)}>New test</Button>
            <Button variant="ghost" onClick={onExit}>Done</Button>
          </div>
        </section>
        {(result.missed.length > 0 || accepted.length > 0) && (
          <section className={PANEL}>
            <h3 className="text-[14px] font-semibold text-ink">What you missed</h3>
            <ul className="mt-1 divide-y divide-line/[0.07]">
              {test
                .filter((q) => result.missed.includes(q) || accepted.includes(q.id))
                .map((q) => {
                  const ok = accepted.includes(q.id);
                  return (
                    <li key={q.id} className="space-y-1.5 py-3.5 text-[13.5px]">
                      <p className="font-medium break-words whitespace-pre-line text-ink">{q.prompt}</p>
                      {q.kind === "truth" && <p className="break-words text-ink-soft">Shown with: {q.shown}</p>}
                      <p className={`flex gap-2 break-words ${ok ? "text-good" : "text-danger"}`}>
                        {ok ? <Check className="mt-0.5 h-4 w-4 shrink-0" /> : <X className="mt-0.5 h-4 w-4 shrink-0" />}
                        <span className="min-w-0">{spoken(q, answers[q.id])}</span>
                      </p>
                      <p className="flex gap-2 break-words text-ink">
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-good" />
                        <span className="min-w-0 whitespace-pre-line">{q.answer}</span>
                      </p>
                      {q.kind === "written" && answers[q.id]?.trim() && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setAccepted((a) => (ok ? a.filter((id) => id !== q.id) : [...a, q.id]))}
                        >
                          {ok ? "Count it as wrong" : "I was right"}
                        </Button>
                      )}
                    </li>
                  );
                })}
            </ul>
          </section>
        )}
      </StudyPage>
    );
  }

  return (
    <StudyPage
      title="Test"
      detail={`${answered} of ${test.length} answered`}
      done={answered}
      total={test.length}
      onExit={onExit}
    >
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (answered < test.length && !asked) return setAsked(true);
          studied(answered);
          setFinished(true);
          toTop();
        }}
      >
        {test.map((q, i) => (
          <fieldset key={q.id} className={`${PANEL} min-w-0`}>
            <legend className="sr-only">Question {i + 1}</legend>
            <p aria-hidden className="mb-2 text-[12px] text-ink-muted tabular-nums">{i + 1} of {test.length}</p>
            <div className="space-y-2">
              <SideText card={q.card} side={prompt} picture={pictureOf(q)} />
            </div>
            {q.kind === "truth" && (
              <p className="mt-3 rounded-xl bg-line/[0.05] px-3.5 py-2.5 text-[14px] break-words whitespace-pre-line text-ink">{q.shown}</p>
            )}
            {q.kind === "written" ? (
              <input
                type="text"
                value={answers[q.id] ?? ""}
                onChange={(e) => put(q.id, e.target.value)}
                onKeyDown={(e) => {
                  // Enter would hand in the whole test
                  if (e.key === "Enter") e.preventDefault();
                }}
                aria-label={`Type the ${answer}`}
                placeholder={`Type the ${answer}`}
                autoCapitalize="none"
                autoComplete="off"
                autoCorrect="off"
                spellCheck={false}
                className={`${FIELD} mt-4 h-11`}
              />
            ) : (
              <div className="mt-4 grid gap-2 sm:grid-cols-2">
                {(q.kind === "truth"
                  ? [["true", "True"], ["false", "False"]]
                  : q.choices.map((c) => [c, c])
                ).map(([value, label]) => (
                  <label
                    key={value}
                    className="flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border border-line/[0.1] px-3.5 py-2.5 text-[14px] text-ink hover:bg-line/[0.05] has-checked:border-[var(--ws-accent)] has-checked:bg-[var(--ws-accent-soft)] has-focus-visible:outline-2 has-focus-visible:outline-[var(--ws-accent)]"
                  >
                    <input type="radio" name={q.id} checked={answers[q.id] === value} onChange={() => put(q.id, value)} className="h-4 w-4 shrink-0 accent-[var(--ws-accent)]" />
                    <span className="min-w-0 break-words">{label}</span>
                  </label>
                ))}
              </div>
            )}
          </fieldset>
        ))}
        <div className="space-y-2">
          {asked && answered < test.length && (
            <p role="alert" className="text-center text-[13px] text-warn">
              {count(test.length - answered, "question")} without an answer. Press again to finish anyway.
            </p>
          )}
          <Button variant="accent" type="submit" className="h-12 w-full">See my grade</Button>
        </div>
      </form>
    </StudyPage>
  );
}
