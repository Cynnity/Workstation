export const MUSIC_KINDS = ["playlist", "album", "artist", "track", "show", "episode"] as const;
export type MusicKind = (typeof MUSIC_KINDS)[number];

/** Something from Spotify kept on Home, in `data/music.json`. */
export interface PinnedMusic {
  /** Spotify URI, such as "spotify:playlist:37i9…" */
  id: string;
  title: string;
  image?: string;
}

export interface MusicState {
  version: 1;
  updatedAt: number;
  /** The user's own Spotify app; an identifier, not a secret */
  clientId?: string;
  pins: PinnedMusic[];
}
