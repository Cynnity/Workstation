import { useEffect, useMemo, useRef, useState } from "react";
import { Check, Copy, ExternalLink } from "lucide-react";
import { ToggleChip } from "@/components/flashcards/parts";
import { FIELD, LABEL } from "@/components/formStyles";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { getTodayDateKey } from "@/config/widgets";
import { askText, cardFolders, PARTS, recentEntries, sectionsOf, type AskSources, type Part } from "@/lib/askClaude";
import { getSetting, setSetting } from "@/lib/db";
import { storage } from "@/lib/storage";

const CHOICE_KEY = "ui.askClaude";
/** What was ticked last time on this device */
interface Remembered {
  off: Part[];
  folders: string[];
}

const IDEAS: { label: string; question: string; needs: Part[] }[] = [
  { label: "Plan my week", question: "Help me plan my week. What should I do first, and when?", needs: ["tasks", "shifts", "classes"] },
  { label: "Quiz me", question: "Quiz me on my flashcards, one question at a time. Tell me if I'm right before the next one.", needs: ["classes"] },
  { label: "Save money", question: "Where can I save money this month?", needs: ["budget"] },
  { label: "Next workout", question: "What should I train next, and how heavy?", needs: ["workouts"] },
  { label: "Check my trip", question: "Look over my trip plan. Is anything too tight, missing or not booked?", needs: ["trip"] },
  { label: "Look back", question: "How did my last two weeks go, and what should I change?", needs: ["habits", "journal"] },
];

const labelOf = (id: Part) => PARTS.find((p) => p.id === id)!.label;

