import { Pause, Play, SkipBack, SkipForward } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useNow } from "@/hooks/useNow";
import type { PlayerCommand } from "@/hooks/usePlayback";
import { pause, resume, skip, type Playback } from "@/lib/spotify";

const CONTROL =
  "flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-ink-soft transition-colors hover:bg-line/[0.08] hover:text-ink";

/** Cover that fades over to the next one when the song changes. */
export function Cover({ src, className }: { src?: string; className: string }) {
  return (
    <div className={`relative shrink-0 overflow-hidden bg-line/[0.05] ${className}`}>
      <AnimatePresence initial={false}>
        {src && (
          <motion.img
            key={src}
            src={src}
            alt=""
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.45 }}
            className="absolute inset-0 h-full w-full object-cover"
          />
        )}
      </AnimatePresence>
    </div>
  );
}

export function Progress({
  playback,
  className = "h-1 rounded-full",
}: {
  playback: Playback;
  className?: string;
}) {
  const now = useNow(1_000);
  const at =
    playback.progressMs + (playback.playing ? Math.max(0, now - playback.at) : 0);
  const percent = Math.min(100, (at / Math.max(1, playback.durationMs)) * 100);
  return (
    <div className={`w-full overflow-hidden bg-line/[0.07] ${className}`} aria-hidden>
      <div
        className="h-full"
        style={{ width: `${percent}%`, backgroundColor: "var(--ws-accent)" }}
      />
    </div>
  );
}

export function PlayerControls({
  playback,
  command,
  previous = true,
}: {
  playback: Playback;
  command: PlayerCommand;
  previous?: boolean;
}) {
  return (
    <div className="flex shrink-0 items-center gap-0.5">
      {previous && (
        <button
          type="button"
          aria-label="Previous song"
          onClick={() => void command(() => skip("previous"))}
          className={CONTROL}
        >
          <SkipBack className="h-4 w-4" />
        </button>
      )}
      <button
        type="button"
        aria-label={playback.playing ? "Pause music" : "Play music"}
        onClick={() =>
          void command(playback.playing ? pause : resume, {
            playing: !playback.playing,
          })
        }
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--ws-accent)] text-on-accent hover:opacity-90"
      >
        {playback.playing ? (
          <Pause className="h-4 w-4" />
        ) : (
          <Play className="h-4 w-4 translate-x-[1px]" />
        )}
      </button>
      <button
        type="button"
        aria-label="Next song"
        onClick={() => void command(() => skip("next"))}
        className={CONTROL}
      >
        <SkipForward className="h-4 w-4" />
      </button>
    </div>
  );
}
