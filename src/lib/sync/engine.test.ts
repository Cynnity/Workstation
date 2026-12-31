import { describe, expect, it } from "vitest";
import { purchaseExpense, withExpense } from "../shopping";
import type { ShoppingItem } from "@/types/shopping";
import type { TripExpense } from "@/types/trip";
import {
  ChangedElsewhereError,
  runSync,
  type LocalStore,
  type RemoteStore,
  type SyncBase,
} from "./engine";

class FakeRemote implements RemoteStore {
  files = new Map<string, { contents: string; rev: string }>();
  beforeWrite: (() => void) | null = null;
  private counter = 0;

  put(path: string, contents: string): string {
    const rev = `r${++this.counter}`;
    this.files.set(path, { contents, rev });
    return rev;
  }
  async list() {
    return [...this.files].map(([path, { rev }]) => ({ path, rev }));
  }
  async read({ path }: { path: string }) {
    const file = this.files.get(path);
    if (!file) throw new ChangedElsewhereError();
    return file.contents;
  }
  async write(path: string, contents: string, expectedRev: string | null) {
    const hook = this.beforeWrite;
    this.beforeWrite = null;
    hook?.();
    if ((this.files.get(path)?.rev ?? null) !== expectedRev) {
      throw new ChangedElsewhereError();
    }
    return this.put(path, contents);
  }
  async remove(path: string, expectedRev: string) {
    if (this.files.get(path)?.rev !== expectedRev) throw new ChangedElsewhereError();
    this.files.delete(path);
  }
}

class FakeDevice implements LocalStore {
  files = new Map<string, string>();
  bases = new Map<string, SyncBase>();

  async listFiles() {
    return new Map(this.files);
  }
  async replaceFile(path: string, expected: string | null, next: string | null) {
    if ((this.files.get(path) ?? null) !== expected) return false;
    if (next === null) this.files.delete(path);
    else this.files.set(path, next);
    return true;
  }
  async listBases() {
    return [...this.bases.values()];
  }
  async putBase(base: SyncBase) {
    this.bases.set(base.path, base);
  }
  async deleteBase(path: string) {
    this.bases.delete(path);
  }

  setItems(...ids: string[]) {
    this.files.set(DATA, items(...ids));
  }
  ids(): string[] {
    const { items } = JSON.parse(this.files.get(DATA)!) as {
      items: { id: string }[];
    };
    return items.map((i) => i.id).sort();
  }
}

const DATA = "data/budget.json";
const NOTE = "pages/a.md";
const items = (...ids: string[]) =>
  JSON.stringify({ version: 1, items: ids.map((id) => ({ id })) }, null, 2);

async function pairWith(setup: (first: FakeDevice) => void) {
  const remote = new FakeRemote();
  const phone = new FakeDevice();
  const laptop = new FakeDevice();
  setup(phone);
  await runSync(phone, remote);
  await runSync(laptop, remote);
  return { remote, phone, laptop };
}

