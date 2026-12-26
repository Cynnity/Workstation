import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import { db } from "./db";
import { localFiles, storage } from "./storage";
import { onFileChange, type FileChange } from "./sync/fileEvents";

beforeEach(async () => {
  await Promise.all(db.tables.map((table) => table.clear()));
});

describe("storage", () => {
  it("round-trips notes and data under their Dropbox paths", async () => {
    await storage.writeMarkdown("n1", "# Hi");
    await storage.writeJson("budget.json", { version: 1, total: 5 });
    await storage.writeJson("invalid-budget.json", { odd: true });
    expect(await storage.readMarkdown("n1")).toBe("# Hi");
    expect(await storage.readJson("budget.json")).toEqual({ version: 1, total: 5 });
    expect([...(await localFiles.listFiles()).keys()].sort()).toEqual([
      "data/budget.json",
      "pages/n1.md",
    ]);
  });

  it("won't replace a file that changed in the meantime", async () => {
    const seen: FileChange[] = [];
    const stop = onFileChange((change) => seen.push(change));
    await storage.writeMarkdown("n1", "edited");
    expect(await storage.replaceFile("pages/n1.md", "stale", "remote")).toBe(false);
    expect(await storage.readMarkdown("n1")).toBe("edited");
    expect(await storage.replaceFile("pages/n1.md", "edited", "remote")).toBe(true);
    expect(seen).toEqual([
      { path: "pages/n1.md", previous: "edited", next: "remote" },
    ]);
    stop();
  });

  it("never overwrites sync history with starter content", async () => {
    await localFiles.putBase({ path: "data/a.json", contents: "{}", rev: "r1" });
    await storage.markAsStarter("data/a.json", '{"sample":1}');
    expect((await localFiles.listBases())[0].rev).toBe("r1");
  });
});
