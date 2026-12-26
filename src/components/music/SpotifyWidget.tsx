import { Music2, Pause, Play, Plus, SkipBack, SkipForward } from "lucide-react";
import { useNow } from "@/hooks/useNow";
import type { Music } from "@/hooks/useMusic";
import { usePlayback } from "@/hooks/usePlayback";
import { pause, resume, skip, type Playback } from "@/lib/spotify";

const CONTROL =
  "flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-ink-soft transition-colors hover:bg-line/[0.08] hover:text-ink";

function Progress({ playback }: { playback: Playback }) {
  const now = useNow(1_000);
  const at =
    playback.progressMs + (playback.playing ? Math.max(0, now - playback.at) : 0);
  const percent = Math.min(100, (at / Math.max(1, playback.durationMs)) * 100);
  return (
    <div className="h-1 w-full overflow-hidden rounded-full bg-line/[0.07]" aria-hidden>
      <div
        className="h-full rounded-full"
        style={{ width: `${percent}%`, backgroundColor: "var(--ws-accent)" }}
      />
    </div>
  );
}

export function SpotifyWidget({
  music,
  small,
  onOpen,
}: {
  music: Music;
  small: boolean;
  onOpen: () => void;
}) {
  const { playback, error, command } = usePlayback(music.connected);
  const { pins } = music;

  return (
    <div className="mt-3 flex flex-1 flex-col justify-end gap-3">
      {playback ? (
        <div className="space-y-2.5">
          <div className={small ? "space-y-1" : "flex items-center gap-3"}>
            <div className="flex min-w-0 flex-1 items-center gap-3">
              {playback.image && (
                <img
                  src={playback.image}
                  alt=""
                  className="h-11 w-11 shrink-0 rounded-lg object-cover"
                />
              )}
              <div className="min-w-0">
                <a
                  href={playback.url}
                  target="_blank"
                  rel="noreferrer"
                  className="block truncate text-[13px] font-medium text-ink hover:underline"
                >
                  {playback.title}
                </a>
                <p className="truncate text-[11px] text-ink-soft">
                  {playback.by}
                  {!small && playback.device && ` · ${playback.device}`}
                </p>
              </div>
            </div>
            <div className="flex shrink-0 items-center">
              <button
                type="button"
                aria-label="Previous song"
                onClick={() => void command(() => skip("previous"))}
                className={CONTROL}
              >
                <SkipBack className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label={playback.playing ? "Pause" : "Play"}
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
          </div>
          <Progress playback={playback} />
        </div>
      ) : (
        <p className="text-[12px] text-ink-soft">
          {music.connected
            ? pins.length > 0
              ? "Nothing playing. Pick something:"
              : "Nothing playing right now."
            : pins.length > 0
              ? "Tap to play it here."
              : "Add a playlist, album or podcast to play it from Home."}
        </p>
      )}
      {error && (
        <p role="status" className="text-[11px] text-ink-muted">
          {error}
        </p>
      )}

      <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
        {pins.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => void music.play(item)}
            title={item.title}
            aria-label={`Play ${item.title}`}
            className="flex h-11 max-w-44 shrink-0 items-center gap-2 rounded-lg border border-line/[0.08] bg-line/[0.03] pr-3 text-left hover:border-line/[0.18] hover:bg-line/[0.06]"
          >
            {item.image ? (
              <img
                src={item.image}
                alt=""
                loading="lazy"
                className="h-full w-11 shrink-0 rounded-l-[7px] object-cover"
              />
            ) : (
              <span className="flex w-9 justify-center">
                <Music2 className="h-4 w-4 text-ink-muted" />
              </span>
            )}
            <span className="truncate text-[12px] text-ink">{item.title}</span>
          </button>
        ))}
        <button
          type="button"
          onClick={onOpen}
          aria-label="Add or connect Spotify"
          title="Add or connect Spotify"
          className="flex h-11 min-w-11 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-dashed border-line/[0.16] px-3 text-[12px] font-medium text-ink-soft hover:text-ink"
        >
          <Plus className="h-4 w-4" />
          {pins.length === 0 && "Add music"}
        </button>
      </div>
    </div>
  );
}
