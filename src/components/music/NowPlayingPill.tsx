import { useState } from "react";
import { X } from "lucide-react";
import { FloatingPill } from "@/components/FloatingPill";
import { usePlayback } from "@/hooks/usePlayback";
import { Cover, PlayerControls, Progress } from "./PlayerParts";

/** What Spotify is playing, wherever the Home card isn't on screen. */
export function NowPlayingPill({
  visible,
  onOpen,
}: {
  visible: boolean;
  onOpen: () => void;
}) {
  const [closed, setClosed] = useState(false);
  const on = visible && !closed;
  const { playback, error, command } = usePlayback(on);

  return (
    <FloatingPill
      visible={on && playback !== null}
      label="Now playing"
      className="w-[min(20rem,calc(100vw-2rem))] rounded-2xl border-line/[0.12]"
    >
      {playback && (
        <>
          <div className="flex items-center gap-1 p-1.5">
            <button
              type="button"
              onClick={onOpen}
              title="Open on Home"
              className="flex min-w-0 flex-1 items-center gap-2.5 rounded-xl text-left"
            >
              <Cover src={playback.image} className="h-11 w-11 rounded-[10px]" />
              <span className="min-w-0">
                <span className="block truncate text-[13px] font-medium text-ink">
                  {playback.title}
                </span>
                <span className="block truncate text-[11px] text-ink-soft">
                  {error ?? playback.by}
                </span>
              </span>
            </button>
            <PlayerControls playback={playback} command={command} previous={false} />
            <button
              type="button"
              onClick={() => setClosed(true)}
              aria-label="Hide now playing"
              title="Hide until you reopen the app"
              className="flex h-9 w-7 shrink-0 items-center justify-center rounded-lg text-ink-muted hover:bg-line/[0.08] hover:text-ink"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <Progress playback={playback} className="h-[2px]" />
        </>
      )}
    </FloatingPill>
  );
}
