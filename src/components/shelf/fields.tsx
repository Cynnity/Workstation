import { useState } from "react";
import { BookOpen } from "lucide-react";
import { FIELD, LABEL } from "@/components/formStyles";
import type { Price } from "@/types/shelf";

export interface PriceText {
  amount: string;
  currency: Price[1];
}

export const priceText = (paid: Price | undefined, currency: Price[1]): PriceText =>
  paid ? { amount: String(paid[0]), currency: paid[1] } : { amount: "", currency };

/** Undefined when nothing was typed. Yen has no cents. */
export function readPrice({ amount, currency }: PriceText): Price | undefined {
  const value = Number(amount);
  if (amount.trim() === "" || !Number.isFinite(value) || value < 0) return undefined;
  return [currency === "JPY" ? Math.round(value) : Math.round(value * 100) / 100, currency];
}

export function PriceField({ label, value, onChange }: { label: string; value: PriceText; onChange: (value: PriceText) => void }) {
  return (
    <div>
      <label>
        <span className={LABEL}>{label}</span>
        <span className="flex gap-1.5">
          <input
            type="number"
            inputMode="decimal"
            min={0}
            step="any"
            value={value.amount}
            onChange={(e) => onChange({ ...value, amount: e.target.value })}
            className={FIELD}
          />
          <select
            aria-label="Currency"
            value={value.currency}
            onChange={(e) => onChange({ ...value, currency: e.target.value as Price[1] })}
            className={`${FIELD} !w-auto shrink-0`}
          >
            <option value="USD">$</option>
            <option value="JPY">¥</option>
          </select>
        </span>
      </label>
    </div>
  );
}

/** A cover in book proportions, or a book when there is none. The title is always next to it. */
export function Cover({ image, className }: { image?: string; className: string }) {
  const [broken, setBroken] = useState<string>();
  return (
    <span className={`relative block aspect-[2/3] shrink-0 overflow-hidden rounded-md bg-line/[0.06] ${className}`}>
      {image && image !== broken ? (
        <img
          src={image}
          alt=""
          loading="lazy"
          decoding="async"
          // Lets the offline cache store the picture
          crossOrigin={image.startsWith("http") ? "anonymous" : undefined}
          onError={() => setBroken(image)}
          className="h-full w-full object-cover"
        />
      ) : (
        <span className="flex h-full items-center justify-center text-ink-muted">
          <BookOpen aria-hidden className="h-4 w-4" />
        </span>
      )}
    </span>
  );
}
