import { useState } from "react";
import { ShieldAlert, Volume2, X } from "lucide-react";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { ALLERGENS, allergyText, PHRASES, type Phrase } from "@/lib/travel";

export interface JapaneseCardContent {
  /** What it says, for the person holding the phone */
  english: string;
  japanese: string;
  /** Smaller lines under the main text, such as an address */
  detail?: string;
}

function speak(text: string) {
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = "ja-JP";
  utterance.rate = 0.9;
  speechSynthesis.cancel();
  speechSynthesis.speak(utterance);
}

/** Fills the screen with large black-on-white text to hold out to someone. */
export function JapaneseCard({
  card,
  onClose,
}: {
  card: JapaneseCardContent | null;
  onClose: () => void;
}) {
  return (
    <Dialog open={card !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        showCloseButton={false}
        className="top-0 left-0 flex h-dvh w-screen max-w-none translate-x-0 translate-y-0 flex-col gap-0 overflow-y-auto rounded-none border-0 bg-white p-5 pt-[calc(1.25rem+env(safe-area-inset-top))] pb-[calc(1.25rem+env(safe-area-inset-bottom))] text-black ring-0 sm:max-w-none"
      >
        <div className="flex items-start justify-between gap-3">
          <DialogTitle className="pt-2.5 text-[14px] font-medium text-neutral-600">
            {card?.english}
          </DialogTitle>
          <div className="flex shrink-0 gap-1">
            {"speechSynthesis" in window && (
              <button
                type="button"
                onClick={() => card && speak(card.japanese)}
                aria-label="Read it aloud"
                className="flex h-11 w-11 items-center justify-center rounded-full bg-neutral-100 text-black hover:bg-neutral-200"
              >
                <Volume2 className="h-5 w-5" />
              </button>
            )}
            <DialogClose
              aria-label="Close"
              className="flex h-11 w-11 items-center justify-center rounded-full bg-neutral-100 text-black hover:bg-neutral-200"
            >
              <X className="h-5 w-5" />
            </DialogClose>
          </div>
        </div>
        <DialogDescription asChild>
          <div
            lang="ja"
            className="my-auto py-6 text-center font-semibold text-black wrap-break-word [word-break:auto-phrase] whitespace-pre-line"
          >
            <p className="text-[clamp(1.6rem,7vw,4rem)] leading-snug">
              {card?.japanese}
            </p>
            {card?.detail && (
              <p className="mt-6 text-[clamp(1.2rem,5vw,2.75rem)] leading-snug font-medium">
                {card.detail}
              </p>
            )}
          </div>
        </DialogDescription>
      </DialogContent>
    </Dialog>
  );
}

const CHIP =
  "min-h-10 rounded-xl border border-line/[0.1] bg-line/[0.03] px-3 py-1.5 text-left text-[13px] text-ink hover:border-line/[0.22]";

/** Handy sentences, plus a card listing food allergies. */
export function PhraseCards({
  onShow,
}: {
  onShow: (card: JapaneseCardContent) => void;
}) {
  const [choosing, setChoosing] = useState(false);
  const [foods, setFoods] = useState<Phrase[]>([]);

  return (
    <section
      aria-label="Phrases"
      className="rounded-2xl border border-line/[0.08] bg-card p-4"
    >
      <h2 className="text-[14px] font-semibold text-ink">Show a phrase</h2>
      <p className="mb-3 text-[12px] text-ink-soft">
        Opens in large Japanese text. Works offline.
      </p>
      <div className="flex flex-wrap gap-2">
        {PHRASES.map((phrase) => (
          <button
            key={phrase.english}
            type="button"
            onClick={() => onShow(phrase)}
            className={CHIP}
          >
            {phrase.english}
          </button>
        ))}
        <button
          type="button"
          aria-expanded={choosing}
          onClick={() => setChoosing((v) => !v)}
          className={`${CHIP} inline-flex items-center gap-1.5`}
        >
          <ShieldAlert className="h-3.5 w-3.5 text-[var(--ws-accent)]" />
          Food allergies…
        </button>
      </div>
      {choosing && (
        <div className="mt-3 rounded-xl border border-line/[0.08] p-3">
          <p className="mb-2 text-[12px] text-ink-soft">I can’t eat:</p>
          <div className="flex flex-wrap gap-1.5">
            {ALLERGENS.map((food) => {
              const on = foods.includes(food);
              return (
                <button
                  key={food.english}
                  type="button"
                  aria-pressed={on}
                  onClick={() =>
                    setFoods((prev) =>
                      on ? prev.filter((f) => f !== food) : [...prev, food],
                    )
                  }
                  className={`min-h-9 rounded-full border px-3 text-[12px] ${
                    on
                      ? "border-transparent bg-[var(--ws-accent)] font-medium text-on-accent"
                      : "border-line/[0.1] text-ink-soft hover:text-ink"
                  }`}
                >
                  {food.english}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            disabled={foods.length === 0}
            onClick={() =>
              onShow({
                english: `Food allergy: ${foods.map((f) => f.english.toLowerCase()).join(", ")}. Is it in this dish?`,
                japanese: allergyText(foods.map((f) => f.japanese)),
              })
            }
            className="mt-3 h-10 rounded-xl bg-ink px-4 text-[13px] font-medium text-canvas disabled:opacity-40"
          >
            Show card
          </button>
          <p className="mt-2 text-[12px] text-ink-muted">
            For a serious allergy, also carry a card checked by a professional.
          </p>
        </div>
      )}
    </section>
  );
}
