import { useState } from "react";
import { tileColor } from "@/lib/hub";
import { coverUrl } from "@/lib/games";
import type { Game } from "@/types/games";

/** The tall Steam cover, else the small shop picture, else the title. */
export function GameCover({ game, className = "" }: { game: Pick<Game, "title" | "steamId" | "image">; className?: string }) {
  const [broken, setBroken] = useState<string[]>([]);
  const tall = game.steamId && coverUrl(game.steamId);
  const src = [tall, game.image].find((s) => s && !broken.includes(s));
  return (
    <span
      className={`relative block aspect-[2/3] overflow-hidden rounded-xl bg-line/[0.05] ${className}`}
      style={src ? undefined : { backgroundColor: tileColor(game.title) }}
    >
      {src ? (
        <>
          {src !== tall && (
            <img src={src} alt="" aria-hidden className="absolute inset-0 h-full w-full scale-125 object-cover opacity-60 blur-xl" />
          )}
          <img
            key={src}
            src={src}
            alt=""
            loading="lazy"
            decoding="async"
            // Lets the offline cache store it; other shops don't allow that
            crossOrigin={src.includes(".steamstatic.com/") ? "anonymous" : undefined}
            onError={() => setBroken((prev) => [...prev, src])}
            className={`relative h-full w-full ${src === tall ? "object-cover" : "object-contain"}`}
          />
        </>
      ) : (
        <span className="flex h-full items-center justify-center p-2 text-center text-[12px] leading-tight font-semibold text-white [overflow-wrap:anywhere]">
          <span className="line-clamp-4">{game.title}</span>
        </span>
      )}
    </span>
  );
}
