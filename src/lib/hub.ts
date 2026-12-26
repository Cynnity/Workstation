import type { HubClass, HubLink, Wish } from "@/types/hub";

/** Links worth having that work for everyone; Canvas differs per college. */
export const SUGGESTED_LINKS: Omit<HubLink, "id">[] = [
  { title: "Gmail", url: "https://mail.google.com", group: "Daily" },
  { title: "Google Drive", url: "https://drive.google.com", group: "College" },
  { title: "Google Calendar", url: "https://calendar.google.com", group: "Daily" },
  { title: "Bitwarden", url: "https://vault.bitwarden.com", group: "Daily" },
  { title: "YouTube", url: "https://www.youtube.com", group: "Fun" },
  { title: "GitHub", url: "https://github.com", group: "College" },
  { title: "Quizlet", url: "https://quizlet.com", group: "College" },
  { title: "Amazon", url: "https://www.amazon.com", group: "Shopping" },
];

/** A complete web address, or null when the text can't be one. */
export function normalizeUrl(text: string): string | null {
  const clean = text.trim();
  if (!clean || /\s/.test(clean)) return null;
  const hasScheme = /^[a-z][a-z\d+.-]*:\/\//i.test(clean);
  try {
    const url = new URL(hasScheme ? clean : `https://${clean}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    if (!url.hostname.includes(".")) return null;
    return url.href;
  } catch {
    return null;
  }
}

export const hostOf = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
};

/** Dark enough for white letters at any hue. */
export function tileColor(text: string): string {
  let hash = 7;
  for (const char of text.toLowerCase()) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return `hsl(${hash % 360} 42% 30%)`;
}

export function groupLinks(links: HubLink[]): { group: string; links: HubLink[] }[] {
  const groups = new Map<string, HubLink[]>();
  for (const link of links) {
    const list = groups.get(link.group);
    if (list) list.push(link);
    else groups.set(link.group, [link]);
  }
  return [...groups].map(([group, list]) => ({ group, links: list }));
}

/** Swaps a link with its neighbour under the same heading. */
export function moveLink(links: HubLink[], id: string, step: 1 | -1): HubLink[] {
  const from = links.findIndex((l) => l.id === id);
  if (from === -1) return links;
  let to = from + step;
  while (links[to] && links[to].group !== links[from].group) to += step;
  if (!links[to]) return links;
  const next = [...links];
  [next[from], next[to]] = [next[to], next[from]];
  return next;
}

export function classesOn(classes: HubClass[], weekday: number): HubClass[] {
  return classes
    .filter((c) => c.days.includes(weekday))
    .sort((a, b) => a.start.localeCompare(b.start));
}

/** Where a class is in the day: over, on now, or minutes until it starts. */
export function classStatus(
  item: HubClass,
  now: Date,
): { phase: "over" | "now" } | { phase: "later"; minutes: number } {
  const at = (time: string) => {
    const [h, m] = time.split(":").map(Number);
    return h * 60 + m;
  };
  const minute = now.getHours() * 60 + now.getMinutes();
  if (minute >= at(item.end)) return { phase: "over" };
  if (minute >= at(item.start)) return { phase: "now" };
  return { phase: "later", minutes: at(item.start) - minute };
}

/** Score needed on the final to end the course with `goal` percent. */
export function neededOnFinal(
  current: number,
  finalWeight: number,
  goal: number,
): number | null {
  if (finalWeight <= 0 || finalWeight > 100) return null;
  const w = finalWeight / 100;
  return (goal - current * (1 - w)) / w;
}

export function sortWishes(wishes: Wish[]): { open: Wish[]; got: Wish[] } {
  return {
    open: wishes.filter((w) => !w.gotOn).sort((a, b) => b.want - a.want),
    got: wishes
      .filter((w) => w.gotOn)
      .sort((a, b) => b.gotOn!.localeCompare(a.gotOn!)),
  };
}
