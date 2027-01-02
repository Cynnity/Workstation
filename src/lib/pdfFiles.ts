import Dexie, { type EntityTable } from "dexie";

interface PdfFile {
  /** Fingerprint of the contents */
  print: string;
  name: string;
  contents: ArrayBuffer;
  addedAt: number;
}

/**
 * The PDFs picked on this device. They're too big to sync or to put in backups,
 * so they have a database of their own and the one with your data stays as it is.
 */
class PdfDatabase extends Dexie {
  files!: EntityTable<PdfFile, "print">;
  constructor() {
    super("my-workstation-pdfs");
    this.version(1).stores({ files: "print" });
  }
}
const database = new PdfDatabase();

export const pdfFiles = {
  async save(print: string, name: string, contents: ArrayBuffer): Promise<void> {
    await database.files.put({ print, name, contents, addedAt: Date.now() });
    // Asks the browser not to clear it when space runs low
    void navigator.storage?.persist?.().catch(() => false);
  },
  load: async (print: string): Promise<ArrayBuffer | null> => (await database.files.get(print))?.contents ?? null,
  names: async (): Promise<string[]> => database.files.toCollection().primaryKeys(),
  remove: (prints: string[]): Promise<void> => database.files.bulkDelete(prints),
};
