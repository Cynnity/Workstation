import { getTodayDateKey } from "@/config/widgets";
import type { CardProgress } from "@/types/flashcards";
import type { PracticeSession, PracticeState } from "@/types/rpg";

export const emptyPractice = (): PracticeState => ({ version: 1, updatedAt: 0, sessions: [] });

/** Adds a session, or brings the one with this id up to date while it goes on. */
export function addSession(state: PracticeState, session: PracticeSession): PracticeState {
  const known = state.sessions.find((s) => s.id === session.id);
  if (known?.amount === session.amount || session.amount <= 0) return state;
  return {
    ...state,
    sessions: known ? state.sessions.map((s) => (s === known ? session : s)) : [...state.sessions, session],
  };
}

/**
 * Cards only remember when they were last studied, so the days before sessions
 * were kept are taken from that, once.
 */
export function backfillCards(state: PracticeState, cards: CardProgress[]): PracticeState {
  if (state.filled) return state;
  const perDay = new Map<string, number>();
  for (const card of cards) {
    if (card.known === undefined && !card.learn && !card.schedule) continue;
    const day = getTodayDateKey(new Date(card.updatedAt));
    perDay.set(day, (perDay.get(day) ?? 0) + 1);
  }
  const past = [...perDay]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, amount]): PracticeSession => ({ id: `past-${date}`, kind: "cards", date, amount }));
  const ids = new Set(past.map((s) => s.id));
  return { ...state, filled: true, sessions: [...state.sessions.filter((s) => !ids.has(s.id)), ...past] };
}
