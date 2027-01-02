import { afterEach, describe, expect, it, vi } from "vitest";
import { artCode, artUrl, cleanHandle, cleanSlug, decodePage, emptyProfile, encodePage, publishUrl, shortUrl, slugProblem, socialUrl, toPage, wifiCode } from "./me";

const links = [
  { id: "a", title: "Portfolio", url: "https://me.example.com/", group: "Me" },
  { id: "b", title: "Canvas", url: "https://school.instructure.com/", group: "College" },
];

describe("public page", () => {
  it("contains only what was picked and survives the trip through a link", async () => {
    const page = toPage(
      {
        ...emptyProfile(),
        name: "Cyn 🌸",
        bio: "Anime & cards",
        look: 2,
        discord: "@cynnity",
        socials: { ig: "@cyn", tt: "https://www.tiktok.com/@cyn.tok?lang=en", yt: "  " },
        podium: ["One Piece", "", "フリーレン"],
        linkIds: ["a"],
      },
      links,
    );
    expect(page.links).toEqual([{ title: "Portfolio", url: "https://me.example.com/" }]);
    expect(page.socials).toEqual([{ key: "ig", handle: "cyn" }, { key: "tt", handle: "cyn.tok" }]);
    expect(page.podium).toEqual(["One Piece", "フリーレン"]);
    const code = await encodePage(page);
    expect(code).toMatch(/^[\w-]+$/);
    expect(await decodePage(code)).toEqual({ ...page, art: [] });
  });

  it("carries covers, picture and stats only when asked to", async () => {
    const cover = "https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/367520/library_600x900.jpg";
    const hash = "0123456789abcdef0123456789abcdef01234567";
    const extras = {
      ideas: [{ title: "Hollow Knight", image: cover }],
      player: { id: 42, name: "me", avatar: `https://avatars.steamstatic.com/${hash}_full.jpg` },
    };
    const me = { ...emptyProfile(), name: "Cyn", now: "In class", podium: ["Other", "hollow knight", ""] };
    const quiet = toPage(me, [], extras);
    expect([quiet.picture, quiet.deadlock]).toEqual(["", 0]);
    const page = toPage({ ...me, shape: 2, backdrop: 3, showPicture: true, showDeadlock: true }, [], extras);
    expect(page).toMatchObject({ picture: hash, deadlock: 42, art: ["", "s367520"], now: "In class" });
    expect(await decodePage(await encodePage(page))).toEqual(page);
    expect(artUrl("s367520")).toBe(cover);
  });

  it("only loads covers from the two known places", () => {
    const anime = "https://s4.anilist.co/file/anilistcdn/media/anime/cover/medium/bx21-YCDoj1EkAxFn.jpg";
    expect(artUrl(artCode(anime))).toBe(anime);
    expect(artCode("https://evil.example/a.jpg")).toBe("");
    for (const bad of ["s1/../../x", "amedium/../../x.jpg", "https://evil.example/a.jpg", "a//evil.jpg"]) {
      expect(artUrl(bad)).toBe("");
    }
  });

  it("still opens links made by the first version", async () => {
    const old = `1${btoa(JSON.stringify(["Cyn", "Hi", "", 1, "me", [["gh", "me"]], "Top", ["A"], []])).replace(/=/g, "")}`;
    expect(await decodePage(old)).toMatchObject({ name: "Cyn", look: 1, podium: ["A"], shape: 0, backdrop: 0, picture: "", deadlock: 0 });
  });

  it("drops anything unsafe or broken", async () => {
    const make = (data: unknown) =>
      `1${btoa(JSON.stringify(data)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=/g, "")}`;
    const page = await decodePage(
      make(["Eve", 5, null, 99, "", [["zz", "x"], ["ig", "a/../b"]], "", ["a", 1], [["Bad", "javascript:alert(1)"], ["Ok", "https://ok.com"]]]),
    );
    expect(page).toMatchObject({ bio: "", look: 0, podium: ["a"], links: [{ title: "Ok", url: "https://ok.com/" }] });
    expect(socialUrl("ig", "a/../b")).toBe("https://www.instagram.com/a%2F..%2Fb");
    for (const bad of ["", "1", "2abc", "hello", make({}), make([""]), "1" + "A".repeat(30_000)]) {
      expect(await decodePage(bad)).toBeNull();
    }
  });

  it("finds the username", () => {
    expect(cleanHandle("https://github.com/Cynnity/")).toBe("Cynnity");
    expect(cleanHandle("@@me ")).toBe("me");
    expect(cleanHandle("100%")).toBe("100%");
  });
});

it("writes Wi-Fi codes phones can read", () => {
  expect(wifiCode('Home; "5G"', "pa:ss,w\\rd")).toBe('WIFI:T:WPA;S:Home\\; \\"5G\\";P:pa\\:ss\\,w\\\\rd;;');
  expect(wifiCode("Cafe", "")).toBe("WIFI:T:nopass;S:Cafe;;");
});

describe("a short link", () => {
  afterEach(() => void vi.unstubAllGlobals());

  it("makes a name out of what was typed", () => {
    expect(cleanSlug("  Cyn Nity! ")).toBe("cyn-nity");
    expect(cleanSlug("@cyn_nity")).toBe("cyn-nity");
    expect(cleanSlug("-café--")).toBe("cafe");
  });

  it("refuses names the site uses itself, and codes of long links", () => {
    expect(slugProblem("cyn")).toBe("");
    for (const bad of ["", "c", "me", "assets", "1abc", "a".repeat(31)]) expect(slugProblem(bad)).not.toBe("");
  });

  it("fills in the file that puts it online", () => {
    vi.stubGlobal("window", { location: { origin: "https://app.example", hostname: "app.example" } });
    const url = new URL(publishUrl("cyn", "2abc_-"));
    expect(url.hostname).toBe("github.com");
    expect(url.searchParams.get("filename")).toBe("public/me/p/cyn.json");
    expect(JSON.parse(url.searchParams.get("value")!)).toEqual({ page: "2abc_-" });
    expect(shortUrl("cyn")).toMatch(/\/cyn\/$/);
  });
});
