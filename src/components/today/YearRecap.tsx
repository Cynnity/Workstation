import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  BookOpen, CalendarCheck, ChevronLeft, ChevronRight, Crosshair, Dumbbell, Flame, Gamepad2, GalleryVerticalEnd, Repeat, Sparkles, Wallet, X,
} from "lucide-react";
import { AnimatedNumber } from "@/components/AnimatedNumber";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { getTodayDateKey } from "@/config/widgets";
import { formatCurrency } from "@/lib/budget";
import { getYearRecap, recapYear, type RecapData, type RecapSlide, type RecapTopic } from "@/lib/yearRecap";

const LOOK: Record<RecapTopic, { icon: typeof Flame; from: string; accent: string }> = {
  days: { icon: Flame, from: "#5a3310", accent: "#f0b45f" },
  tasks: { icon: CalendarCheck, from: "#123f55", accent: "#79c6e6" },
  gym: { icon: Dumbbell, from: "#5a2318", accent: "#f0957c" },
  habits: { icon: Repeat, from: "#144536", accent: "#74d3aa" },
  money: { icon: Wallet, from: "#1d4a2c", accent: "#8bd89f" },
  journal: { icon: BookOpen, from: "#3a2a60", accent: "#c0a9f2" },
  games: { icon: Gamepad2, from: "#4c2258", accent: "#dea0ea" },
  deadlock: { icon: Crosshair, from: "#54321c", accent: "#efc08d" },
  cards: { icon: GalleryVerticalEnd, from: "#2a2f63", accent: "#a9b4f5" },
};

const write = (slide: RecapSlide) => (n: number) =>
  slide.money ? formatCurrency(n) : Math.round(n).toLocaleString();

/** Counts up from zero when its slide appears. */
function CountUp({ slide }: { slide: RecapSlide }) {
  const still = useReducedMotion();
  const [value, setValue] = useState(still ? slide.value : 0);
  useEffect(() => {
    const frame = requestAnimationFrame(() => setValue(slide.value));
    return () => cancelAnimationFrame(frame);
  }, [slide.value]);
  return <AnimatedNumber value={value} format={write(slide)} />;
}

export function YearRecap({ data, onClose }: { data: RecapData; onClose: () => void }) {
  const year = recapYear(getTodayDateKey());
  const slides = useMemo(() => getYearRecap(year, data), [year, data]);
  const [at, setAt] = useState(0);
  // The first page is the title, the last one the summary
  const last = slides.length + 1;
  const page = Math.min(at, last);
  const slide = slides[page - 1];
  const look = slide ? LOOK[slide.topic] : { icon: Sparkles, from: "#3d2a5c", accent: "#d9c2ff" };
  const Icon = look.icon;
  const go = (step: number) => setAt(Math.min(last, Math.max(0, page + step)));

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        showCloseButton={false}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight") go(1);
          if (e.key === "ArrowLeft") go(-1);
        }}
        className="flex h-dvh max-h-dvh w-full max-w-full flex-col gap-0 overflow-hidden rounded-none border-0 bg-[#121212] p-0 text-white sm:h-[44rem] sm:max-h-[92dvh] sm:max-w-md sm:rounded-3xl"
      >
        <DialogTitle className="sr-only">Your {year}</DialogTitle>
        <DialogDescription className="sr-only">Page {page + 1} of {last + 1}</DialogDescription>
        <motion.div
          aria-hidden
          key={look.from}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.6 }}
          className="absolute inset-0"
          style={{ background: `radial-gradient(130% 80% at 80% 0%, ${look.from}, transparent 75%), radial-gradient(90% 60% at 0% 100%, ${look.from}99, transparent 70%)` }}
        />
        <div className="relative flex items-center gap-3 px-5 pt-[calc(1rem+env(safe-area-inset-top))]">
          <div aria-hidden className="flex flex-1 gap-1">
            {Array.from({ length: last + 1 }, (_, i) => (
              <span key={i} className="h-1 flex-1 overflow-hidden rounded-full bg-white/20">
                <span className="block h-full rounded-full bg-white transition-[width] duration-300" style={{ width: i <= page ? "100%" : "0%" }} />
              </span>
            ))}
          </div>
        </div>

        <div className="relative min-h-0 flex-1" onClick={() => go(1)}>
          <AnimatePresence mode="wait">
            <motion.div
              key={page}
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -16, transition: { duration: 0.14 } }}
              transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
              className="flex h-full flex-col justify-center overflow-y-auto px-8 py-4"
            >
              {page === 0 ? (
                <>
                  <Sparkles className="mb-6 h-10 w-10" style={{ color: look.accent }} />
                  <p className="text-[64px] leading-none font-bold tracking-tighter">{year}</p>
                  <p className="mt-4 max-w-xs text-[18px] leading-snug text-white/85">
                    {slides.length > 0
                      ? "Here’s what you put into it."
                      : "Nothing to look back on yet. Use the app for a while and come back."}
                  </p>
                </>
              ) : slide ? (
                <>
                  <motion.div initial={{ scale: 0.4, rotate: -14 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: "spring", stiffness: 260, damping: 16 }} className="mb-6 self-start">
                    <Icon className="h-12 w-12" style={{ color: look.accent }} />
                  </motion.div>
                  <p className="text-[clamp(3.25rem,18vw,5.5rem)] leading-none font-bold tracking-tighter tabular-nums">
                    <CountUp slide={slide} />
                  </p>
                  <p className="mt-2 text-[22px] font-medium" style={{ color: look.accent }}>{slide.label}</p>
                  <ul className="mt-7 space-y-2 text-[16px] text-white/85">
                    {slide.details.map((d, i) => (
                      <motion.li key={d} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.5 + i * 0.18 }}>{d}</motion.li>
                    ))}
                  </ul>
                </>
              ) : (
                <>
                  <p className="mb-6 text-[30px] font-bold tracking-tight">Your {year}</p>
                  <dl className="space-y-3">
                    {slides.map((s, i) => (
                      <motion.div key={s.topic} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.06 }} className="flex items-baseline gap-3">
                        <dd className="order-1 min-w-24 text-[24px] font-bold tracking-tight tabular-nums" style={{ color: LOOK[s.topic].accent }}>{write(s)(s.value)}</dd>
                        <dt className="order-2 text-[15px] text-white/85">{s.label}</dt>
                      </motion.div>
                    ))}
                  </dl>
                </>
              )}
            </motion.div>
          </AnimatePresence>
        </div>

        <div className="relative flex items-center justify-between px-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
          <button type="button" onClick={() => go(-1)} disabled={page === 0} aria-label="Previous" className="flex h-12 w-12 items-center justify-center rounded-full bg-white/10 hover:bg-white/20 disabled:opacity-0">
            <ChevronLeft className="h-5 w-5" />
          </button>
          <button type="button" onClick={onClose} aria-label="Close" className="flex h-12 w-12 items-center justify-center rounded-full hover:bg-white/10">
            <X className="h-5 w-5" />
          </button>
          {page === last || slides.length === 0 ? (
            <button type="button" onClick={onClose} className="h-12 rounded-full bg-white px-6 text-[14px] font-semibold text-black">Done</button>
          ) : (
            <button type="button" onClick={() => go(1)} aria-label="Next" className="flex h-12 w-12 items-center justify-center rounded-full bg-white text-black">
              <ChevronRight className="h-5 w-5" />
            </button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
