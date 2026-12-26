import type { AnimeInfo, AnimeInfoBook, AnimeShow } from "@/types/anime";

const CATCH_UP_SECONDS = 24 * 3600;

/** How many episodes are out by now, also between two AniList updates. */
export function airedCount(info: AnimeInfo | undefined, now: number): number {
  if (!info) return 0;
  if (info.next) {
    return info.next.airingAt * 1000 <= now
      ? info.next.episode
      : info.next.episode - 1;
  }
  if (info.status === "FINISHED") return info.episodes ?? info.last?.episode ?? 0;
  return info.last?.episode ?? 0;
}

export const unwatched = (
  show: AnimeShow,
  info: AnimeInfo | undefined,
  now: number,
) => Math.max(0, airedCount(info, now) - show.seen);

/** Shows with a countdown first (soonest on top), then ones left to watch. */
export function sortShows(
  shows: AnimeShow[],
  book: AnimeInfoBook,
  now: number,
): AnimeShow[] {
  const rank = (show: AnimeShow) => {
    const next = book[show.id]?.next;
    if (next && next.airingAt * 1000 > now) return next.airingAt;
    return unwatched(show, book[show.id], now) > 0 ? 1e11 : 1e12;
  };
  return [...shows].sort(
    (a, b) => rank(a) - rank(b) || a.title.localeCompare(b.title),
  );
}

/** Keeps the time of an episode that aired since the previous update. */
export function mergeInfo(
  previous: AnimeInfo | undefined,
  fresh: AnimeInfo,
  now: number,
): AnimeInfo {
  const passed =
    previous?.next && previous.next.airingAt * 1000 <= now
      ? previous.next
      : previous?.last;
  return passed ? { ...fresh, last: passed } : fresh;
}

export interface AiredEpisode {
  key: string;
  show: AnimeShow;
  episode: number;
}

/** Episodes that came out in the last day and haven't been watched. */
export function justAired(
  shows: AnimeShow[],
  book: AnimeInfoBook,
  now: number,
): AiredEpisode[] {
  const seconds = now / 1000;
  return shows.flatMap((show) => {
    const { next, last } = book[show.id] ?? {};
    const due = [next, last].find(
      (e) =>
        e && e.airingAt <= seconds && e.airingAt > seconds - CATCH_UP_SECONDS,
    );
    if (!due || show.seen >= due.episode) return [];
    return [{ key: `anime-${show.id}-${due.episode}`, show, episode: due.episode }];
  });
}

/** One short line about where a show stands. */
export function describeShow(info: AnimeInfo | undefined): string {
  if (!info) return "";
  if (info.next) return `Ep ${info.next.episode}`;
  switch (info.status) {
    case "FINISHED":
      return info.episodes ? `Finished · ${info.episodes} ${info.episodes === 1 ? "episode" : "episodes"}` : "Finished";
    case "NOT_YET_RELEASED":
      return info.starts ? `Starts ${info.starts}` : "Not announced yet";
    case "HIATUS":
      return "On a break";
    case "CANCELLED":
      return "Cancelled";
    default:
      return "Next date not known";
  }
}
