import { useState } from "react";
import { FIELD, LABEL } from "@/components/trip/formStyles";
import { Button } from "@/components/ui/button";
import { formatCurrency } from "@/lib/budget";
import { finishLabel } from "@/lib/cards";
import { CARD_CONDITIONS, type CardCondition, type CardItem } from "@/types/cards";

const CONDITION_NAMES: Record<CardCondition, string> = {
  NM: "Near mint",
  LP: "Lightly played",
  MP: "Moderately played",
  HP: "Heavily played",
  DMG: "Damaged",
  Graded: "Graded (PSA, BGS, CGC…)",
};

export type CardDetails = Pick<
  CardItem,
  | "finish" | "condition" | "qty" | "paidUsd" | "customUsd" | "notes" | "wish" | "targetUsd"
>;

interface CardFormProps {
  initial: CardDetails;
  finishes: string[];
  usd: Record<string, number>;
  /** Text for the main button, given whether this is a wishlist card */
  submitLabel: (wish: boolean) => string;
  onSubmit: (details: CardDetails) => void;
  onCancel: () => void;
  cancelLabel: string;
}

const toText = (value?: number) => (value === undefined ? "" : String(value));

function toMoney(text: string): number | undefined {
  const value = Number.parseFloat(text);
  return Number.isFinite(value) && value >= 0 ? value : undefined;
}

export function CardForm({
  initial,
  finishes,
  usd,
  submitLabel,
  onSubmit,
  onCancel,
  cancelLabel,
}: CardFormProps) {
  const [wish, setWish] = useState(Boolean(initial.wish));
  const [finish, setFinish] = useState(initial.finish);
  const [condition, setCondition] = useState(initial.condition);
  const [qty, setQty] = useState(String(initial.qty));
  const [paid, setPaid] = useState(toText(initial.paidUsd));
  const [custom, setCustom] = useState(toText(initial.customUsd));
  const [target, setTarget] = useState(toText(initial.targetUsd));
  const [notes, setNotes] = useState(initial.notes ?? "");
  const graded = condition === "Graded";
  const options = finishes.includes(finish) ? finishes : [finish, ...finishes];

  const money = (
    label: string,
    value: string,
    onChange: (value: string) => void,
    placeholder: string,
  ) => (
    <label className="min-w-0">
      <span className={LABEL}>{label}</span>
      <input
        type="number"
        inputMode="decimal"
        min={0}
        step="any"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={FIELD}
      />
    </label>
  );

  return (
    <form
      className="grid min-w-0 content-start gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit({
          finish,
          condition,
          qty: Math.max(1, Math.trunc(Number(qty)) || 1),
          paidUsd: wish ? undefined : toMoney(paid),
          customUsd: wish ? undefined : toMoney(custom),
          targetUsd: wish ? toMoney(target) : undefined,
          notes: notes.trim() || undefined,
          wish: wish || undefined,
        });
      }}
    >
      <div
        role="group"
        aria-label="Where to keep this card"
        className="grid grid-cols-2 gap-1 rounded-lg border border-line/[0.08] bg-canvas p-1"
      >
        {[false, true].map((option) => (
          <button
            key={String(option)}
            type="button"
            aria-pressed={wish === option}
            onClick={() => setWish(option)}
            className={`rounded-md px-2 py-1.5 text-[12px] font-medium transition-colors ${
              wish === option ? "bg-line/[0.1] text-ink" : "text-ink-soft hover:text-ink"
            }`}
          >
            {option ? "Wishlist" : "I own it"}
          </button>
        ))}
      </div>

      <label className="min-w-0">
        <span className={LABEL}>Version</span>
        <select value={finish} onChange={(e) => setFinish(e.target.value)} className={FIELD}>
          {options.map((option) => (
            <option key={option} value={option}>
              {finishLabel(option)}
              {usd[option] !== undefined && ` · ${formatCurrency(usd[option], true)}`}
            </option>
          ))}
        </select>
      </label>

      <div className="grid grid-cols-[minmax(0,1fr)_5rem] gap-3">
        <label className="min-w-0">
          <span className={LABEL}>Condition</span>
          <select
            value={condition}
            onChange={(e) => setCondition(e.target.value as CardCondition)}
            className={FIELD}
          >
            {CARD_CONDITIONS.map((c) => (
              <option key={c} value={c}>
                {CONDITION_NAMES[c]}
              </option>
            ))}
          </select>
        </label>
        <label className="min-w-0">
          <span className={LABEL}>Quantity</span>
          <input
            type="number"
            inputMode="numeric"
            min={1}
            step={1}
            value={qty}
            onFocus={(e) => e.target.select()}
            onChange={(e) => setQty(e.target.value)}
            className={FIELD}
          />
        </label>
      </div>

      {wish ? (
        money("Tell me when it costs ($)", target, setTarget, "Target price")
      ) : (
        <div className="grid grid-cols-2 gap-3">
          {money("Paid per card ($)", paid, setPaid, "Optional")}
          {money("Your own value ($)", custom, setCustom, graded ? "Slab value" : "Use market")}
        </div>
      )}
      {!wish && condition !== "NM" && custom === "" && (
        <p className="text-[11px] leading-relaxed text-ink-soft">
          Market prices are for ungraded cards in near mint condition. Enter your
          own value to count this one differently.
        </p>
      )}

      <label className="min-w-0">
        <span className={LABEL}>Notes</span>
        <input
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder={graded ? "PSA 10, cert number…" : "Binder, trade, signed…"}
          className={FIELD}
        />
      </label>

      <div className="mt-1 flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onCancel}>
          {cancelLabel}
        </Button>
        <Button
          type="submit"
          className="bg-[var(--ws-accent)] text-on-accent hover:brightness-110"
        >
          {submitLabel(wish)}
        </Button>
      </div>
    </form>
  );
}
