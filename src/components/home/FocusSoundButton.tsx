import { useState } from "react";
import { Check, Headphones } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { FOCUS_SOUNDS, type FocusSoundId } from "@/lib/focusSound";

export function FocusSoundButton({
  sound,
  onChoose,
}: {
  sound: FocusSoundId;
  onChoose: (sound: FocusSoundId) => void;
}) {
  const [open, setOpen] = useState(false);
  const on = sound !== "off";
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label="Background sound"
          title="Background sound"
          className={`inline-flex h-8 w-8 items-center justify-center rounded-full border border-line/[0.08] transition-colors hover:bg-line/[0.09] ${
            on ? "bg-[var(--ws-accent-soft)] text-[var(--ws-accent)]" : "bg-line/[0.03] text-ink-soft hover:text-ink"
          }`}
        >
          <Headphones className="h-3.5 w-3.5" />
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-44 gap-0.5 p-1.5">
        <p className="flex h-9 items-center px-2.5 text-[13px] font-semibold text-ink">Background sound</p>
        {FOCUS_SOUNDS.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            aria-pressed={sound === id}
            onClick={() => {
              onChoose(id);
              setOpen(false);
            }}
            className="flex h-9 items-center justify-between rounded-md px-2.5 text-[13px] text-ink hover:bg-line/[0.07]"
          >
            {label}
            {sound === id && <Check className="h-3.5 w-3.5 text-[var(--ws-accent)]" />}
          </button>
        ))}
        <p className="px-2.5 pt-1 pb-1 text-[11px] text-ink-muted">Plays while the timer runs</p>
      </PopoverContent>
    </Popover>
  );
}
