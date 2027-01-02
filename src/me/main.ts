import "@fontsource-variable/geist";
import "./me.css";
import {
  badgeImage, badgeLabel, byHero, fetchBadge, fetchDeadlockAssets, fetchMatches, profileUrl, recordOf,
} from "@/lib/deadlock";
import { hostOf } from "@/lib/hub";
import {
  artUrl, BACKDROPS, decodePage, LOOKS, pictureUrl, SHAPES, SOCIALS, socialUrl, type MePage,
} from "@/lib/me";
import { ICON_PATHS } from "./icons";

// A page of its own without React, so it opens fast for people without the app.

/** Text always goes in as text, never as HTML: the link could be from anyone. */
function el(tag: string, className = "", ...children: (Node | string)[]): HTMLElement {
  const node = document.createElement(tag);
  if (className) node.className = className;
  node.append(...children);
  return node;
}

function icon(path: string): SVGElement {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("class", "icon");
  const shape = document.createElementNS("http://www.w3.org/2000/svg", "path");
  shape.setAttribute("d", path);
  svg.append(shape);
  return svg;
}
const LINK_ICON =
  "M10.600 13.400a1 1 0 0 0 1.400-1.400 2 2 0 0 1 0-2.800l3.500-3.500a2 2 0 1 1 2.800 2.800l-1.200 1.200a1 1 0 0 0 1.400 1.400l1.200-1.200a4 4 0 0 0-5.600-5.600l-3.500 3.500a4 4 0 0 0 0 5.600zm2.800-2.800a1 1 0 0 0-1.400 1.400 2 2 0 0 1 0 2.800l-3.500 3.500a2 2 0 1 1-2.800-2.800l1.200-1.200a1 1 0 0 0-1.400-1.400l-1.200 1.200a4 4 0 0 0 5.600 5.600l3.500-3.500a4 4 0 0 0 0-5.600z";
const SHARE_ICON =
  "M12 2l5 5-1.400 1.400L13 5.800V15h-2V5.800L8.400 8.400 7 7zM5 11h3v2H6v7h12v-7h-2v-2h4v11H4V11z";

/** A picture that quietly disappears when it can't be loaded. */
function picture(src: string, className: string, onFail?: () => void): HTMLImageElement {
  const img = el("img", className) as HTMLImageElement;
  img.alt = "";
  img.decoding = "async";
  img.addEventListener("error", () => {
    img.remove();
    onFail?.();
  });
  img.src = src;
  return img;
}

function linkItem(title: string, url: string, detail: string, path: string): HTMLElement {
  const a = el("a", "item", icon(path), el("b", "", title), el("span", "", detail)) as HTMLAnchorElement;
  a.href = url;
  a.target = "_blank";
  a.rel = "noopener noreferrer nofollow";
  return el("li", "", a);
}

/** Shows "Copied" in `where` for a moment. */
async function copy(text: string, where: HTMLElement, usual: string) {
  try {
    await navigator.clipboard.writeText(text);
    where.textContent = "Copied";
  } catch {
    where.textContent = "Couldn’t copy";
  }
  window.setTimeout(() => (where.textContent = usual), 1_600);
}

function discordItem(name: string): HTMLElement {
  const hint = el("span", "", name);
  hint.setAttribute("role", "status");
  const button = el("button", "item", icon(ICON_PATHS.dc), el("b", "", "Discord"), hint) as HTMLButtonElement;
  button.type = "button";
  button.title = "Copy the username";
  button.addEventListener("click", () => void copy(name, hint, name));
  return el("li", "", button);
}

function shareButton(name: string): HTMLElement {
  const text = el("span", "", "Share");
  text.setAttribute("role", "status");
  const button = el("button", "share", icon(SHARE_ICON), text) as HTMLButtonElement;
  button.type = "button";
  button.addEventListener("click", () => {
    const url = window.location.href;
    if (navigator.share && window.matchMedia("(pointer: coarse)").matches) {
      navigator.share({ title: name, url }).catch(() => {});
    } else void copy(url, text, "Share");
  });
  return button;
}

function podium(page: MePage): HTMLElement {
  return el(
    "ol",
    page.art.some(Boolean) ? "podium with-art" : "podium",
    ...page.podium.map((what, i) => {
      const step = el("div", "step", String(i + 1));
      step.setAttribute("aria-hidden", "true");
      const art = artUrl(page.art[i] ?? "");
      return el("li", "", ...(art ? [picture(art, "cover")] : []), el("p", "", what), step);
    }),
  );
}

