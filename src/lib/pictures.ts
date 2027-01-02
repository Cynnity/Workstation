import { makeId } from "@/lib/id";
import { storage } from "@/lib/storage";

interface PictureFile {
  version: 1;
  /** A data URL, or null once deleted, because a sync never removes data files */
  image: string | null;
  updatedAt: number;
}

export interface Picture {
  id: string;
  image: string;
}

export function fitWithin(width: number, height: number, max: number) {
  const scale = Math.min(1, max / Math.max(width, height));
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

/** Turns a picked photo or screenshot into a smaller picture that can be saved. */
export async function shrinkPicture(
  file: Blob,
  options: { idPrefix: string; maxSide: number; quality: number; problem: string },
): Promise<Picture> {
  const url = URL.createObjectURL(file);
  try {
    const picture = new Image();
    picture.src = url;
    await picture.decode();
    const { width, height } = fitWithin(picture.naturalWidth, picture.naturalHeight, options.maxSide);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d")!;
    // See-through parts would turn black, which scanners can't read
    context.fillStyle = "#fff";
    context.fillRect(0, 0, width, height);
    context.drawImage(picture, 0, 0, width, height);
    return { id: makeId(options.idPrefix), image: canvas.toDataURL("image/jpeg", options.quality) };
  } catch {
    throw new Error(options.problem);
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Removes pictures of something that was deleted. The function it returns puts them back. */
export function removePictures(files: ReturnType<typeof pictureFiles>, ids: string[]): () => Promise<void> {
  const pictures = files.load(ids);
  const cleared = pictures.then(() => files.remove(ids));
  return () => cleared.then(async () => files.save(await pictures));
}

/** Pictures saved one per file, as `data/<prefix>-<id>.json`, so they sync one by one. */
export function pictureFiles(prefix: string) {
  const fileName = (id: string) => `${prefix}-${id}.json`;
  const write = (id: string, image: string | null) =>
    storage.writeJson(fileName(id), { version: 1, image, updatedAt: Date.now() } satisfies PictureFile);
  return {
    isFile: (path: string) => path.startsWith(`data/${prefix}-`),
    async load(ids: string[]): Promise<Picture[]> {
      const files = await Promise.all(ids.map((id) => storage.readJson<PictureFile>(fileName(id))));
      return files.flatMap((file, i) => (file?.image ? [{ id: ids[i], image: file.image }] : []));
    },
    async save(pictures: Picture[]): Promise<void> {
      for (const { id, image } of pictures) await write(id, image);
    },
    async remove(ids: string[]): Promise<void> {
      for (const id of ids) await write(id, null);
    },
  };
}
