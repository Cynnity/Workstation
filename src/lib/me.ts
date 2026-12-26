import { normalizeUrl } from "@/lib/hub";
import type { HubLink, MeProfile } from "@/types/hub";

/** Where a username leads. The keys are part of shared links: never reuse one. */
export const SOCIALS = {
  ig: { label: "Instagram", base: "https://www.instagram.com/" },
  tt: { label: "TikTok", base: "https://www.tiktok.com/@" },
  sc: { label: "Snapchat", base: "https://www.snapchat.com/add/" },
  x: { label: "X", base: "https://x.com/" },
  yt: { label: "YouTube", base: "https://www.youtube.com/@" },
  tw: { label: "Twitch", base: "https://www.twitch.tv/" },
  st: { label: "Steam", base: "https://steamcommunity.com/id/" },
  al: { label: "AniList", base: "https://anilist.co/user/" },
  gh: { label: "GitHub", base: "https://github.com/" },
  li: { label: "LinkedIn", base: "https://www.linkedin.com/in/" },
} as const;
export type SocialKey = keyof typeof SOCIALS;
export const SOCIAL_KEYS = Object.keys(SOCIALS) as SocialKey[];

/** Page colors; shared links store the position, so only add to the end. */
export const LOOKS = [
  { name: "Amber", accent: "#e8ab55", from: "#4a2f12", to: "#141210" },
  { name: "Rose", accent: "#f08ca2", from: "#4d1c2b", to: "#151113" },
  { name: "Iris", accent: "#b59df0", from: "#33245c", to: "#121118" },
  { name: "Ocean", accent: "#69bde0", from: "#123b52", to: "#101417" },
  { name: "Mint", accent: "#67cba0", from: "#12432f", to: "#101513" },
  { name: "Mono", accent: "#e6e6e6", from: "#303030", to: "#111111" },
] as const;

/** Everything a visitor gets to see. */
export interface MePage {
  name: string;
  bio: string;
  emoji: string;
  look: number;
  discord: string;
  socials: { key: SocialKey; handle: string }[];
  podiumTitle: string;
  podium: string[];
  links: { title: string; url: string }[];
}

export const emptyProfile = (): MeProfile => ({
  name: "",
  bio: "",
  emoji: "",
  look: 0,
  discord: "",
  socials: {},
  podiumTitle: "",
  podium: ["", "", ""],
  linkIds: [],
});

/** The username in "@me", "me" or a pasted profile address. */
export function cleanHandle(text: string): string {
  const url = /[/]/.test(text) ? normalizeUrl(text) : null;
  const last = url ? new URL(url).pathname.split("/").filter(Boolean).pop() ?? "" : text;
  let name = last;
  try {
    name = decodeURIComponent(last);
  } catch {
    // A stray % is just part of the name
  }
  return name.trim().replace(/^@+/, "").slice(0, 60);
}

export const socialUrl = (key: SocialKey, handle: string) =>
  SOCIALS[key].base + encodeURIComponent(handle);

/** Only what was picked for the public page leaves the profile. */
export function toPage(profile: MeProfile, links: HubLink[]): MePage {
  return {
    name: profile.name.trim(),
    bio: profile.bio.trim(),
    emoji: profile.emoji.trim(),
    look: profile.look,
    discord: profile.discord.trim().replace(/^@/, ""),
    socials: SOCIAL_KEYS.flatMap((key) => {
      const handle = cleanHandle(profile.socials[key] ?? "");
      return handle ? [{ key, handle }] : [];
    }),
    podiumTitle: profile.podiumTitle.trim(),
    podium: profile.podium.map((p) => p.trim()).filter(Boolean),
    links: links
      .filter((l) => profile.linkIds.includes(l.id))
      .map(({ title, url }) => ({ title, url })),
  };
}

// ---------- the page inside its own link ----------

const toBase64Url = (bytes: Uint8Array) =>
  btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join(""))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
