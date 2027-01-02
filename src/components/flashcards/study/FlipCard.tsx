import { useEffect, useRef, type ReactNode } from "react";
import { motion, useMotionValue, useTransform } from "motion/react";
import type { Flashcards } from "@/hooks/useFlashcards";
import type { Flashcard, FlashcardSet } from "@/types/flashcards";
import { SideText, SpeakButton, StarButton } from "../parts";

/** How far a card has to be dragged to count as a swipe */
const FAR = 90;

/** A card that turns over when tapped and, with `onSwipe`, can be thrown to either side. */
export function FlipCard({
  flashcards,
  set,
  card,
  picture,
  definitionFirst,
  turned,
  onTurn,
  onSwipe,
}: {
  flashcards: Flashcards;
  set: FlashcardSet;
  card: Flashcard;
  picture?: string;
  definitionFirst: boolean;
  turned: boolean;
  onTurn: () => void;
  onSwipe?: (known: boolean) => void;
}) {
  const dragged = useRef(false);
  const front = useRef<HTMLButtonElement>(null);
  const back = useRef<HTMLButtonElement>(null);
  const x = useMotionValue(0);
  const tilt = useTransform(x, [-240, 240], [-9, 9]);
  const knowIt = useTransform(x, [20, FAR], [0, 1]);
  const learning = useTransform(x, [-FAR, -20], [1, 0]);

  // Keyboard and screen reader follow the side that is up
  useEffect(() => {
    (turned ? back : front).current?.focus({ preventScroll: true });
  }, [turned]);

  const face = (side: "term" | "definition", isBack: boolean) => {
    const up = isBack === turned;
    return (
      <div
        inert={!up}
        className={`absolute inset-0 rounded-3xl border border-line/[0.1] bg-card shadow-[0_10px_30px_rgb(0_0_0/calc(0.28*var(--shadow-k)))] [backface-visibility:hidden] ${isBack ? "[transform:rotateY(180deg)]" : ""}`}
      >
        <button
          ref={isBack ? back : front}
          type="button"
          aria-label={`${side === "term" ? "Term" : "Definition"}: ${card[side] || "a picture"}. Turn over`}
          onClick={() => {
            if (!dragged.current) onTurn();
          }}
          // It can scroll, so it has to leave sideways swipes to the card itself
          className="h-full w-full touch-pan-y overflow-y-auto rounded-3xl px-6 py-14 text-center select-none"
        >
          <span className="flex min-h-full flex-col items-center justify-center gap-4">
            <SideText card={card} side={side} picture={picture} />
          </span>
        </button>
        <span className="pointer-events-none absolute top-5 left-6 text-[12px] text-ink-muted">
          {side === "term" ? "Term" : "Definition"}
        </span>
        <div className="absolute top-2 right-2 flex">
          <SpeakButton card={card} side={side} set={set} />
          <StarButton card={card} flashcards={flashcards} />
        </div>
      </div>
    );
  };

  const badge = (text: ReactNode, opacity: typeof knowIt, place: string) => (
    <motion.span
      aria-hidden
      style={{ opacity }}
      className={`pointer-events-none absolute bottom-5 z-10 rounded-full bg-[var(--ws-accent)] px-3 py-1 text-[13px] font-semibold text-on-accent ${place}`}
    >
      {text}
    </motion.span>
  );

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.97 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.16 }}
      style={{ x, rotate: tilt }}
      drag={onSwipe ? "x" : false}
      dragDirectionLock
      dragSnapToOrigin
      dragElastic={0.9}
      dragConstraints={{ left: 0, right: 0 }}
      onDragStart={() => {
        dragged.current = true;
      }}
      onDragEnd={(_, { offset, velocity }) => {
        // The click that ends a drag comes right after it
        window.setTimeout(() => (dragged.current = false), 60);
        const thrown = Math.abs(velocity.x) > 500 && Math.abs(offset.x) > 30;
        if (Math.abs(offset.x) > FAR || thrown) onSwipe?.(offset.x > 0);
      }}
      className="relative h-[clamp(15rem,46dvh,25rem)] [perspective:1400px]"
    >
      <motion.div
        initial={false}
        animate={{ rotateY: turned ? 180 : 0 }}
        transition={{ type: "spring", stiffness: 260, damping: 28 }}
        className="absolute inset-0 [transform-style:preserve-3d]"
      >
        {face(definitionFirst ? "definition" : "term", false)}
        {face(definitionFirst ? "term" : "definition", true)}
      </motion.div>
      {/* On the side that stays on screen */}
      {onSwipe && badge("Know it", knowIt, "left-5")}
      {onSwipe && badge("Still learning", learning, "right-5")}
    </motion.div>
  );
}
