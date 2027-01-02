import type { ReactNode } from "react";
import { ArrowLeft, Star, Volume2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Flashcards } from "@/hooks/useFlashcards";
import { canSpeak, speak } from "@/lib/speech";
import type { Flashcard, FlashcardSet } from "@/types/flashcards";

export const PANEL = "rounded-2xl border border-line/[0.08] bg-card p-4 sm:p-5";
export const ROUND_BUTTON =
  "flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-ink-soft hover:bg-line/[0.07] hover:text-ink";

export const count = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString()} ${n === 1 ? one : many}`;

export function SpeakButton({ card, side, set }: { card: Flashcard; side: "term" | "definition"; set: FlashcardSet }) {
  if (!canSpeak || !card[side]) return null;
  return (
    <button
      type="button"
      onClick={() => speak(card[side], side === "term" ? set.termLang : set.definitionLang)}
      aria-label={`Read the ${side} aloud`}
      className={ROUND_BUTTON}
    >
      <Volume2 className="h-4.5 w-4.5" />
    </button>
  );
}

export function StarButton({ card, flashcards }: { card: Flashcard; flashcards: Flashcards }) {
  const starred = Boolean(flashcards.cardProgress.get(card.id)?.starred);
  return (
    <button
      type="button"
      aria-pressed={starred}
      onClick={() => flashcards.patchCard(card.id, { starred: !starred })}
      aria-label={`Star ${card.term}`}
      className={ROUND_BUTTON}
    >
      <Star className={`h-4.5 w-4.5 ${starred ? "fill-[var(--ws-accent)] text-[var(--ws-accent)]" : ""}`} />
    </button>
  );
}

/** One side of a card, smaller the more it has to say. */
export function SideText({ card, side, picture }: { card: Flashcard; side: "term" | "definition"; picture?: string }) {
  const text = card[side];
  const size = text.length < 40 ? "text-[24px] leading-snug" : text.length < 140 ? "text-[18px] leading-snug" : "text-[15px] leading-relaxed";
  return (
    <>
      {side === "definition" && picture && (
        <img src={picture} alt={text ? "" : "Picture on this card"} draggable={false} className="mx-auto max-h-44 max-w-full rounded-lg object-contain" />
      )}
      {text && <span className={`block font-medium break-words whitespace-pre-line text-ink ${size}`}>{text}</span>}
    </>
  );
}

/** The top of every way to study: back, what it is, and how far along you are. */
export function StudyPage({
  title,
  detail,
  done,
  total,
  tools,
  onExit,
  children,
}: {
  title: string;
  detail?: string;
  /** Leave both out to hide the bar */
  done?: number;
  total?: number;
  tools?: ReactNode;
  onExit: () => void;
  children: ReactNode;
}) {
  const share = total ? Math.round(((done ?? 0) / total) * 100) : 0;
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div className="flex items-center gap-1">
        <button type="button" onClick={onExit} aria-label="Stop studying" className={`${ROUND_BUTTON} -ml-2`}>
          <ArrowLeft className="h-5 w-5" />
        </button>
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-[15px] font-semibold text-ink">{title}</h2>
          {detail && <p className="truncate text-[12px] text-ink-soft">{detail}</p>}
        </div>
        {tools}
      </div>
      {total !== undefined && (
        <div
          role="progressbar"
          aria-label="Progress"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={share}
          className="h-1.5 overflow-hidden rounded-full bg-line/[0.08]"
        >
          <div className="h-full rounded-full bg-[var(--ws-accent)] transition-[width] duration-300" style={{ width: `${share}%` }} />
        </div>
      )}
      {children}
    </div>
  );
}

/** What comes after the last card. */
export function Finish({ title, hint, children }: { title: string; hint?: ReactNode; children: ReactNode }) {
  return (
    <section className={`${PANEL} py-10 text-center`} role="status">
      <p className="text-[22px] font-semibold tracking-tight text-ink">{title}</p>
      {hint && <div className="mx-auto mt-2 max-w-sm text-[13.5px] leading-relaxed text-ink-soft">{hint}</div>}
      <div className="mt-6 flex flex-wrap justify-center gap-2">{children}</div>
    </section>
  );
}

export function ToggleChip({ pressed, onClick, children }: { pressed: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={`max-w-full truncate rounded-full border px-3 py-1 text-[12px] font-medium transition-colors pointer-coarse:py-2 ${
        pressed
          ? "border-transparent bg-[var(--ws-accent)] text-on-accent"
          : "border-line/[0.08] bg-line/[0.03] text-ink-soft hover:text-ink"
      }`}
    >
      {children}
    </button>
  );
}

export function DialogButtons({ onDelete, onCancel, save, disabled }: { onDelete?: () => void; onCancel: () => void; save: string; disabled?: boolean }) {
  return (
    <div className="flex items-center gap-2 pt-1">
      {onDelete && (
        <Button type="button" variant="ghost" className="text-danger" onClick={onDelete}>
          Delete
        </Button>
      )}
      <Button type="button" variant="ghost" className="ml-auto" onClick={onCancel}>
        Cancel
      </Button>
      <Button variant="accent" type="submit" disabled={disabled}>
        {save}
      </Button>
    </div>
  );
}
