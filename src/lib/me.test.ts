import { describe, expect, it } from "vitest";
import { cleanHandle, decodePage, emptyProfile, encodePage, socialUrl, toPage, wifiCode } from "./me";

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
    expect(await decodePage(code)).toEqual(page);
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
