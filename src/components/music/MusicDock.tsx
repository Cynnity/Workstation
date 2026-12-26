import { X } from "lucide-react";
import { embedUrl } from "@/lib/spotify";
import type { PinnedMusic } from "@/types/music";

/** Spotify's own player. It stays mounted, so music plays on between sections. */
export function MusicDock({
  music,
  onClose,
}: {
  music: PinnedMusic;
  onClose: () => void;
}) {
  return (
    <section
      aria-label="Spotify player"
      className="w-[min(22rem,calc(100vw-2rem))] rounded-2xl border border-line/[0.12] bg-popover p-1.5 shadow-[0_14px_38px_rgb(0_0_0/calc(0.55*var(--shadow-k)))]"
    >
      <div className="flex items-center justify-between gap-2 pl-2">
        <p className="truncate text-[11px] text-ink-soft">
          Press play below · {music.title}
        </p>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close the Spotify player"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-ink-soft hover:bg-line/[0.08] hover:text-ink"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
      <iframe
        key={music.id}
        src={embedUrl(music.id)}
        title={`Spotify: ${music.title}`}
        height={80}
        allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
        className="block w-full rounded-xl border-0"
      />
    </section>
  );
}
