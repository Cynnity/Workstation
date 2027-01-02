import "fake-indexeddb/auto";
import { expect, it } from "vitest";
import { db } from "./db";
import { pdfFiles } from "./pdfFiles";

it("keeps PDFs on this device, apart from everything that syncs", async () => {
  const contents = new TextEncoder().encode("%PDF made up").buffer as ArrayBuffer;
  await pdfFiles.save("abc", "Lecture 1.pdf", contents);
  expect(new TextDecoder().decode((await pdfFiles.load("abc"))!)).toBe("%PDF made up");
  expect(await pdfFiles.load("other")).toBeNull();
  await db.open();
  expect(db.tables.map((t) => t.name)).not.toContain("files");
  expect(await db.records.count()).toBe(0);
  await pdfFiles.remove(["abc"]);
  expect(await pdfFiles.names()).toEqual([]);
});
