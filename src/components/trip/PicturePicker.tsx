import { useState } from "react";
import { ImagePlus } from "lucide-react";
import type { Picture } from "@/lib/pictures";

/** Picks photos or screenshots from the phone. */
export function PicturePicker({
  label,
  name,
  room,
  read,
  onPick,
  className,
}: {
  label: string;
  /** For screen readers, when the label alone doesn't say what it belongs to */
  name?: string;
  /** How many can be picked at most */
  room: number;
  /** Makes the picture small enough to save */
  read: (file: Blob) => Promise<Picture>;
  onPick: (pictures: Picture[]) => void | Promise<void>;
  className: string;
}) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");

  async function pick(files: File[]) {
    setBusy(true);
    setProblem("");
    try {
      const pictures: Picture[] = [];
      for (const file of files.slice(0, room)) pictures.push(await read(file));
      if (pictures.length > 0) await onPick(pictures);
    } catch (err) {
      setProblem(err instanceof Error ? err.message : "Couldn't save that picture.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <label className={`cursor-pointer focus-within:outline-2 focus-within:outline-[var(--ws-accent)] ${className}`}>
        <ImagePlus className="h-3.5 w-3.5 shrink-0" />
        {busy ? "Saving…" : label}
        <input
          type="file"
          accept="image/*"
          multiple={room > 1}
          disabled={busy}
          aria-label={name ?? label}
          className="sr-only"
          onChange={(e) => {
            const files = [...(e.target.files ?? [])];
            // So the same picture can be picked again
            e.target.value = "";
            void pick(files);
          }}
        />
      </label>
      {problem && <p role="alert" className="mt-1 text-[12px] text-danger">{problem}</p>}
    </>
  );
}
