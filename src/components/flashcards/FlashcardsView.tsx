import { useEffect, useState } from "react";
import { SectionPage } from "@/components/SectionPage";
import type { Flashcards } from "@/hooks/useFlashcards";
import { useTodayKey } from "@/hooks/useNow";
import { usePictures } from "@/hooks/usePictures";
import { reviewList, type reviewSummary } from "@/lib/flashcardReview";
import { flashcardPictures } from "@/lib/flashcards";
import type { HubClass } from "@/types/hub";
import type { WorkspaceItem } from "@/types/records";
import { Library } from "./Library";
import { SetPage, type Mode } from "./SetPage";
import { FlipStudy } from "./study/FlipStudy";
import { LearnStudy } from "./study/LearnStudy";
import { MatchStudy } from "./study/MatchStudy";
import { ReviewStudy } from "./study/ReviewStudy";
import { TestStudy } from "./study/TestStudy";

/** Opens today's review instead of a set or folder */
export const REVIEW = "review";

export function FlashcardsView({
  flashcards,
  classes,
  tasks,
  due,
  openRequest,
  onOpenHandled,
}: {
  flashcards: Flashcards;
  classes: HubClass[];
  tasks: WorkspaceItem[];
  due: ReturnType<typeof reviewSummary>;
  /** A set, a card, a folder, or REVIEW */
  openRequest: string | null;
  onOpenHandled: () => void;
}) {
  const today = useTodayKey();
  const { sets, folders } = flashcards;
  const [setId, setSetId] = useState<string | null>(null);
  const [mode, setMode] = useState<Mode | null>(null);
  const [folder, setFolder] = useState<string | null>(null);
  const [starredOnly, setStarredOnly] = useState(false);

  useEffect(() => {
    if (!openRequest) return;
    const found = sets.find((s) => s.id === openRequest || s.cards.some((c) => c.id === openRequest));
    setSetId(found?.id ?? null);
    setMode(openRequest === REVIEW ? "review" : null);
    setStarredOnly(false);
    if (folders.some((f) => f.id === openRequest)) setFolder(openRequest);
    onOpenHandled();
  }, [openRequest, sets, folders, onOpenHandled]);

  // It may have been deleted on another device
  const set = sets.find((s) => s.id === setId);
  const screen = `${set?.id}-${mode}`;
  useEffect(() => {
    document.querySelector("main")?.scrollTo({ top: 0 });
  }, [screen]);

  const reviewing = !set && mode === "review";
  const pictures = usePictures(
    flashcardPictures,
    (set?.cards ?? (reviewing ? reviewList(sets, flashcards.progress, tasks, today).map((r) => r.card) : [])).flatMap((c) => c.picture ?? []),
  );

  function openSet(id: string) {
    setSetId(id);
    setMode(null);
    setStarredOnly(false);
  }

  const exit = () => setMode(null);
  if (mode === "review") {
    return (
      <SectionPage key="review">
        <ReviewStudy flashcards={flashcards} tasks={tasks} onlySet={set} pictures={pictures} onExit={exit} />
      </SectionPage>
    );
  }
  if (set && mode) {
    const cards = starredOnly ? set.cards.filter((c) => flashcards.cardProgress.get(c.id)?.starred) : set.cards;
    const props = { flashcards, set, cards, pictures, onExit: exit };
    return (
      <SectionPage key={mode}>
        {mode === "flip" && <FlipStudy {...props} />}
        {mode === "learn" && <LearnStudy {...props} />}
        {mode === "test" && <TestStudy {...props} />}
        {mode === "match" && <MatchStudy {...props} />}
      </SectionPage>
    );
  }
  return (
    <SectionPage key={set?.id ?? "library"}>
      {set ? (
        <SetPage
          flashcards={flashcards}
          set={set}
          tasks={tasks}
          today={today}
          pictures={pictures}
          starredOnly={starredOnly}
          onStarredOnly={setStarredOnly}
          onStudy={setMode}
          onOpenSet={openSet}
          onBack={() => setSetId(null)}
        />
      ) : (
        <Library
          flashcards={flashcards}
          classes={classes}
          tasks={tasks}
          today={today}
          due={due}
          folder={folder}
          onFolder={setFolder}
          onOpenSet={openSet}
          onReview={() => setMode("review")}
        />
      )}
    </SectionPage>
  );
}
