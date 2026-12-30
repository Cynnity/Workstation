import { useState } from "react";
import { ImagePlus } from "lucide-react";
import { MAX_TICKETS, readTicketImage, type TicketImage } from "@/lib/tickets";

/** Picks screenshots from the phone's photos. */
export function TicketPicker({
  label,
  name,
  room = MAX_TICKETS,
  onPick,
  className,
}: {
  label: string;
  /** For screen readers, when the label alone doesn't say what it belongs to */
  name?: string;
  room?: number;
  onPick: (tickets: TicketImage[]) => void | Promise<void>;
  className: string;
}) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");

  async function pick(files: File[]) {
    setBusy(true);
    setProblem("");
    try {
      const tickets: TicketImage[] = [];
      for (const file of files.slice(0, room)) tickets.push(await readTicketImage(file));
      if (tickets.length > 0) await onPick(tickets);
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
          multiple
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
