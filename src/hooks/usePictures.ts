import { useEffect, useState } from "react";
import type { pictureFiles } from "@/lib/pictures";
import { onFileChange } from "@/lib/sync/fileEvents";

/** Saved pictures by their id. Ones not synced yet are missing. */
export function usePictures(files: ReturnType<typeof pictureFiles>, ids: string[]): Record<string, string> {
  const [pictures, setPictures] = useState<Record<string, string>>({});
  const wanted = ids.join(",");
  useEffect(() => {
    let current = true;
    const load = () =>
      void files.load(wanted ? wanted.split(",") : []).then((found) => {
        if (current) setPictures(Object.fromEntries(found.map((p) => [p.id, p.image])));
      });
    load();
    const stop = onFileChange(({ path }) => files.isFile(path) && load());
    return () => {
      current = false;
      stop();
    };
  }, [files, wanted]);
  return pictures;
}
