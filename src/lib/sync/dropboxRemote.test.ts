import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ChangedElsewhereError } from "./engine";
import { dropboxBackups, dropboxRemote } from "./dropboxRemote";

vi.mock("../dropbox", () => ({ getValidAccessToken: async () => "token" }));

const fetchMock = vi.fn<(url: string, init: RequestInit) => Promise<Response>>();
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status });

beforeEach(() => vi.stubGlobal("fetch", fetchMock));
afterEach(() => {
  fetchMock.mockReset();
  vi.unstubAllGlobals();
});

describe("dropboxBackups", () => {
  it("lists only backups, from a folder the sync never reads", async () => {
    const files = ["workstation-2030-W06.json", "something-else.json"].map((name, i) => ({ ".tag": "file", name, rev: `${i}` }));
    fetchMock.mockResolvedValueOnce(json({ entries: files, cursor: "c", has_more: false }));
    expect(await dropboxBackups.list()).toEqual([{ name: "workstation-2030-W06.json", rev: "0" }]);
    expect(JSON.parse(fetchMock.mock.calls[0][1].body as string)).toMatchObject({ path: "/backups" });
  });

  it("uploads next to the data, without replacing one that is there", async () => {
    fetchMock.mockResolvedValueOnce(json({ rev: "9" }));
    expect(await dropboxBackups.write("workstation-2030-W06.json", "{}", null)).toBe("9");
    const headers = fetchMock.mock.calls[0][1].headers as Record<string, string>;
    expect(JSON.parse(headers["Dropbox-API-Arg"])).toMatchObject({ path: "/backups/workstation-2030-W06.json", mode: "add" });
  });
});

describe("dropboxRemote", () => {
  it("lists every page, skipping missing folders and unrelated files", async () => {
    fetchMock
      .mockResolvedValueOnce(json({ error_summary: "path/not_found/.." }, 409))
      .mockResolvedValueOnce(
        json({
          entries: [
            { ".tag": "file", name: "a.md", rev: "1" },
            { ".tag": "folder", name: "sub" },
            { ".tag": "file", name: "photo.png", rev: "2" },
          ],
          cursor: "c",
          has_more: true,
        }),
      )
      .mockResolvedValueOnce(
        json({
          entries: [{ ".tag": "file", name: "b.md", rev: "3" }],
          cursor: "c",
          has_more: false,
        }),
      );
    expect(await dropboxRemote.list()).toEqual([
      { path: "pages/a.md", rev: "1" },
      { path: "pages/b.md", rev: "3" },
    ]);
  });

  it("only overwrites the revision it knows about", async () => {
    fetchMock.mockResolvedValueOnce(
      json({ error_summary: "path/conflict/file/.." }, 409),
    );
    await expect(
      dropboxRemote.write("pages/a.md", "x", "rev1"),
    ).rejects.toBeInstanceOf(ChangedElsewhereError);
    const headers = fetchMock.mock.calls[0][1].headers as Record<string, string>;
    expect(JSON.parse(headers["Dropbox-API-Arg"])).toMatchObject({
      path: "/pages/a.md",
      mode: { ".tag": "update", update: "rev1" },
      strict_conflict: true,
    });
  });

  it("explains missing permissions", async () => {
    fetchMock.mockResolvedValueOnce(
      json({ error_summary: "missing_scope/.." }, 401),
    );
    await expect(dropboxRemote.list()).rejects.toThrow(/Permissions tab/);
  });
});
