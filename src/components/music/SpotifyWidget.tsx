import { Music2, Plus } from "lucide-react";
import type { Music } from "@/hooks/useMusic";
import { usePlayback } from "@/hooks/usePlayback";
import type { Playback } from "@/lib/spotify";
import { Cover, PlayerControls, Progress } from "./PlayerParts";

function SongName({ playback, large }: { playback: Playback; large?: boolean }) {
  return (
    <div className="min-w-0">
      <a
        href={playback.url}
        target="_blank"
        rel="noreferrer"
        className={`font-medium text-ink hover:underline ${
          large ? "line-clamp-2 text-[16px] leading-snug" : "block truncate text-[13px]"
        }`}
      >
        {playback.title}
      </a>
      <p className={`truncate text-ink-soft ${large ? "text-[13px]" : "text-[11px]"}`}>
        {playback.by}
      </p>
      {large && playback.device && (
        <p className="truncate text-[11px] text-ink-muted">On {playback.device}</p>
      )}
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
        small ? (
          <div className="space-y-2">
            <div className="flex min-w-0 items-center gap-3">
              <Cover src={playback.image} className="h-14 w-14 rounded-lg" />
              <SongName playback={playback} />
            </div>
            <PlayerControls playback={playback} command={command} />
            <Progress playback={playback} />
          </div>
        ) : (
          // The cover grows with whatever height the card has
          <div className="min-h-36 flex-1 [container-type:size]">
            <div className="flex h-full items-center gap-4">
              <Cover
                src={playback.cover}
                className="size-[min(100cqh,45cqw)] rounded-xl shadow-[0_10px_28px_rgb(0_0_0/calc(0.4*var(--shadow-k)))]"
              />
              <div className="flex min-w-0 flex-1 flex-col gap-3">
                <SongName playback={playback} large />
                <Progress playback={playback} />
                <PlayerControls playback={playback} command={command} />
              </div>
            </div>
          </div>
        )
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
