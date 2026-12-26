import { useState } from "react";
import { GalleryVerticalEnd } from "lucide-react";
import type { CardRef } from "@/types/cards";

interface CardImageProps {
  card: Pick<CardRef, "name" | "image" | "imageLarge">;
  large?: boolean;
  className?: string;
}

/** A card's picture in card proportions, or its name when there is none. */
export function CardImage({ card, large = false, className = "" }: CardImageProps) {
  const src = (large && card.imageLarge) || card.image;
  const [brokenSrc, setBrokenSrc] = useState<string>();

  return (
    <div
      className={`relative aspect-[63/88] w-full overflow-hidden rounded-[5%/3.6%] bg-line/[0.05] ${className}`}
    >
      {src && src !== brokenSrc ? (
        <img
          src={src}
          alt=""
          loading="lazy"
          decoding="async"
          // Lets the offline cache store the picture
          crossOrigin="anonymous"
          onError={() => setBrokenSrc(src)}
          className="h-full w-full object-contain"
        />
      ) : (
        <div className="flex h-full flex-col items-center justify-center gap-2 p-3 text-center text-ink-muted">
          <GalleryVerticalEnd aria-hidden className="h-5 w-5" />
          <span className="line-clamp-3 text-[11px]">{card.name}</span>
        </div>
      )}
    </div>
  );
}
