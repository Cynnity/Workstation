import type { AnimeInfo, AnimeInfoBook, AnimeShow } from "@/types/anime";

interface Media {
  id: number;
  status: string;
  episodes: number | null;
  format: string | null;
  siteUrl: string;
  isAdult: boolean;
  title: { english?: string | null; romaji: string; native?: string | null };
  volumes?: number | null;
  coverImage: { large: string };
  startDate: { year: number | null; month: number | null };
  nextAiringEpisode: { episode: number; airingAt: number } | null;
}

const FIELDS = `id status episodes format siteUrl isAdult
  title { english romaji } coverImage { large } startDate { year month }
  nextAiringEpisode { episode airingAt }`;
const PAGE = 50;

export interface AnimeResult {
  show: AnimeShow;
  info: AnimeInfo;
}

async function ask(
  query: string,
  variables: Record<string, unknown>,
): Promise<Media[]> {
  const res = await fetch("https://graphql.anilist.co", {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ query, variables }),
  });
  if (!res.ok) throw new Error(`AniList HTTP ${res.status}`);
  const json = (await res.json()) as { data?: { Page?: { media?: Media[] } } };
  return json.data?.Page?.media ?? [];
}

function toInfo(media: Media): AnimeInfo {
  const { year, month } = media.startDate;
  return {
    status: media.status,
    episodes: media.episodes,
    ...(media.nextAiringEpisode && { next: media.nextAiringEpisode }),
    ...(year && {
      starts: month
        ? new Date(year, month - 1).toLocaleDateString(undefined, {
            month: "short",
            year: "numeric",
          })
        : String(year),
    }),
  };
}

export async function searchAnime(text: string): Promise<AnimeResult[]> {
  const found = await ask(
    `query ($text: String) { Page(perPage: 12) {
      media(search: $text, type: ANIME, sort: [SEARCH_MATCH]) { ${FIELDS} } } }`,
    { text },
  );
  return found
    .filter((media) => !media.isAdult)
    .map((media) => ({
      show: {
        id: String(media.id),
        title: media.title.english || media.title.romaji,
        image: media.coverImage.large,
        siteUrl: media.siteUrl,
        format: media.format || "TV",
        seen: 0,
        addedAt: 0,
      },
      info: toInfo(media),
    }));
}

export interface MangaResult {
  /** AniList id */
  id: string;
  title: string;
  titleJa?: string;
  /** Only known once a series is finished */
  total?: number;
  image: string;
}

export async function searchManga(text: string): Promise<MangaResult[]> {
  const found = await ask(
    `query ($text: String) { Page(perPage: 8) {
      media(search: $text, type: MANGA, format_not: NOVEL, sort: [SEARCH_MATCH]) {
        id isAdult volumes title { english romaji native } coverImage { large } } } }`,
    { text },
  );
  return found
    .filter((media) => !media.isAdult)
    .map(({ id, title, volumes, coverImage }) => ({
      id: String(id),
      title: title.english || title.romaji,
      ...(title.native && { titleJa: title.native }),
      ...(volumes && { total: volumes }),
      image: coverImage.large,
    }));
}

export async function fetchAnimeInfo(ids: string[]): Promise<AnimeInfoBook> {
  const book: AnimeInfoBook = {};
  for (let i = 0; i < ids.length; i += PAGE) {
    const media = await ask(
      `query ($ids: [Int]) { Page(perPage: ${PAGE}) {
        media(id_in: $ids, type: ANIME) { ${FIELDS} } } }`,
      { ids: ids.slice(i, i + PAGE).map(Number) },
    );
    for (const m of media) book[m.id] = toInfo(m);
  }
  return book;
}
