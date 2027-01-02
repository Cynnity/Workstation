// Mozilla's PDF.js. Big, so only import() this once a PDF is opened.
import { getDocument, GlobalWorkerOptions, TextLayer, type PDFDocumentProxy } from "pdfjs-dist/legacy/build/pdf.mjs";
import { PdfProblem } from "./pdfNotes";
import workerUrl from "pdfjs-dist/legacy/build/pdf.worker.min.mjs?url";

GlobalWorkerOptions.workerSrc = workerUrl;

/** Fonts, character maps and picture formats that some PDFs need. Each is only fetched when one does. */
const EXTRAS = import.meta.glob<string>(
  [
    "/node_modules/pdfjs-dist/cmaps/*.bcmap",
    "/node_modules/pdfjs-dist/standard_fonts/*.{pfb,ttf}",
    "/node_modules/pdfjs-dist/wasm/{jbig2,openjpeg,qcms_bg}.wasm",
  ],
  { query: "?url&no-inline", import: "default", eager: true },
);
const extraUrls = new Map(Object.entries(EXTRAS).map(([path, url]) => [path.slice(path.lastIndexOf("/") + 1), url]));

class ExtraFiles {
  async fetch({ filename }: { filename: string }): Promise<Uint8Array> {
    const url = extraUrls.get(filename);
    const response = url ? await fetch(url) : null;
    if (!response?.ok) throw new Error(`Missing for this PDF: ${filename}`);
    return new Uint8Array(await response.arrayBuffer());
  }
}

/** Opens a PDF. Call `loadingTask.destroy()` on it when it's closed. */
export async function openPdf(contents: ArrayBuffer): Promise<PDFDocumentProxy> {
  try {
    return await getDocument({
      // A copy, because it's handed over to the worker
      data: new Uint8Array(contents.slice(0)),
      BinaryDataFactory: ExtraFiles,
      cMapPacked: true,
      useWorkerFetch: false,
    }).promise;
  } catch (error) {
    const { name } = error as Error;
    if (name === "PasswordException") throw new PdfProblem("This PDF is locked with a password. Save a copy without one and pick that.");
    if (name === "InvalidPDFException") throw new PdfProblem("This file isn’t a PDF, or it’s damaged.");
    throw error;
  }
}

/** Fetches the rest of the viewer, so it's there without internet too. */
export const keepWorker = () => fetch(workerUrl).then(() => undefined, () => undefined);

export { TextLayer };
export type { PDFDocumentProxy };
