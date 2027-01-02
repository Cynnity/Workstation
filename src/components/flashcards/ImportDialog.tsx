import { useMemo, useState } from "react";
import { FileUp } from "lucide-react";
import { FIELD, LABEL } from "@/components/formStyles";
import { useToast } from "@/components/ToastProvider";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { Flashcards } from "@/hooks/useFlashcards";
import { guessSeparator, importCards, mergeCards, type ImportProblem } from "@/lib/flashcards";
import { readTextFile } from "@/lib/textFile";
import { count } from "./parts";

const MAX_FILE_BYTES = 5 * 1024 * 1024;
const SHOWN = 50;
const OWN = "own";

const SEPARATORS: [value: string, name: string][] = [
  ["\t", "Tab"],
  [",", "Comma"],
  [";", "Semicolon"],
  [" - ", "Dash ( - )"],
  [": ", "Colon"],
  [" = ", "Equals sign"],
];
const BETWEEN: [value: string, name: string][] = [
  ["\n", "New line"],
  ["\n\n", "Empty line"],
  [";", "Semicolon"],
];

const REASONS: Record<ImportProblem["reason"], string> = {
  separator: "nothing separates a term from a definition",
  term: "no term",
  definition: "no definition",
};

function SeparatorField({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: [string, string][];
  onChange: (value: string) => void;
}) {
  const known = options.some(([v]) => v === value);
  const [own, setOwn] = useState(!known);
  return (
    <div className="min-w-0">
      <label className="block">
        <span className={LABEL}>{label}</span>
        <select
          value={own || !known ? OWN : value}
          onChange={(e) => {
            setOwn(e.target.value === OWN);
            onChange(e.target.value === OWN ? "" : e.target.value);
          }}
          className={FIELD}
        >
          {options.map(([v, name]) => (
            <option key={name} value={v}>{name}</option>
          ))}
          <option value={OWN}>Something else</option>
        </select>
      </label>
      {(own || !known) && (
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-label={`${label}: type it here`}
          placeholder="Type it here"
          autoCapitalize="none"
          className={`${FIELD} mt-1.5`}
        />
      )}
    </div>
  );
}