const fromBase64Url = (text: string) =>
  Uint8Array.from(atob(text.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

async function pump(bytes: Uint8Array, through: GenericTransformStream, max = Infinity) {
  const reader = new Blob([bytes as BlobPart]).stream().pipeThrough(through).getReader();
  const parts: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > max) {
      void reader.cancel();
      throw new Error("Too large");
    }
    parts.push(value);
  }
  const all = new Uint8Array(size);
  let at = 0;
  for (const part of parts) {
    all.set(part, at);
    at += part.length;
  }
  return all;
}

const MAX_LINK = 20_000;
const MAX_JSON = 60_000;

/** "1" is plain text, "2" is compressed so the QR code stays easy to scan. */
export async function encodePage(page: MePage): Promise<string> {
  const json = JSON.stringify([
    page.name,
    page.bio,
    page.emoji,
    page.look,
    page.discord,
    page.socials.map((s) => [s.key, s.handle]),
    page.podiumTitle,
    page.podium,
    page.links.map((l) => [l.title, l.url]),
  ]);
  const bytes = new TextEncoder().encode(json);
  if (typeof CompressionStream === "undefined") return `1${toBase64Url(bytes)}`;
  const small = await pump(bytes, new CompressionStream("deflate-raw"));
  return small.length < bytes.length ? `2${toBase64Url(small)}` : `1${toBase64Url(bytes)}`;
}

/** Anyone can make up a link, so nothing in it is trusted. */
export async function decodePage(text: string): Promise<MePage | null> {
  if (text.length > MAX_LINK) return null;
  try {
    const packed = fromBase64Url(text.slice(1));
    const bytes =
      text[0] === "2"
        ? await pump(packed, new DecompressionStream("deflate-raw"), MAX_JSON)
        : text[0] === "1"
          ? packed
          : null;
    if (!bytes) return null;
    const data: unknown = JSON.parse(new TextDecoder().decode(bytes));
    if (!Array.isArray(data)) return null;
    const str = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");
    const list = (v: unknown, max: number): unknown[] => (Array.isArray(v) ? v.slice(0, max) : []);
    const name = str(data[0], 60);
    if (!name) return null;
    return {
      name,
      bio: str(data[1], 300),
      emoji: str(data[2], 16),
      look: LOOKS[data[3] as number] ? (data[3] as number) : 0,
      discord: str(data[4], 60),
      socials: list(data[5], 20).flatMap((s) => {
        const [key, handle] = list(s, 2);
        return SOCIAL_KEYS.includes(key as SocialKey) && str(handle, 60)
          ? [{ key: key as SocialKey, handle: str(handle, 60) }]
          : [];
      }),
      podiumTitle: str(data[6], 40),
      podium: list(data[7], 3).map((p) => str(p, 60)).filter(Boolean),
      links: list(data[8], 40).flatMap((l) => {
        const [title, url] = list(l, 2);
        const address = normalizeUrl(str(url, 2_000));
        return address && str(title, 60) ? [{ title: str(title, 60), url: address }] : [];
      }),
    };
  } catch {
    return null;
  }
}

const LIVE = "https://cynnity.github.io/Workstation/me/";

/** The desktop app has no public address of its own. */
export function pageUrl(code: string): string {
  const { origin, hostname } = window.location;
  const own = !/tauri/.test(`${origin}${hostname}`) && /^https?:/.test(origin);
  return `${own ? `${origin}${import.meta.env.BASE_URL}me/` : LIVE}#${code}`;
}

// ---------- Wi-Fi ----------

/** The text phones understand as "join this network". */
export function wifiCode(name: string, password: string): string {
  const safe = (text: string) => text.replace(/([\\;,":])/g, "\\$1");
  return password
    ? `WIFI:T:WPA;S:${safe(name)};P:${safe(password)};;`
    : `WIFI:T:nopass;S:${safe(name)};;`;
}
