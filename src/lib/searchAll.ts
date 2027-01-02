import { plain } from "@/lib/cards";
import type { AnimeShow } from "@/types/anime";
import type { ExpenseEntry } from "@/types/budget";
import type { CardItem } from "@/types/cards";
import type { FlashcardSet } from "@/types/flashcards";
import type { NotebookPage } from "@/types/notebooks";
import type { HubState } from "@/types/hub";
import type { Game } from "@/types/games";
import type { Habit } from "@/types/life";
import type { WorkspaceItem } from "@/types/records";
import type { ShelfState } from "@/types/shelf";
import type { ShoppingItem } from "@/types/shopping";
import type { TripState } from "@/types/trip";
import { formatCurrency } from "@/lib/budget";
import { STATUS_LABEL } from "@/lib/games";
import { hostOf } from "@/lib/hub";
import { formatRanges, LANGUAGES, progressOf, volumesOf } from "@/lib/shelf";
import { formatDay } from "@/lib/when";

export type FoundKind =
  | "task"
  | "journal"
  | "card"
  | "expense"
  | "stop"
  | "booking"
  | "buy"
  | "manga"
  | "merch"
  | "flashcards"
  | "flashcard"
  | "page"
  | "show"
  | "habit"
  | "link"
  | "class"
  | "wish"
  | "game";

export interface Found {
  kind: FoundKind;
  id: string;
  title: string;
  detail: string;
  /** The day it belongs to, if any */
  date?: string;
  /** Opened straight away instead of a section */
  url?: string;
}

export interface SearchSources {
  tasks: WorkspaceItem[];
  journal: WorkspaceItem[];
  cards: CardItem[];
  expenses: ExpenseEntry[];
  trip: TripState;
  shopping: ShoppingItem[];
  shelf: Pick<ShelfState, "series" | "volumes" | "merch">;
  flashcards: FlashcardSet[];
  pages: NotebookPage[];
  /** Names of the notebooks by their id */
  books: Map<string, string>;
  shows: AnimeShow[];
  habits: Habit[];
  hub: Pick<HubState, "links" | "classes" | "wishes">;
  games: Game[];
}

/** Everything in the app whose words match, best and newest first. */
export function searchAll(query: string, from: SearchSources, limit = 8): Found[] {
  const words = plain(query).split(/\s+/).filter(Boolean);
  if (words.join("").length < 2) return [];

  const hits: { found: Found; score: number }[] = [];
  const consider = (found: Found, extra = "") => {
    const title = plain(found.title);
    const all = `${title} ${plain(extra)}`;
    if (!words.every((w) => all.includes(w))) return;
    const inTitle = words.every((w) => title.includes(w));
    const starts = title.startsWith(words[0]);
    hits.push({ found, score: (inTitle ? 2 : 0) + (starts ? 1 : 0) });
  };

  for (const t of from.tasks) {
    consider(
      { kind: "task", id: t.id, title: t.title, detail: formatDay(t.date), date: t.date },
      `${t.tag} ${t.excerpt}`,
    );
  }
  for (const j of from.journal) {
    consider(
      { kind: "journal", id: j.id, title: j.title, detail: formatDay(j.date), date: j.date },
      `${j.tag} ${j.excerpt}`,
    );
  }
  for (const c of from.cards) {
    consider(
      { kind: "card", id: c.id, title: c.name, detail: `${c.setName} ${c.number}`.trim() },
      `${c.setName} ${c.number} ${c.notes ?? ""}`,
    );
  }
  for (const e of from.expenses) {
    consider(
      {
        kind: "expense",
        id: e.id,
        title: e.merchant,
        detail: `${formatCurrency(e.amount, true)} · ${formatDay(e.date)}`,
        date: e.date,
      },
      e.note,
    );
  }
  for (const day of from.trip.days) {
    for (const stop of day.stops) {
      consider(
        { kind: "stop", id: stop.id, title: stop.title, detail: `Day ${day.dayNumber} · ${day.city}` },
        `${day.city} ${stop.notes ?? ""}`,
      );
    }
  }
  for (const b of from.trip.bookings ?? []) {
    consider(
      { kind: "booking", id: b.id, title: b.title, detail: b.date ? formatDay(b.date) : b.type },
      `${b.type} ${b.confirmation} ${b.notes ?? ""}`,
    );
  }
  for (const i of from.shopping) {
    consider({ kind: "buy", id: i.id, title: i.name, detail: i.store || "Shopping list" }, `${i.store} ${i.notes ?? ""}`);
  }
  for (const s of from.shelf.series) {
    // Enough to know in a store whether you have it
    const owned = LANGUAGES.map((l) => [l.label, formatRanges(progressOf(volumesOf(from.shelf.volumes, s.id, l.id)).owned)]);
    const detail = owned.filter(([, numbers]) => numbers).map(([label, numbers]) => `${label} ${numbers}`).join(", ");
    consider({ kind: "manga", id: s.id, title: s.title, detail: detail || "Shelf" }, `${s.titleJa ?? ""} ${(s.aliases ?? []).join(" ")}`);
  }
  for (const m of from.shelf.merch) {
    consider({ kind: "merch", id: m.id, title: m.name, detail: m.from || "Merch" }, `${m.from ?? ""} ${m.maker ?? ""} ${m.notes ?? ""}`);
  }
  for (const set of from.flashcards) {
    const cards = set.cards.length;
    consider({ kind: "flashcards", id: set.id, title: set.title, detail: `${cards} ${cards === 1 ? "card" : "cards"}` });
    for (const c of set.cards) {
      consider({ kind: "flashcard", id: c.id, title: c.term, detail: set.title }, c.definition);
    }
  }
  for (const p of from.pages) {
    if (p.deletedAt) continue;
    const book = from.books.get(p.bookId) ?? "";
    consider({ kind: "page", id: p.id, title: p.title, detail: book || "Notebook" }, `${book} ${p.excerpt ?? ""}`);
  }
  for (const s of from.shows) {
    consider({ kind: "show", id: s.id, title: s.title, detail: "Anime" });
  }
  for (const l of from.hub.links) {
    consider(
      { kind: "link", id: l.id, title: l.title, detail: hostOf(l.url), url: l.url },
      `${l.group} ${hostOf(l.url)}`,
    );
  }
  for (const c of from.hub.classes) {
    consider({ kind: "class", id: c.id, title: c.name, detail: c.place || "Class" });
  }
  for (const w of from.hub.wishes) {
    consider({ kind: "wish", id: w.id, title: w.title, detail: "Wish list" });
  }
  for (const g of from.games) {
    consider({ kind: "game", id: g.id, title: g.title, detail: STATUS_LABEL[g.status] }, g.notes);
  }
  for (const h of from.habits) {
    consider({ kind: "habit", id: h.id, title: h.name, detail: "Habit" });
  }

  return hits
    .sort(
      (a, b) =>
        b.score - a.score ||
        (b.found.date ?? "").localeCompare(a.found.date ?? ""),
    )
    .slice(0, limit)
    .map((hit) => hit.found);
}
