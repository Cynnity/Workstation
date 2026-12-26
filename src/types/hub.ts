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

/** The user's own start page, in `data/hub.json`. */
export interface HubState {
  version: 1;
  updatedAt: number;
  links: HubLink[];
  classes: HubClass[];
  wishes: Wish[];
}
