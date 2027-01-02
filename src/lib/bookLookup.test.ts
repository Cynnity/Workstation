import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanIsbn, lookUpBook, splitTitle } from "./bookLookup";

describe("barcode numbers", () => {
  it("reads them with or without dashes, and older short ones", () => {
    expect(cleanIsbn("978-4-08-872509-3")).toBe("9784088725093");
    expect(cleanIsbn(" 9798855405651 ")).toBe("9798855405651");
    expect(cleanIsbn("1974709930")).toBe("9781974709939");
    expect(cleanIsbn("4-08-882242-X")).toBeNull();
  });
  it("refuses typing mistakes and other barcodes", () => {
    for (const code of ["9784088725094", "1920979005006", "4902370548501", "97840887250", "", "9790000000001"]) {
      expect(cleanIsbn(code)).toBeNull();
    }
  });
});

describe("titles from the lookups", () => {
  // Real ones, as they come
  const cases: [string, string, number | undefined, string?][] = [
    ["葬送のフリーレン = FRIEREN. VOL.1", "葬送のフリーレン", 1, "FRIEREN"],
    ["葬送のフリーレン Vol. 9", "葬送のフリーレン", 9],
    ["【推しの子】 3 (ヤングジャンプコミックス) Comic", "【推しの子】", 3],
    ["【推しの子】 12 [Oshi no Ko 12]", "【推しの子】", 12],
    ["推しの子. 8", "推しの子", 8],
    ["かぐや様は告らせたい 19 ~天才たちの恋愛頭脳戦~", "かぐや様は告らせたい ~天才たちの恋愛頭脳戦~", 19],
    ["ＳＰＹ×ＦＡＭＩＬＹ10", "SPY×FAMILY", 10],
    ["DAN DA DAN vol.1 [Japanese Edition]", "DAN DA DAN", 1],
    ["ダンダダン = DAN DA DAN. 14", "ダンダダン", 14, "DAN DA DAN"],
    ["One piece 巻1", "One piece", 1],
    ["ONE PIECE. 巻91", "ONE PIECE", 91],
    ["ぼっち・ざ・ろっく！アンソロジーコミック　６", "ぼっち・ざ・ろっく!アンソロジーコミック", 6],
    ["[Oshi no Ko] (11)", "[Oshi no Ko]", 11],
    ["Jujutsu Kaisen, Vol. 18", "Jujutsu Kaisen", 18],
    ["Frieren: Beyond Journey’s End 13", "Frieren: Beyond Journey’s End", 13],
    ["Bocchi the Rock!, Vol. 5", "Bocchi the Rock!", 5],
    ["呪術廻戦 通常版", "呪術廻戦 通常版", undefined],
    ["20th Century Boys", "20th Century Boys", undefined],
    ["Expo 2025", "Expo 2025", undefined],
    ["7", "7", undefined],
  ];
  it.each(cases)("%s", (text, title, volume, other) => {
    expect(splitTitle(text)).toEqual({ title, ...(volume !== undefined && { volume }), ...(other && { other }) });
  });
});

describe("looking a book up", () => {
  const answers = (by: Record<string, unknown>) => {
    const asked: string[] = [];
    vi.stubGlobal("fetch", async (url: string) => {
      asked.push(url);
      const key = Object.keys(by).find((k) => url.includes(k));
      if (!key || by[key] === "down") throw new TypeError("offline");
      return new Response(JSON.stringify(by[key]));
    });
    return asked;
  };
  afterEach(() => vi.unstubAllGlobals());

  it("asks the Japanese one for Japanese books and sends nothing but the number", async () => {
    const asked = answers({ openbd: [{ summary: { title: "推しの子. 8" } }] });
    expect(await lookUpBook("9784088923635")).toEqual({ language: "ja", title: "推しの子", volume: 8 });
    expect(asked).toEqual(["https://api.openbd.jp/v1/get?isbn=9784088923635"]);
  });
  it("tries the other one when it isn't there", async () => {
    answers({ openbd: [null], openlibrary: { "ISBN:9784088923635": { title: "【推しの子】 8 [Oshi no Ko 8]" } } });
    expect(await lookUpBook("9784088923635")).toEqual({ language: "ja", title: "【推しの子】", volume: 8 });
  });
  it("uses Open Library for English books", async () => {
    const asked = answers({ openlibrary: { "ISBN:9781974709953": { title: "Chainsaw Man, Vol. 3" } } });
    expect(await lookUpBook("9781974709953")).toEqual({ language: "en", title: "Chainsaw Man", volume: 3 });
    expect(asked).toHaveLength(1);
  });
  it("says when it isn't known, and fails when nothing could be asked", async () => {
    answers({ openlibrary: {} });
    expect(await lookUpBook("9781974709953")).toBeNull();
    answers({ openlibrary: "down", openbd: "down" });
    await expect(lookUpBook("9784088923635")).rejects.toThrow();
    // Only one of the two is down: its answer may have been the right one
    answers({ openbd: "down", openlibrary: {} });
    await expect(lookUpBook("9784088923635")).rejects.toThrow();
  });
});