/** Puts parts of the app into text to paste into Claude. Nothing is ever sent from here. */
export function AskClaudeDialog({ data, onClose }: { data: Omit<AskSources, "now" | "journalNotes">; onClose: () => void }) {
  const [now] = useState(() => Date.now());
  const [question, setQuestion] = useState("");
  const [ticked, setTicked] = useState<Part[]>(() => PARTS.filter((p) => !p.careful).map((p) => p.id));
  const [folders, setFolders] = useState<string[]>([]);
  const [notes, setNotes] = useState<Record<string, string> | null>(null);
  /** The text to check, once it's made. `made` is how it was before any edits. */
  const [draft, setDraft] = useState<{ made: string; text: string } | null>(null);
  const [checking, setChecking] = useState(false);
  const [copied, setCopied] = useState<"yes" | "failed" | null>(null);
  const box = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    void getSetting<Remembered | null>(CHOICE_KEY, null).then((last) => {
      if (!last) return;
      setTicked((prev) => prev.filter((p) => !last.off.includes(p)));
      setFolders(last.folders);
    });
  }, []);

  const withJournal = ticked.includes("journal");
  const { journal } = data;
  useEffect(() => {
    if (!withJournal) return;
    let current = true;
    const entries = recentEntries(journal, getTodayDateKey(new Date(now)));
    // An entry that can't be read is shared with its short preview
    const reads = entries.map(async (e) => [e.pageId, await storage.readMarkdown(e.pageId).catch(() => null)] as const);
    void Promise.all(reads).then((all) => {
      if (current) setNotes(Object.fromEntries(all.filter((entry): entry is [string, string] => entry[1] !== null)));
    });
    return () => {
      current = false;
    };
  }, [withJournal, journal, now]);

  const sources = useMemo<AskSources>(() => ({ ...data, now, journalNotes: notes ?? {} }), [data, now, notes]);
  const cards = cardFolders(data);
  const sections = useMemo(() => sectionsOf(sources, []), [sources]);
  const hasAny = (id: Part) => sections[id] !== "" || (id === "classes" && cards.length > 0);
  const parts = ticked.filter(hasAny);
  const picked = folders.filter((id) => cards.some((c) => c.id === id));
  const missing = IDEAS.find((i) => i.question === question)?.needs.filter((n) => hasAny(n) && !parts.includes(n)) ?? [];
  const waiting = withJournal && notes === null;

  function remember(nextTicked: Part[], nextFolders: string[]) {
    setTicked(nextTicked);
    setFolders(nextFolders);
    const off = PARTS.filter((p) => !p.careful && !nextTicked.includes(p.id)).map((p) => p.id);
    void setSetting(CHOICE_KEY, { off, folders: nextFolders } satisfies Remembered);
  }
  const flip = <T,>(items: T[], item: T) => (items.includes(item) ? items.filter((i) => i !== item) : [...items, item]);

  function check() {
    const made = askText({ question, parts, folders: picked }, sources);
    // Your edits stay when nothing else was changed
    if (draft?.made !== made) setDraft({ made, text: made });
    setCopied(null);
    setChecking(true);
  }
  async function copy() {
    if (!draft) return;
    try {
      await navigator.clipboard.writeText(draft.text);
      setCopied("yes");
    } catch {
      box.current?.focus();
      box.current?.select();
      setCopied("failed");
    }
  }

  const edited = draft !== null && draft.text !== draft.made;
  const words = draft?.text.split(/\s+/).filter(Boolean).length ?? 0;
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-lg">
        {checking && draft ? (
          <>
            <DialogHeader>
              <DialogTitle>Check the text</DialogTitle>
              <DialogDescription>
                Nothing has left this device. Changes you make here don’t change your own data.
              </DialogDescription>
            </DialogHeader>
            <div>
              <textarea
                ref={box}
                value={draft.text}
                onChange={(e) => {
                  setDraft({ ...draft, text: e.target.value });
                  setCopied(null);
                }}
                aria-label="The text to copy"
                spellCheck={false}
                className={`${FIELD} h-[42dvh] resize-none leading-relaxed`}
              />
              <p className="mt-1.5 text-[12px] leading-relaxed text-ink-soft">
                {words.toLocaleString()} {words === 1 ? "word" : "words"}. Booking codes and Wi-Fi passwords are already left out. Look
                for any you typed in a note yourself.
              </p>
            </div>
            <p role="status" className="text-[12.5px] leading-relaxed text-ink empty:hidden">
              {copied === "yes" && "Copied. Open Claude and paste it into the message box."}
              {copied === "failed" && "Couldn’t copy it for you. The text is selected, so copy it yourself."}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="ghost" onClick={() => setChecking(false)}>
                Back
              </Button>
              <div className="ml-auto flex gap-2">
                <Button variant={copied === "yes" ? "outline" : "accent"} disabled={!draft.text.trim()} onClick={() => void copy()}>
                  {copied === "yes" ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                  {copied === "yes" ? "Copied" : "Copy"}
                </Button>
                {/* A plain link: the text is never part of the address */}
                <Button asChild variant={copied === "yes" ? "accent" : "outline"}>
                  <a href="https://claude.ai/new" target="_blank" rel="noopener noreferrer">
                    <ExternalLink className="h-4 w-4" />
                    Open Claude
                  </a>
                </Button>
              </div>
            </div>
          </>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>Ask Claude</DialogTitle>
              <DialogDescription>Pick what to share. Next you see the exact text, and nothing is sent by itself.</DialogDescription>
            </DialogHeader>
            <div>
              <label>
                <span className={LABEL}>Your question, if you have one</span>
                <textarea
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  rows={2}
                  placeholder="What do you want to know?"
                  className={`${FIELD} resize-none`}
                />
              </label>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {IDEAS.filter((i) => i.needs.some(hasAny)).map((idea) => (
                  <ToggleChip
                    key={idea.label}
                    pressed={question === idea.question}
                    onClick={() => setQuestion(question === idea.question ? "" : idea.question)}
                  >
                    {idea.label}
                  </ToggleChip>
                ))}
              </div>
              <p role="status" className="mt-2 text-[12.5px] text-warn empty:hidden">
                {missing.length > 0 && `Works best with ${missing.map(labelOf).join(" and ")} ticked too.`}
              </p>
            </div>
            <fieldset>
              <legend className={LABEL}>What to share</legend>
              <ul className="-mx-2">
                {PARTS.map(({ id, label, hint }) => {
                  const any = hasAny(id);
                  const on = parts.includes(id);
                  return (
                    <li key={id}>
                      <label
                        className={`flex min-h-10 items-center gap-3 rounded-lg px-2 py-1.5 ${any ? "cursor-pointer hover:bg-line/[0.05]" : "text-ink-muted"}`}
                      >
                        <input
                          type="checkbox"
                          checked={on}
                          disabled={!any}
                          onChange={() => remember(flip(ticked, id), folders)}
                          className="h-4.5 w-4.5 shrink-0 accent-[var(--ws-accent)]"
                        />
                        <span className="min-w-0 flex-1">
                          <span className={`block text-[13.5px] ${any ? "text-ink" : ""}`}>{label}</span>
                          <span className={`block text-[12px] leading-snug ${any ? "text-ink-soft" : ""}`}>
                            {any ? hint : "Nothing to share right now"}
                          </span>
                        </span>
                      </label>
                      {id === "classes" && on && cards.length > 0 && (
                        <div role="group" aria-label="Flashcards to share" className="flex flex-wrap items-center gap-1.5 pt-0.5 pb-2 pl-[2.375rem]">
                          {cards.map((folder) => (
                            <ToggleChip
                              key={folder.id}
                              pressed={folders.includes(folder.id)}
                              onClick={() => remember(ticked, flip(folders, folder.id))}
                            >
                              {folder.name}, {folder.cards} {folder.cards === 1 ? "card" : "cards"}
                            </ToggleChip>
                          ))}
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            </fieldset>
            {edited && (
              <p className="text-[12.5px] leading-relaxed text-ink-soft">
                If you change anything here, the text is made again without your edits.
              </p>
            )}
            <Button
              variant="accent"
              className="sticky bottom-0 h-10 w-full"
              disabled={waiting || (parts.length === 0 && !question.trim())}
              onClick={check}
            >
              {waiting ? "Reading your journal…" : "See the text"}
            </Button>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
