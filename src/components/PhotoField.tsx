import { X } from "lucide-react";
import { PicturePicker } from "@/components/trip/PicturePicker";
import type { Picture } from "@/lib/pictures";

/** One photo in a form: shows it, changes it or takes it off. */
export function PhotoField({
  image,
  alt,
  label = "Add a photo",
  read,
  onPick,
  onRemove,
}: {
  image?: string;
  alt: string;
  label?: string;
  read: (file: Blob) => Promise<Picture>;
  onPick: (picture: Picture) => void;
  onRemove: () => void;
}) {
  return (
    <div className="flex items-center gap-4">
      {image && (
        <div className="relative">
          <img src={image} alt={alt} className="h-20 w-20 rounded-lg object-cover" />
          <button
            type="button"
            onClick={onRemove}
            aria-label="Remove photo"
            className="absolute -top-2 -right-2 flex h-8 w-8 items-center justify-center rounded-full border border-line/[0.16] bg-canvas text-ink"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
      <div>
        <PicturePicker
          label={image ? "Change photo" : label}
          room={1}
          read={read}
          onPick={([picked]) => onPick(picked)}
          className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-line/[0.12] px-3 text-[12px] font-medium text-ink hover:bg-line/[0.05]"
        />
      </div>
    </div>
  );
}
