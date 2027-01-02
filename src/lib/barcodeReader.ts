import { prepareZXingModule, readBarcodes } from "zxing-wasm/reader";
import scannerUrl from "zxing-wasm/reader/zxing_reader.wasm?url";

// Comes with the app. Without this it would be fetched from someone else's server.
prepareZXingModule({
  overrides: { locateFile: (path: string, prefix: string) => (path.endsWith(".wasm") ? scannerUrl : prefix + path) },
});

/** The numbers of all product barcodes in a picture. iPhones have no reader of their own. */
export async function readProductCodes(picture: Blob | ImageData): Promise<string[]> {
  const found = await readBarcodes(picture, { formats: ["EAN13"], tryHarder: true });
  return found.filter((code) => code.isValid).map((code) => code.text);
}
