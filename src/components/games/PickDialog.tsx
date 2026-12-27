import { useEffect, useState } from "react";
import { useReducedMotion } from "motion/react";
import { Dices } from "lucide-react";
import { ACCENT_BUTTON, QUIET_BUTTON } from "@/components/hub/parts";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { Game } from "@/types/games";
import { GameCover } from "./GameCover";

const SPINS = 14;

/** Flips through the covers, slower and slower, and stops on one. */
export function PickDialog({ choices, onPlay, onClose }: { choices: Game[]; onPlay: (game: Game) => void; onClose: () => void }) {
  const still = useReducedMotion();
  const [at, setAt] = useState(() => Math.floor(Math.random() * choices.length));
  const [left, setLeft] = useState(still || choices.length === 1 ? 0 : SPINS);
  const game = choices[at % choices.length];

  useEffect(() => {
    if (left === 0) return;
    const timer = window.setTimeout(() => {
      setAt((prev) => prev + 1 + Math.floor(Math.random() * (choices.length - 1)));
      setLeft(left - 1);
    }, 60 + (SPINS - left) ** 2 * 1.6);
    return () => window.clearTimeout(timer);
  }, [left, choices.length]);

  function again() {
    if (still) setAt((prev) => prev + 1 + Math.floor(Math.random() * Math.max(1, choices.length - 1)));
    else setLeft(SPINS);
  }
  const done = left === 0;
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="grid-cols-1 border-line/[0.1] bg-sidebar text-center text-ink sm:max-w-xs">
        <DialogHeader>
          <DialogTitle className="text-center text-lg">What should I play?</DialogTitle>
          <DialogDescription className="text-center text-ink-soft">One from the games you want to play.</DialogDescription>
        </DialogHeader>
        <GameCover game={game} className={`mx-auto w-40 transition-transform duration-300 ${done ? "scale-105 shadow-2xl" : "scale-95"}`} />
        <p aria-live="polite" className="min-h-12 text-[16px] font-semibold text-ink">{done && game.title}</p>
        <div className="grid grid-cols-2 gap-2">
          <Button variant="outline" size="lg" className={QUIET_BUTTON} disabled={!done || choices.length === 1} onClick={again}>
            <Dices /> Again
          </Button>
          <Button size="lg" className={ACCENT_BUTTON} disabled={!done} onClick={() => onPlay(game)}>Play it</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
