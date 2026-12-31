import { AnimatePresence, motion } from "motion/react";
import type { ReactNode } from "react";
import type { TabDefinition } from "@/types/workstation";
import { TabIcon } from "./TabIcon";

interface CoverBannerProps {
  tab: TabDefinition;
  accent: string;
  topRight?: ReactNode;
  actions?: ReactNode;
}

/** The top of every section. On phones it's one slim row, so the content starts higher. */
export function CoverBanner({
  tab,
  accent,
  topRight,
  actions,
}: CoverBannerProps) {
  const textureClass =
    tab.bannerTexture === "grid"
      ? "banner-texture-grid"
      : tab.bannerTexture === "dots"
        ? "banner-texture-dots"
        : tab.bannerTexture === "lines"
          ? "banner-texture-lines"
          : "";

  return (
    <header className="relative w-full">
      {/* Full-width atmospheric cover */}
      <div className="relative h-[calc(4.75rem+env(safe-area-inset-top))] w-full overflow-hidden md:h-52">
        <AnimatePresence initial={false}>
          <motion.div
            key={`${tab.id}-${accent}`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            className="cover-art absolute inset-0"
            style={{ backgroundImage: tab.bannerStyle }}
          />
        </AnimatePresence>

        {/* Subtle dynamic accent wash reacting to Focus Mode or custom accent */}
        <div
          className="pointer-events-none absolute inset-0 transition-all duration-500"
          style={{
            background: `radial-gradient(ellipse 68% 82% at 14% 34%, ${accent}38, transparent 62%)`,
          }}
        />

        {/* Subtle geometric texture */}
        {textureClass && (
          <div
            className={`pointer-events-none absolute inset-0 opacity-60 ${textureClass}`}
          />
        )}

        {/* Bottom gradient fade directly into active canvas color */}
        <div
          className="pointer-events-none absolute inset-x-0 bottom-0 h-14 md:h-28"
          style={{
            background:
              "linear-gradient(to bottom, transparent 0%, color-mix(in srgb, var(--bg-canvas) 72%, transparent) 62%, var(--bg-canvas) 100%)",
          }}
        />

        {/* Top-right utility controls */}
        <div className="absolute top-[calc(0.875rem+env(safe-area-inset-top))] right-4 z-20 flex items-center gap-2">
          {topRight}
        </div>
      </div>

      {/* Overlapping minimalist icon badge + title row */}
      <div className="relative mx-auto max-w-[1400px] px-4 sm:px-7 lg:px-10">
        <div className="-mt-16 flex flex-col gap-4 pb-6 md:-mt-11 md:pb-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="flex min-w-0 items-center gap-3 max-md:pr-32 md:items-end md:gap-4">
            <motion.div
              key={`badge-${tab.id}`}
              initial={{ y: 8, opacity: 0, scale: 0.94 }}
              animate={{ y: 0, opacity: 1, scale: 1 }}
              transition={{
                type: "spring",
                stiffness: 420,
                damping: 30,
              }}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-line/[0.1] shadow-[0_12px_32px_rgb(0_0_0/calc(0.45*var(--shadow-k)))] md:h-[72px] md:w-[72px] md:rounded-2xl"
              style={{ backgroundColor: "var(--bg-card)" }}
            >
              <TabIcon
                tab={tab.id}
                className="h-5 w-5 transition-colors duration-300 md:h-8 md:w-8"
                style={{ color: "var(--ws-accent)" }}
              />
            </motion.div>

            <div className="min-w-0 md:pb-0.5">
              <h1 className="truncate text-[22px] leading-tight font-semibold tracking-tight text-ink md:text-[28px] md:leading-normal">
                {tab.label}
              </h1>
              <p className="hidden truncate text-[13px] text-ink-soft md:block">
                {tab.subtitle}
              </p>
            </div>
          </div>

          {actions && (
            <div className="hidden max-w-full shrink-0 flex-wrap items-center gap-2 pb-0.5 md:flex">
              {actions}
            </div>
          )}
        </div>

        <div className="hidden h-px w-full bg-line/[0.08] md:block" />
      </div>
    </header>
  );
}
