export interface HubLink {
  id: string;
  title: string;
  url: string;
  /** Heading it's shown under, such as "College" */
  group: string;
}

export interface HubClass {
  id: string;
  name: string;
  /** Weekdays it meets on, Sunday is 0; none for online classes */
  days: number[];
  /** "HH:MM" */
  start: string;
  end: string;
  place?: string;
  url?: string;
}

export interface Wish {
  id: string;
  title: string;
  price?: number;
  url?: string;
  /** 3 is wanted most */
  want: 1 | 2 | 3;
  /** YYYY-MM-DD, once it's bought */
  gotOn?: string;
}

/** What the public page is made from. Only this is ever shared. */
export interface MeProfile {
  name: string;
  bio: string;
  emoji: string;
  /** Position in `LOOKS` */
  look: number;
  discord: string;
  /** Usernames by the keys of `SOCIALS` */
  socials: Record<string, string>;
  podiumTitle: string;
  podium: string[];
  /** Links from the Hub that are shown too */
  linkIds: string[];
  /** A short line such as what they're up to */
  now?: string;
  /** Positions in `SHAPES` and `BACKDROPS` */
  shape?: number;
  backdrop?: number;
  /** Picture and stats of the player connected under Games */
  showPicture?: boolean;
  showDeadlock?: boolean;
  /** The name in the short link */
  slug?: string;
}

export interface WifiNetwork {
  id: string;
  name: string;
  /** Empty for open networks */
  password: string;
}

/** The user's own start page, in `data/hub.json`. */
export interface HubState {
  version: 1;
  updatedAt: number;
  links: HubLink[];
  classes: HubClass[];
  wishes: Wish[];
  me?: MeProfile | null;
  wifi?: WifiNetwork[];
}
