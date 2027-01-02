import { Button } from "@/components/ui/button";
import type { reviewSummary } from "@/lib/flashcardReview";

export interface DueCards extends ReturnType<typeof reviewSummary> {
  /** False until there is a set */
  any: boolean;
}

export function FlashcardsWidget({ due, onOpen, onReview }: { due: DueCards; onOpen: () => void; onReview: () => void }) {
  if (!due.any) {
    return (
      <button type="button" onClick={onOpen} className="mt-auto pt-2.5 text-left text-[13px] text-ink-soft hover:text-ink">
        Make your first set of cards
      </button>
    );
  }
  return (
    <div className="mt-auto flex items-end justify-between gap-2 pt-2.5">
      <button type="button" onClick={onOpen} title="Open Flashcards" className="min-w-0 text-left">
        <span className="block font-mono text-3xl font-semibold tracking-tight text-ink">{due.total}</span>
        <span className="block text-[11px] text-ink-soft">
          {due.total === 0 ? "All caught up" : due.total === 1 ? "card to review" : "cards to review"}
        </span>
      </button>
      {due.total > 0 && (
        <Button size="sm" variant="accent" onClick={onReview}>Review</Button>
      )}
    </div>
  );
}
