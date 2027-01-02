import { useEffect } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { X } from "lucide-react";
import { SKILLS, type RpgNews } from "@/lib/rpg";

const SHOW_MS = 5_500;
const SPARKS = Array.from({ length: 20 }, (_, i) => ({
  angle: (i / 20) * 2 * Math.PI,
  far: i % 2 === 0 ? 150 : 112,
  color: SKILLS[i % SKILLS.length].color,
}));

/** A short moment for a new level. It goes away by itself and never blocks what you're doing. */
export function LevelUp({ news, onClose }: { news: RpgNews | null; onClose: () => void }) {
  const still = useReducedMotion();
  useEffect(() => {
    if (!news) return;
    const timer = window.setTimeout(onClose, SHOW_MS);
    return () => window.clearTimeout(timer);
  }, [news, onClose]);

  const extra = news && [
    ...news.skills.map((s) => `${SKILLS.find((x) => x.id === s.id)!.name} level ${s.level}`),
    ...news.badges.map((b) => `Badge: ${b}`),
    ...news.titles.map((t) => `Title: ${t}`),
  ];
  return createPortal(
    <div role="status" className="pointer-events-none fixed inset-0 z-[70] flex items-center justify-center p-6">
      <AnimatePresence>
        {news?.level && (
          <motion.button
            key={news.level}
            type="button"
            onClick={onClose}
            initial={{ opacity: 0, scale: still ? 1 : 0.7 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: still ? 1 : 0.92, transition: { duration: 0.18 } }}
            transition={{ type: "spring", stiffness: 260, damping: 18 }}
            className="pointer-events-auto relative w-full max-w-[17rem] rounded-3xl border border-line/[0.12] bg-card px-6 py-8 text-center shadow-2xl"
          >
            {/* Tapping anywhere on it closes it */}
            <span aria-hidden className="absolute top-3 right-3 flex h-8 w-8 items-center justify-center rounded-full bg-line/[0.07] text-ink-soft">
              <X className="h-4 w-4" />
            </span>
            <span className="sr-only">Close. </span>
            {!still && SPARKS.map(({ angle, far, color }, i) => (
              <motion.span
                key={i}
                aria-hidden
                className="absolute top-[38%] left-1/2 h-2 w-2 rounded-full"
                style={{ backgroundColor: color }}
                initial={{ x: "-50%", y: "-50%", scale: 0, opacity: 1 }}
                animate={{ x: Math.cos(angle) * far, y: Math.sin(angle) * far, scale: [0, 1.2, 0], opacity: [1, 1, 0] }}
                transition={{ duration: 1.1, delay: 0.12, ease: [0.16, 1, 0.3, 1] }}
              />
            ))}
            <span className="block text-[14px] text-ink-soft">You reached level</span>
            <motion.span
              className="mt-1 block text-[84px] leading-none font-semibold tracking-tight text-[var(--ws-accent)]"
              initial={still ? false : { scale: 1.7, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: "spring", stiffness: 300, damping: 16, delay: 0.1 }}
            >
              {news.level}
            </motion.span>
            {extra && extra.length > 0 && (
              <span className="mt-3 block text-[13px] leading-relaxed text-ink">
                {extra.slice(0, 4).map((line) => <span key={line} className="block">{line}</span>)}
                {extra.length > 4 && <span className="block text-ink-soft">and {extra.length - 4} more</span>}
              </span>
            )}
          </motion.button>
        )}
      </AnimatePresence>
    </div>,
    document.body,
  );
}
