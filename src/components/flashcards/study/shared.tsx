import { useEffect, useRef, useState } from "react";
import { ArrowRightLeft } from "lucide-react";
import { FIELD } from "@/components/formStyles";
import { Button } from "@/components/ui/button";
import type { Flashcards } from "@/hooks/useFlashcards";
import { makeId } from "@/lib/id";
import { stopSpeaking } from "@/lib/speech";
import type { AnswerSide } from "@/lib/flashcardStudy";
import type { Flashcard, FlashcardSet } from "@/types/flashcards";
import { ROUND_BUTTON } from "../parts";

export interface StudyProps {
  flashcards: Flashcards;
  set: FlashcardSet;
  /** The ones to study: all of them, or only the starred */
  cards: Flashcard[];
  pictures: Record<string, string>;
  onExit: () => void;
}

/** Call it with every answer, and how many cards that was. Also stops the voice on leaving. */
export function useSession(flashcards: Flashcards): (cards?: number) => void {
  const session = useRef({ id: "", cards: 0 });
  useEffect(() => stopSpeaking, []);
  return (cards = 1) => {
    const now = session.current;
    if (!now.id) now.id = makeId("cards");
    now.cards += cards;
    flashcards.onStudy(now.id, now.cards);
  };
}

export function SwapButton({ onClick, label }: { onClick: () => void; label: string }) {
  return (
    <button type="button" onClick={onClick} aria-label={label} title={label} className={ROUND_BUTTON}>
      <ArrowRightLeft className="h-4.5 w-4.5" />
    </button>
  );
}

/** Which side Learn and Test ask for, remembered per set. */
export function useAnswerSide(flashcards: Flashcards, set: FlashcardSet): [AnswerSide, () => void] {
  const definition = Boolean(flashcards.progress.sets.find((s) => s.id === set.id)?.answerDefinition);
  return [
    definition ? "definition" : "term",
    () => flashcards.patchSetProgress(set.id, { answerDefinition: !definition }),
  ];
}

export function TypedAnswer({ side, onAnswer }: { side: AnswerSide; onAnswer: (text: string) => void }) {
  const [text, setText] = useState("");
  return (
    <form
      className="flex flex-col gap-2 sm:flex-row"
      onSubmit={(e) => {
        e.preventDefault();
        if (text.trim()) onAnswer(text);
      }}
    >
      <input
        type="text"
        autoFocus
        value={text}
        onChange={(e) => setText(e.target.value)}
        aria-label={`Type the ${side}`}
        placeholder={`Type the ${side}`}
        autoCapitalize="none"
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        className={`${FIELD} h-11 flex-1`}
      />
      <div className="flex gap-2">
        <Button type="button" variant="ghost" className="h-11 flex-1" onClick={() => onAnswer("")}>
          I don’t know
        </Button>
        <Button variant="accent" type="submit" className="h-11 flex-1" disabled={!text.trim()}>
          Check
        </Button>
      </div>
    </form>
  );
}
