import { Check, ListVideo, Star } from "lucide-react";
import { useNow } from "@/hooks/useNow";
import type { AnimeShows } from "@/hooks/useAnimeShows";
import { describeShow, sortShows, unwatched } from "@/lib/anime";
import { formatCountdown, type AnimeAiringItem } from "@/lib/liveApis";
import type { AnimeInfo, AnimeShow } from "@/types/anime";

interface AnimeWidgetProps {
  limit: number;
  /** The next episodes of any show, to fill the free rows */
  upcoming: AnimeAiringItem[];
  failed: boolean;
  anime: AnimeShows;
  onOpen: () => void;
}

const ICON_BUTTON =
  "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-ink-soft transition-colors hover:bg-line/[0.08] hover:text-ink";

const toShow = (item: AnimeAiringItem): AnimeShow => ({
  id: String(item.id),
  title: item.title,
  image: item.coverImage,
  siteUrl: item.siteUrl,
  format: item.format,
  seen: 0,
  addedAt: 0,
});

export function AnimeWidget({
  limit,
  upcoming,
  failed,
  anime,
  onOpen,
}: AnimeWidgetProps) {
  // Ticks the countdowns and drops episodes once they have aired
  const now = useNow(30_000);
  const { shows, book } = anime;
  const mine = sortShows(shows, book, now).slice(0, limit);
  const others = upcoming
    .filter(
      (item) =>
        item.airingAt * 1000 > now && !shows.some((s) => s.id === String(item.id)),
    )
    .slice(0, limit - mine.length);

  const row = (show: AnimeShow, info: AnimeInfo | undefined, followed: boolean) => {
    const next = info?.next;
    const waiting = next && next.airingAt * 1000 > now;
    const left = followed ? unwatched(show, info, now) : 0;
    return (
      <li
        key={show.id}
        className="flex items-center gap-2 rounded-lg border border-line/[0.06] bg-line/[0.025] py-1.5 pr-1 pl-2"
      >
        <a
          href={show.siteUrl}
          target="_blank"
          rel="noreferrer"
          className="flex min-w-0 flex-1 items-center gap-2.5 hover:opacity-80"
        >
          <img
            src={show.image}
            alt=""
            loading="lazy"
            className="h-9 w-7 shrink-0 rounded object-cover"
          />
          <span className="min-w-0">
            <span className="block truncate text-[12px] font-medium text-ink">
              {show.title}
            </span>
            <span className="block truncate text-[10px] text-ink-muted">
              {left > 0 ? (
                <span className="font-medium text-[var(--ws-accent)]">
                  {left} to watch
                  {waiting && ` · Ep ${next.episode} next`}
                </span>
              ) : next && !waiting ? (
                `Ep ${next.episode} is out`
              ) : (
                `${describeShow(info)}${next ? ` · ${show.format.replace("_", " ")}` : ""}`
              )}
            </span>
          </span>
        </a>
        {waiting && (
          <span
            className="shrink-0 rounded-md px-1.5 py-0.5 font-mono text-[10px] font-medium"
            style={{
              backgroundColor: "var(--ws-accent-soft)",
              color: "var(--ws-accent)",
            }}
          >
            {formatCountdown(next.airingAt)}
          </span>
        )}
        {left > 0 ? (
          <button
            type="button"
            onClick={() => anime.setSeen(show.id, show.seen + 1)}
            aria-label={`Mark episode ${show.seen + 1} of ${show.title} watched`}
            title={`Watched episode ${show.seen + 1}`}
            className={ICON_BUTTON}
          >
            <Check className="h-3.5 w-3.5" />
          </button>
        ) : (
          <button
            type="button"
            aria-pressed={followed}
            aria-label={`Follow ${show.title}`}
            title={followed ? "Following" : "Follow this show"}
            onClick={() =>
              followed ? anime.unfollow(show.id) : anime.follow(show, info)
            }
            className={ICON_BUTTON}
          >
            <Star
              className={`h-3.5 w-3.5 ${followed ? "fill-[var(--ws-accent)] text-[var(--ws-accent)]" : ""}`}
            />
          </button>
        )}
      </li>
    );
  };

  const hidden = shows.length - mine.length;
  return (
    <div className="mt-3 flex flex-1 flex-col justify-between gap-2">
      {mine.length + others.length === 0 ? (
        <div className="rounded-lg border border-dashed border-line/[0.1] px-3 py-4 text-center text-[11px] text-ink-muted">
          {failed
            ? "Couldn’t reach AniList. It will retry when you’re back online."
            : upcoming.length > 0
              ? "No upcoming episodes in the last update."
              : "Loading the schedule…"}
        </div>
      ) : (
        <ul className="space-y-1.5">
          {mine.map((show) => row(show, book[show.id], true))}
          {others.map((item) =>
            row(
              toShow(item),
              {
                status: "RELEASING",
                episodes: null,
                next: { episode: item.episode, airingAt: item.airingAt },
              },
              false,
            ),
          )}
        </ul>
      )}
      <div className="flex items-center justify-between gap-2 text-[10px] text-ink-muted">
        <span className="truncate">
          {failed || anime.failed
            ? "Offline · showing the last update"
            : shows.length === 0
              ? "Star a show to follow it"
              : "Air dates from AniList"}
        </span>
        <button
          type="button"
          onClick={onOpen}
          className="inline-flex h-7 shrink-0 items-center gap-1.5 rounded-md px-1.5 text-[11px] font-medium text-ink-soft hover:text-ink"
        >
          <ListVideo className="h-3.5 w-3.5" />
          {hidden > 0 ? `My shows (${hidden} more)` : "My shows"}
        </button>
      </div>
    </div>
  );
}
