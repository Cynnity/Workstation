import "@fontsource-variable/geist";
import "./me.css";
import { hostOf } from "@/lib/hub";
import { decodePage, LOOKS, SOCIALS, socialUrl, type MePage } from "@/lib/me";

// A page of its own without React, so it opens fast for people without the app.

/** Text always goes in as text, never as HTML: the link could be from anyone. */
function el(tag: string, className = "", ...children: (Node | string)[]): HTMLElement {
  const node = document.createElement(tag);
  if (className) node.className = className;
  node.append(...children);
  return node;
}

function linkItem(title: string, url: string, detail: string): HTMLElement {
  const a = el("a", "item", el("b", "", title), el("span", "", detail)) as HTMLAnchorElement;
  a.href = url;
  a.target = "_blank";
  a.rel = "noopener noreferrer nofollow";
  return el("li", "", a);
}

function discordItem(name: string): HTMLElement {
  const hint = el("span", "", name);
  hint.setAttribute("role", "status");
  const button = el("button", "item", el("b", "", "Discord"), hint) as HTMLButtonElement;
  button.type = "button";
  button.title = "Copy the username";
  button.addEventListener("click", () => {
    navigator.clipboard.writeText(name).then(
      () => (hint.textContent = "Copied"),
      () => (hint.textContent = name),
    );
    window.setTimeout(() => (hint.textContent = name), 1_600);
  });
  return el("li", "", button);
}

function render(page: MePage): Node[] {
  const look = LOOKS[page.look];
  const root = document.documentElement.style;
  root.setProperty("--accent", look.accent);
  root.setProperty("--from", look.from);
  root.setProperty("--to", look.to);
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", look.from);
  document.title = page.name;

  const avatar = el("div", "avatar", page.emoji || [...page.name][0].toUpperCase());
  avatar.setAttribute("aria-hidden", "true");
  const parts: HTMLElement[] = [avatar, el("h1", "", page.name)];
  if (page.bio) parts.push(el("p", "bio", page.bio));

  const items = [
    ...(page.discord ? [discordItem(page.discord)] : []),
    ...page.socials.map((s) =>
      linkItem(SOCIALS[s.key].label, socialUrl(s.key, s.handle), `@${s.handle}`),
    ),
    ...page.links.map((l) => linkItem(l.title, l.url, hostOf(l.url))),
  ];
  if (items.length > 0) parts.push(el("ul", "list", ...items));

  if (page.podium.length > 0) {
    parts.push(
      el("h2", "", page.podiumTitle || "My top 3"),
      el(
        "ol",
        "podium",
        ...page.podium.map((what, i) => {
          const step = el("div", "step", String(i + 1));
          step.setAttribute("aria-hidden", "true");
          return el("li", "", el("p", "", what), step);
        }),
      ),
    );
  }
  parts.forEach((part, i) => part.style.setProperty("--i", String(i)));
  return parts;
}

/** Without anything behind the #, a page saved on the site itself is shown. */
async function findCode(): Promise<string> {
  const code = window.location.hash.slice(1);
  if (code) return code;
  try {
    const res = await fetch("./me.json");
    return res.ok ? ((await res.json()) as { page?: string }).page ?? "" : "";
  } catch {
    return "";
  }
}

async function start() {
  const page = await decodePage(await findCode());
  const parts = page
    ? render(page)
    : [
        el("h1", "", "Nothing here yet"),
        el("p", "bio", "This link may be incomplete. Ask for it again."),
      ];
  // Opened from the installed app, which has no back button
  if (window.matchMedia("(display-mode: standalone)").matches) {
    const back = el("a", "back", "Back to Workstation") as HTMLAnchorElement;
    back.href = "../";
    parts.push(back);
  }
  document.getElementById("page")!.replaceChildren(...parts);
}

window.addEventListener("hashchange", () => void start());
void start();
