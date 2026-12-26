/** A followed show, in `data/anime.json`. */
export interface AnimeShow {
  /** AniList id */
  id: string;
  title: string;
  image: string;
  siteUrl: string;
  format: string;
  /** Last episode watched */
  seen: number;
  addedAt: number;
}

export interface AnimeState {
  version: 1;
  updatedAt: number;
  shows: AnimeShow[];
}

export interface Episode {
  episode: number;
  /** Unix seconds */
  airingAt: number;
}

/** What AniList says right now. Every device fetches its own copy. */
export interface AnimeInfo {
  status: string;
  episodes: number | null;
  next?: Episode;
  /** The latest episode this device saw go from "next" to aired */
  last?: Episode;
  /** Planned start such as "Oct 2027", for shows that haven't begun */
  starts?: string;
}

export type AnimeInfoBook = Record<string, AnimeInfo>;