export function ImportDialog({
  flashcards,
  startSet,
  startFolder,
  onDone,
  onClose,
}: {
  flashcards: Flashcards;
  /** The set to import into; a new one when missing */
  startSet?: string;
  startFolder?: string;
  onDone: (setId: string) => void;
  onClose: () => void;
}) {
  const { show } = useToast();
  const [text, setText] = useState("");
  const [separator, setSeparator] = useState("\t");
  const [between, setBetween] = useState("\n");
  const [chosen, setChosen] = useState(false);
  const [target, setTarget] = useState(startSet ?? "");
  const [title, setTitle] = useState("");
  const [problem, setProblem] = useState("");
  const set = flashcards.sets.find((s) => s.id === target);

  const result = useMemo(
    () => (text.trim() && separator && between ? importCards(text, { separator, between }) : null),
    [text, separator, between],
  );
  const effect = useMemo(
    () => (result && set ? mergeCards(set.id, set.cards, result.cards) : null),
    [result, set],
  );
  const cards = result?.cards ?? [];

  function take(next: string) {
    setText(next);
    setProblem("");
    // A separator picked by hand stays
    if (!chosen) setSeparator(guessSeparator(next));
  }

  async function pick(file: File | undefined) {
    if (!file) return;
    if (file.size > MAX_FILE_BYTES) return setProblem("This file is over 5 MB. Split it into smaller ones.");
    try {
      const contents = await readTextFile(file);
      if (!contents.trim() || contents.includes("\u0000")) {
        return setProblem("There’s no text in this file. Choose a .txt or .csv file, or paste the text instead.");
      }
      take(contents);
      if (!title.trim()) setTitle(file.name.replace(/\.[^.]+$/, ""));
    } catch {
      setProblem("This file couldn’t be read.");
    }
  }

  const needsTitle = !set && !title.trim();
  function save(e: React.FormEvent) {
    e.preventDefault();
    if (cards.length === 0 || needsTitle) return;
    if (set && effect) {
      flashcards.importInto(set.id, cards);
      show({
        key: "flashcards",
        message: `${set.title}: ${effect.added} added, ${effect.changed} updated`,
        detail: "What you know about the other cards is kept.",
        durationMs: 8_000,
      });
      onDone(set.id);
    } else {
      onDone(flashcards.createSet({ title: title.trim(), folderId: startFolder }, cards));
      show({ key: "flashcards", message: `${count(cards.length, "card")} imported`, durationMs: 6_000 });
    }
    onClose();
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Import cards</DialogTitle>
          <DialogDescription className="text-ink-soft">
            One card per line: the term, a tab, then the definition. Nothing is added until you confirm.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={save} className="min-w-0 space-y-3">
          <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-line/[0.16] px-4 py-3 text-[12px] font-medium text-ink focus-within:border-line/[0.4] hover:bg-line/[0.04]">
            <FileUp className="h-4 w-4" />
            Choose a text file
            <input
              type="file"
              accept=".txt,.csv,.tsv,text/plain,text/csv,text/tab-separated-values"
              className="sr-only"
              onChange={(e) => {
                void pick(e.target.files?.[0]);
                // Lets the same file be picked again
                e.target.value = "";
              }}
            />
          </label>
          <label className="block">
            <span className={LABEL}>Or paste them here</span>
            <textarea rows={4} value={text} onChange={(e) => take(e.target.value)} spellCheck={false} placeholder={"cell\tsmallest unit of life"} className={`${FIELD} resize-y`} />
          </label>
          {problem && <p role="alert" className="text-[12px] text-danger">{problem}</p>}

          <div className="grid grid-cols-2 gap-3">
            <SeparatorField
              // Starts over when another separator was worked out from the text
              key={chosen ? "chosen" : separator}
              label="Between term and definition"
              value={separator}
              options={SEPARATORS}
              onChange={(value) => {
                setChosen(true);
                setSeparator(value);
              }}
            />
            <SeparatorField label="Between cards" value={between} options={BETWEEN} onChange={setBetween} />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            {flashcards.sets.length > 0 && (
              <label className="block min-w-0">
                <span className={LABEL}>Add to</span>
                <select value={target} onChange={(e) => setTarget(e.target.value)} className={FIELD}>
                  <option value="">A new set</option>
                  {flashcards.sets.map((s) => (
                    <option key={s.id} value={s.id}>{s.title}</option>
                  ))}
                </select>
              </label>
            )}
            {!set && (
              <label className="block min-w-0">
                <span className={LABEL}>Name of the new set</span>
                <input type="text" maxLength={100} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Chapter 3" className={FIELD} />
              </label>
            )}
          </div>

          {result && (
            <div className="space-y-3">
              <p role="status" className="text-[13px] text-ink">
                {count(cards.length, "card")} found
                {effect && `: ${effect.added} new, ${effect.changed} updated, ${effect.same} the same`}
                {result.copies > 0 && `. ${count(result.copies, "exact copy", "exact copies")} left out`}
              </p>
              {result.problems.length > 0 && (
                <details open className="rounded-xl border border-line/[0.1] px-3 py-2 text-[12.5px]">
                  <summary className="cursor-pointer font-medium text-warn">
                    {count(result.problems.length, "line")} couldn’t be read
                  </summary>
                  <ul className="mt-2 max-h-36 space-y-1.5 overflow-y-auto">
                    {result.problems.slice(0, SHOWN).map((p) => (
                      <li key={p.line} className="text-ink-soft">
                        <span className="block truncate text-ink">{p.text}</span>
                        Line {p.line}: {REASONS[p.reason]}
                      </li>
                    ))}
                    {result.problems.length > SHOWN && <li className="text-ink-muted">and {result.problems.length - SHOWN} more</li>}
                  </ul>
                </details>
              )}
              {cards.length > 0 && (
                <ul aria-label="Preview" tabIndex={0} className="max-h-56 divide-y divide-line/[0.06] overflow-y-auto rounded-xl border border-line/[0.08] bg-canvas px-3">
                  {cards.slice(0, SHOWN).map((c, i) => (
                    <li key={i} className="grid grid-cols-[2fr_3fr] gap-3 py-2 text-[12.5px]">
                      <span className="min-w-0 font-medium break-words text-ink">{c.term}</span>
                      <span className="min-w-0 break-words whitespace-pre-line text-ink-soft">{c.definition}</span>
                    </li>
                  ))}
                  {cards.length > SHOWN && <li className="py-2 text-[12px] text-ink-muted">and {(cards.length - SHOWN).toLocaleString()} more</li>}
                </ul>
              )}
            </div>
          )}

          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
            <Button variant="accent" type="submit" disabled={cards.length === 0 || needsTitle}>
              {cards.length > 0 ? `Import ${count(cards.length, "card")}` : "Import"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
