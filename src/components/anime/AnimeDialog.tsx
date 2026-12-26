import { useEffect, useState } from "react";
import { Bell, Loader2, Minus, Plus, Search, Star, Tv } from "lucide-react";
import { EmptyState } from "@/components/EmptyState";
import { FIELD } from "@/components/trip/formStyles";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { AnimeShows } from "@/hooks/useAnimeShows";
import { useNow } from "@/hooks/useNow";
import { searchAnime, type AnimeResult } from "@/lib/anilist";
import { airedCount, describeShow, sortShows, unwatched } from "@/lib/anime";
import { requestNotifications } from "@/lib/notify";
import type { AnimeInfo } from "@/types/anime";

const SEARCH_DELAY_MS = 350;
const STEP =
  "flex h-9 w-9 items-center justify-center rounded-lg border border-line/[0.1] text-ink-soft hover:bg-line/[0.06] hover:text-ink disabled:opacity-40";

function airsAt(info: AnimeInfo | undefined): string {
  if (!info?.next) return describeShow(info);
  const when = new Date(info.next.airingAt * 1000).toLocaleString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
  return `Ep ${info.next.episode} · ${when}`;
}

function Cover({ src }: { src: string }) {
  return (
    <img
      src={src}
      alt=""
      loading="lazy"
      className="h-14 w-10 shrink-0 rounded-md bg-line/[0.06] object-cover"
    />
  );
}

export function AnimeDialog({
  anime,
  onClose,
}: {
  anime: AnimeShows;
  onClose: () => void;
}) {
  const now = useNow(30_000);
  const [query, setQuery] = useState("");
  const [found, setFound] = useState<{ text: string; results: AnimeResult[] | null }>();
  const [canAsk, setCanAsk] = useState(
    () => "Notification" in window && Notification.permission === "default",
  );
  const text = query.trim();

  useEffect(() => {
    if (text.length < 2) return;
    let stale = false;
    const timer = window.setTimeout(() => {
      searchAnime(text).then(
        (results) => !stale && setFound({ text, results }),
        () => !stale && setFound({ text, results: null }),
      );
    }, SEARCH_DELAY_MS);
    return () => {
      stale = true;
      window.clearTimeout(timer);
    };
  }, [text]);

  const searching = text.length >= 2;
  const answer = found?.text === text ? found.results : undefined;

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="grid-cols-1 border-line/[0.1] bg-sidebar text-ink sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-lg">My shows</DialogTitle>
          <DialogDescription className="text-ink-soft">
            Follow a show to get its countdown on Home and a message when an
            episode is out.
          </DialogDescription>
        </DialogHeader>

        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search any anime"
            aria-label="Search any anime"
            className={`${FIELD} pl-9`}
          />
        </div>

        <div className="min-h-48">
          {searching ? (
            answer === undefined ? (
              <p role="status" className="flex items-center gap-2 py-4 text-[13px] text-ink-soft">
                <Loader2 className="h-4 w-4 animate-spin" />
                Searching…
              </p>
            ) : answer === null ? (
              <p role="status" className="py-4 text-[13px] text-ink-soft">
                Couldn’t reach AniList. Search needs a connection.
              </p>
            ) : answer.length === 0 ? (
              <p role="status" className="py-4 text-[13px] text-ink-soft">
                Nothing found for “{text}”.
              </p>
            ) : (
              <ul className="space-y-1">
                {answer.map(({ show, info }) => {
                  const followed = anime.shows.some((s) => s.id === show.id);
                  return (
                    <li key={show.id} className="flex items-center gap-3 py-1">
                      <Cover src={show.image} />
                      <div className="min-w-0 flex-1">
                        <p className="line-clamp-2 text-[13px] font-medium text-ink">
                          {show.title}
                        </p>
                        <p className="text-[12px] text-ink-soft">{airsAt(info)}</p>
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        aria-pressed={followed}
                        aria-label={`Follow ${show.title}`}
                        onClick={() =>
                          followed ? anime.unfollow(show.id) : anime.follow(show, info)
                        }
                        className="shrink-0 gap-1.5 border-line/[0.12] bg-line/[0.04]"
                      >
                        <Star
                          className={`h-3.5 w-3.5 ${followed ? "fill-[var(--ws-accent)] text-[var(--ws-accent)]" : ""}`}
                        />
                        {followed ? "Following" : "Follow"}
                      </Button>
                    </li>
                  );
                })}
              </ul>
            )
          ) : anime.shows.length === 0 ? (
            <EmptyState
              icon={Tv}
              title="No shows yet"
              hint="Search above and follow the ones you’re watching or waiting for."
            />
          ) : (
            <ul className="divide-y divide-line/[0.07]">
              {sortShows(anime.shows, anime.book, now).map((show) => {
                const info = anime.book[show.id];
                const out = airedCount(info, now);
                const left = unwatched(show, info, now);
                return (
                  <li key={show.id} className="flex items-center gap-3 py-2.5">
                    <Cover src={show.image} />
                    <div className="min-w-0 flex-1">
                      <p className="line-clamp-2 text-[13px] font-medium text-ink">
                        {show.title}
                      </p>
                      <p className="text-[12px] text-ink-soft">{airsAt(info)}</p>
                      <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1">
                        <button
                          type="button"
                          disabled={show.seen === 0}
                          onClick={() => anime.setSeen(show.id, show.seen - 1)}
                          aria-label={`One episode fewer watched of ${show.title}`}
                          className={STEP}
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="text-[12px] text-ink">
                          Watched {show.seen}
                          {out > 0 && ` of ${out}`}
                        </span>
                        <button
                          type="button"
                          disabled={out > 0 && left === 0}
                          onClick={() => anime.setSeen(show.id, show.seen + 1)}
                          aria-label={`One more episode watched of ${show.title}`}
                          className={STEP}
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                        {left > 1 && (
                          <button
                            type="button"
                            onClick={() => anime.setSeen(show.id, out)}
                            className="h-9 rounded-md px-2 text-[12px] font-medium text-[var(--ws-accent)] hover:underline"
                          >
                            Caught up
                          </button>
                        )}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => anime.unfollow(show.id)}
                      aria-label={`Stop following ${show.title}`}
                      title="Stop following"
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg hover:bg-line/[0.06]"
                    >
                      <Star className="h-4 w-4 fill-[var(--ws-accent)] text-[var(--ws-accent)]" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {canAsk && anime.shows.length > 0 && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => void requestNotifications().then(() => setCanAsk(false))}
            className="justify-self-start gap-1.5 border-line/[0.12] bg-line/[0.04]"
          >
            <Bell className="h-3.5 w-3.5" />
            Allow notifications
          </Button>
        )}
        <p className="text-[11px] leading-relaxed text-ink-muted">
          Messages appear while the app is open, or the next time you open it
          within a day.
        </p>
      </DialogContent>
    </Dialog>
  );
}
