import { useState, type ComponentProps } from "react";

interface NumberInputProps
  extends Omit<ComponentProps<"input">, "value" | "onChange" | "type" | "min"> {
  value: number;
  min?: number;
  integer?: boolean;
  onValueChange: (value: number) => void;
}

/**
 * Number field that keeps what you type while you type it. Clearing the field
 * or typing "1." doesn't snap to 0; an unfinished value reverts on blur.
 */
export function NumberInput({
  value,
  min = 0,
  integer = false,
  onValueChange,
  ...props
}: NumberInputProps) {
  const [draft, setDraft] = useState<string | null>(null);

  return (
    <input
      {...props}
      type="number"
      inputMode={integer ? "numeric" : "decimal"}
      min={min}
      value={draft ?? String(value)}
      onFocus={(e) => e.target.select()}
      onChange={(e) => {
        setDraft(e.target.value);
        const parsed = Number.parseFloat(e.target.value);
        const next = integer ? Math.trunc(parsed) : parsed;
        if (Number.isFinite(next) && next >= min) onValueChange(next);
      }}
      onBlur={() => setDraft(null)}
    />
  );
}
