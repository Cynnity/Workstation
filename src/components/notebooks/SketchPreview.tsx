import { useEffect, useRef, useState } from "react";
import { sketchFile } from "@/lib/notebooks";
import { boundsOf, PAGE_WIDTH } from "@/lib/sketch";
import { storage } from "@/lib/storage";
import { onFileChange } from "@/lib/sync/fileEvents";
import type { Mark, SketchState } from "@/types/notebooks";
import { drawMarks, isDark, onThemeChange, prepare } from "./drawMarks";

/** A small picture of a sketch, from the top of what was drawn. */
export function SketchPreview({ pageId, className = "" }: { pageId: string; className?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [marks, setMarks] = useState<Mark[]>([]);

  useEffect(() => {
    let current = true;
    const load = () =>
      void storage.readJson<SketchState>(sketchFile(pageId)).then((file) => {
        if (current && Array.isArray(file?.marks)) setMarks(file.marks);
      });
    load();
    const stop = onFileChange(({ path }) => path === `data/${sketchFile(pageId)}` && load());
    return () => {
      current = false;
      stop();
    };
  }, [pageId]);

  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    function draw() {
      if (!element || element.clientWidth === 0) return;
      const scale = element.clientWidth / PAGE_WIDTH;
      const first = Math.min(...marks.map((m) => boundsOf(m).y), Infinity);
      const top = Number.isFinite(first) ? Math.max(0, first - 120) : 0;
      drawMarks(prepare(element, element.clientWidth, element.clientHeight, { scale, x: 0, y: -top * scale }), marks, isDark());
    }
    draw();
    return onThemeChange(draw);
  }, [marks]);

  return <canvas ref={canvas} aria-hidden className={className} />;
}
