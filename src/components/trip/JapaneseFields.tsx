import { useState } from "react";
import { Languages } from "lucide-react";
import { Button } from "@/components/ui/button";
import { lookupJapanesePlace } from "@/lib/liveApis";
import { FIELD, LABEL } from "@/components/formStyles";

interface JapaneseText {
  nameJa?: string;
  addressJa?: string;
}

interface JapaneseFieldsProps {
  query: string;
  city: string;
  value: JapaneseText;
  onChange: (patch: JapaneseText) => void;
}

/** Name and address in Japanese, typed in or looked up. */
export function JapaneseFields({
  query,
  city,
  value,
  onChange,
}: JapaneseFieldsProps) {
  const [status, setStatus] = useState<string | null>(null);
  const [searching, setSearching] = useState(false);

  async function handleLookup() {
    setSearching(true);
    try {
      const place = await lookupJapanesePlace(query, city);
      if (place) onChange({ nameJa: place.name, addressJa: place.address });
      setStatus(
        place
          ? "Filled in from OpenStreetMap. Check it against your booking."
          : "Nothing found. You can paste it from the place’s website.",
      );
    } catch {
      setStatus("The lookup needs a connection. Try again later.");
    } finally {
      setSearching(false);
    }
  }

  return (
    <fieldset className="space-y-2 rounded-xl border border-line/[0.08] p-3">
      <legend className="px-1 text-[11px] font-medium text-ink-soft">
        In Japanese, to show to a driver
      </legend>
      <label className="block">
        <span className={LABEL}>Name</span>
        <input
          type="text"
          lang="ja"
          value={value.nameJa ?? ""}
          onChange={(e) => onChange({ nameJa: e.target.value })}
          className={FIELD}
        />
      </label>
      <label className="block">
        <span className={LABEL}>Address</span>
        <textarea
          rows={2}
          lang="ja"
          value={value.addressJa ?? ""}
          onChange={(e) => onChange({ addressJa: e.target.value })}
          className={`${FIELD} resize-y`}
        />
      </label>
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={searching || !query.trim()}
        onClick={() => void handleLookup()}
        className="gap-1.5 border-line/[0.12] bg-line/[0.04]"
      >
        <Languages className="h-3.5 w-3.5" />
        {searching ? "Looking up…" : "Look up"}
      </Button>
      <p role="status" className="text-[11px] text-ink-soft empty:hidden">
        {status}
      </p>
    </fieldset>
  );
}