/** Filled in when the numbers arrive; without them the page stays as it is. */
async function addDeadlock(id: number, before: HTMLElement | null, isCurrent: () => boolean) {
  try {
    const [assets, badge, matches] = await Promise.all([
      fetchDeadlockAssets(), fetchBadge(id), fetchMatches(id),
    ]);
    const recent = matches.slice(0, 50);
    if (!isCurrent() || recent.length === 0) return;
    const record = recordOf(recent);
    const facts = [
      record.winRate !== null && `${record.winRate}% won`,
      `${record.kda.toFixed(1)} KDA`,
    ].filter(Boolean);
    const heroes = byHero(recent).slice(0, 3).flatMap((h) => {
      const hero = assets.heroes[h.hero];
      if (!hero?.icon) return [];
      const img = picture(hero.icon, "hero");
      img.alt = hero.name;
      img.title = hero.name;
      return [img];
    });
    const card = el(
      "a",
      "item stats",
      ...(badge ? [picture(badgeImage(badge), "badge")] : []),
      el("div", "", el("b", "", badge ? badgeLabel(badge, assets.ranks) : "Deadlock"), el("span", "", facts.join(" · ")), el("span", "", `Last ${recent.length} matches`)),
      el("div", "heroes", ...heroes),
    ) as HTMLAnchorElement;
    card.href = profileUrl(id);
    card.target = "_blank";
    card.rel = "noopener noreferrer";
    const parts = [el("h2", "", "Deadlock"), card];
    if (before?.isConnected) before.before(...parts);
    else document.getElementById("page")!.append(...parts);
  } catch {
    // The rest of the page doesn't need it
  }
}

function render(page: MePage): HTMLElement[] {
  const look = LOOKS[page.look];
  const root = document.documentElement;
  root.style.setProperty("--accent", look.accent);
  root.style.setProperty("--from", look.from);
  root.style.setProperty("--to", look.to);
  root.dataset.shape = SHAPES[page.shape].toLowerCase();
  root.dataset.backdrop = BACKDROPS[page.backdrop].toLowerCase();
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", look.from);
  document.title = page.name;

  const letter = page.emoji || [...page.name][0].toUpperCase();
  const avatar = el("div", "avatar", letter);
  avatar.setAttribute("aria-hidden", "true");
  if (page.picture) {
    avatar.replaceChildren(picture(pictureUrl(page.picture), "", () => avatar.replaceChildren(letter)));
  }
  const parts: HTMLElement[] = [shareButton(page.name), avatar, el("h1", "", page.name)];
  if (page.bio) parts.push(el("p", "bio", page.bio));
  if (page.now) parts.push(el("p", "now", el("i"), page.now));

  const items = [
    ...(page.discord ? [discordItem(page.discord)] : []),
    ...page.socials.map((s) =>
      linkItem(SOCIALS[s.key].label, socialUrl(s.key, s.handle), `@${s.handle}`, ICON_PATHS[s.key]),
    ),
    ...page.links.map((l) => linkItem(l.title, l.url, hostOf(l.url), LINK_ICON)),
  ];
  if (items.length > 0) parts.push(el("ul", "list", ...items));
  if (page.podium.length > 0) parts.push(el("h2", "", page.podiumTitle || "My top 3"), podium(page));
  parts.forEach((part, i) => part.style.setProperty("--i", String(i)));
  return parts;
}

/** Without anything behind the #, a page saved on the site itself is shown. */
async function findCode(): Promise<string> {
  const code = window.location.hash.slice(1);
  if (code) return code;
  // Put there by the build, for a short link
  const own = document.getElementById("page")?.dataset.page;
  if (own) return own;
  try {
    const res = await fetch("./me.json");
    return res.ok ? ((await res.json()) as { page?: string }).page ?? "" : "";
  } catch {
    return "";
  }
}

let latest = 0;
async function start() {
  const run = ++latest;
  const page = await decodePage(await findCode());
  if (run !== latest) return;
  const parts = page
    ? render(page)
    : [
        el("h1", "", "Nothing here yet"),
        el("p", "bio", "This link may be incomplete. Ask for it again."),
      ];
  // Opened from the installed app, which has no back button
  if (window.top === window && window.matchMedia("(display-mode: standalone)").matches) {
    const back = el("a", "back", "Back to Workstation") as HTMLAnchorElement;
    back.href = "../";
    parts.push(back);
  }
  const main = document.getElementById("page")!;
  main.replaceChildren(...parts);
  if (page?.deadlock) {
    void addDeadlock(page.deadlock, main.querySelector("h2, .back"), () => run === latest);
  }
}

if (window.top !== window) document.documentElement.classList.add("framed");
window.addEventListener("hashchange", () => {
  // The preview in the app changes with every letter, so it shouldn't dance
  document.documentElement.classList.add("still");
  void start();
});
void start();
