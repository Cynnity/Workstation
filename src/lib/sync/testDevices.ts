import {
  ChangedElsewhereError,
  type LocalStore,
  type RemoteStore,
  type SyncBase,
} from "./engine";

/** Stand-ins for Dropbox and for a phone or laptop. Only used by tests. */
export class FakeRemote implements RemoteStore {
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

export class FakeDevice implements LocalStore {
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
}