describe("runSync", () => {
  it("copies everything to a new device", async () => {
    const { laptop } = await pairWith((d) => {
      d.setItems("a");
      d.files.set(NOTE, "hello");
    });
    expect(laptop.ids()).toEqual(["a"]);
    expect(laptop.files.get(NOTE)).toBe("hello");
  });

  it("does nothing when nothing changed", async () => {
    const { remote, phone } = await pairWith((d) => d.setItems("a"));
    const before = remote.files.get(DATA)!.rev;
    expect(await runSync(phone, remote)).toMatchObject({
      uploaded: 0,
      downloaded: 0,
      merged: 0,
    });
    expect(remote.files.get(DATA)!.rev).toBe(before);
  });

  it("merges edits made on two devices while both were offline", async () => {
    const { remote, phone, laptop } = await pairWith((d) => d.setItems("a", "b"));
    phone.setItems("a", "b", "from-phone");
    laptop.setItems("b", "from-laptop"); // also deleted "a"
    await runSync(phone, remote);
    await runSync(laptop, remote);
    await runSync(phone, remote);
    expect(laptop.ids()).toEqual(["b", "from-laptop", "from-phone"]);
    expect(phone.ids()).toEqual(laptop.ids());
  });

  it("logs one expense when the same thing is bought on two offline devices", async () => {
    const TRIP = "data/japan-trip.json";
    const LIST = "data/shopping.json";
    const wanted: ShoppingItem = { id: "buy-1", name: "Figure", store: "", quantity: 1, createdAt: 1 };
    const { remote, phone, laptop } = await pairWith((d) => {
      d.files.set(TRIP, JSON.stringify({ version: 1, expenses: [], updatedAt: 1 }));
      d.files.set(LIST, JSON.stringify({ version: 1, items: [wanted], updatedAt: 1 }));
    });
    const buy = (device: FakeDevice, paid: number, updatedAt: number) => {
      const trip = JSON.parse(device.files.get(TRIP)!) as { expenses: TripExpense[] };
      const [item] = (JSON.parse(device.files.get(LIST)!) as { items: ShoppingItem[] }).items;
      const expenses = withExpense(trip.expenses, purchaseExpense(item, paid, "2030-05-01"));
      device.files.set(TRIP, JSON.stringify({ ...trip, expenses, updatedAt }));
    };
    buy(phone, 1000, 2);
    buy(laptop, 900, 3);
    await runSync(phone, remote);
    await runSync(laptop, remote);
    await runSync(phone, remote);
    const amounts = (device: FakeDevice) =>
      (JSON.parse(device.files.get(TRIP)!) as { expenses: TripExpense[] }).expenses.map((e) => e.amountJpy);
    expect(amounts(phone)).toEqual([900]);
    expect(amounts(laptop)).toEqual([900]);
  });

  it("does not lose an upload that lands in the middle of a sync", async () => {
    const { remote, phone } = await pairWith((d) => d.setItems("a"));
    phone.setItems("a", "mine");
    remote.beforeWrite = () => remote.put(DATA, items("a", "theirs"));
    await runSync(phone, remote);
    expect(phone.ids()).toEqual(["a", "mine", "theirs"]);
    expect(remote.files.get(DATA)!.contents).toBe(phone.files.get(DATA));
  });

  it("does not lose something typed in the middle of a sync", async () => {
    const { remote, phone, laptop } = await pairWith((d) => d.setItems("a"));
    laptop.setItems("a", "theirs");
    await runSync(laptop, remote);
    const replace = phone.replaceFile.bind(phone);
    let typed = false;
    phone.replaceFile = async (...args) => {
      if (!typed) {
        typed = true;
        phone.setItems("a", "typed");
      }
      return replace(...args);
    };
    await runSync(phone, remote);
    expect(phone.ids()).toEqual(["a", "theirs", "typed"]);
  });

  it("spreads note deletions, unless the note was edited elsewhere", async () => {
    const { remote, phone, laptop } = await pairWith((d) => {
      d.setItems("a");
      d.files.set(NOTE, "hello");
      d.files.set("pages/b.md", "bye");
    });
    phone.files.delete(NOTE);
    phone.files.delete("pages/b.md");
    laptop.files.set(NOTE, "hello again");
    await runSync(laptop, remote);
    await runSync(phone, remote);
    await runSync(laptop, remote);
    expect(phone.files.get(NOTE)).toBe("hello again");
    expect(laptop.files.has("pages/b.md")).toBe(false);
  });

  it("never treats an emptied folder as a request to delete", async () => {
    const { remote, phone } = await pairWith((d) => {
      d.setItems("a");
      d.files.set(NOTE, "hello");
    });
    remote.files.clear();
    await runSync(phone, remote);
    expect(phone.files.get(NOTE)).toBe("hello");
    expect(remote.files.size).toBe(2);
  });

  it("restores a data file instead of deleting it when one side lost it", async () => {
    const { remote, phone, laptop } = await pairWith((d) => {
      d.setItems("a");
      d.files.set(NOTE, "hello");
    });
    remote.files.delete(DATA);
    await runSync(phone, remote);
    expect(remote.files.has(DATA)).toBe(true);
    laptop.files.delete(DATA);
    await runSync(laptop, remote);
    expect(laptop.ids()).toEqual(["a"]);
  });

  it("replaces untouched samples with real data on a new device", async () => {
    const { remote } = await pairWith((d) => d.setItems("real"));
    const fresh = new FakeDevice();
    fresh.setItems("sample-1", "sample-2");
    fresh.bases.set(DATA, {
      path: DATA,
      contents: items("sample-1", "sample-2"),
      rev: null,
    });
    await runSync(fresh, remote);
    expect(fresh.ids()).toEqual(["real"]);
    expect(remote.files.get(DATA)!.contents).toBe(items("real"));
  });

  it("combines both sides when an existing device first connects", async () => {
    const { remote } = await pairWith((d) => d.setItems("there"));
    const existing = new FakeDevice();
    existing.setItems("here");
    await runSync(existing, remote);
    expect(existing.ids()).toEqual(["here", "there"]);
  });

  it("leaves unreadable files alone and still syncs the rest", async () => {
    const { remote, phone } = await pairWith((d) => {
      d.setItems("a");
      d.files.set(NOTE, "hello");
    });
    remote.put(DATA, "{ broken");
    phone.setItems("a", "b");
    phone.files.set(NOTE, "edited");
    const report = await runSync(phone, remote);
    expect(report.skipped).toEqual([{ path: DATA, reason: "isn't valid JSON" }]);
    expect(remote.files.get(DATA)!.contents).toBe("{ broken");
    expect(remote.files.get(NOTE)!.contents).toBe("edited");
  });

  it("upgrades old files on both sides without calling it a conflict", async () => {
    const remote = new FakeRemote();
    const phone = new FakeDevice();
    remote.put(NOTE, "<p>hi</p>");
    phone.files.set(NOTE, "hi");
    const upgrade = async (_: string, text: string) =>
      text.replace(/<\/?p>/g, "");
    await runSync(phone, remote, upgrade);
    expect(phone.files.get(NOTE)).toBe("hi");
    expect(remote.files.get(NOTE)!.contents).toBe("hi");
  });
});
