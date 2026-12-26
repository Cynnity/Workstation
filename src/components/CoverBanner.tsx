import { AnimatePresence, motion } from "motion/react";
import { Menu } from "lucide-react";
import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import type { TabDefinition } from "@/types/workstation";
import { TabIcon } from "./TabIcon";

interface CoverBannerProps {
  tab: TabDefinition;
  accent: string;
  onOpenMobileMenu: () => void;
  topRight?: ReactNode;
  actions?: ReactNode;
}

export function CoverBanner({
  tab,
  accent,
  onOpenMobileMenu,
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
      <div className="relative h-44 w-full overflow-hidden sm:h-52">
        <AnimatePresence mode="wait">
          <motion.div
            key={`${tab.id}-${accent}`}
            initial={{ opacity: 0.35, scale: 1.02 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            className="absolute inset-0"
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
          className="pointer-events-none absolute inset-x-0 bottom-0 h-28"
          style={{
            background:
              "linear-gradient(to bottom, rgba(20,20,20,0) 0%, color-mix(in srgb, var(--bg-canvas) 72%, transparent) 62%, var(--bg-canvas) 100%)",
          }}
        />

        {/* Mobile menu button floating top-left */}
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="absolute top-3.5 left-3.5 z-20 flex h-9 w-9 items-center justify-center rounded-lg border border-white/[0.12] bg-[#191919]/75 text-[#ececea] backdrop-blur-md transition-colors hover:bg-[#242424] md:hidden"
        >
          <Menu className="h-4 w-4" />
        </button>

        {/* Top-right utility controls */}
        <div className="absolute top-3.5 right-4 z-20 flex items-center gap-2">
          {topRight}
          <Badge
            variant="outline"
            className="hidden h-8 items-center gap-1.5 rounded-full border-white/[0.09] bg-[#141414]/60 px-2.5 text-[11px] font-medium text-[#a1a19e] backdrop-blur-md sm:inline-flex"
          >
            <span
              className="h-1.5 w-1.5 rounded-full transition-colors duration-300"
              style={{ backgroundColor: accent }}
            />
            {tab.roadmapPhase}
          </Badge>
        </div>
      </div>

      {/* Overlapping minimalist icon badge + title row */}
      <div className="relative mx-auto max-w-[1400px] px-4 sm:px-7 lg:px-10">
        <div className="-mt-10 flex flex-col gap-4 pb-5 sm:-mt-11 lg:flex-row lg:items-end lg:justify-between">
          <div className="flex min-w-0 items-end gap-4">
            <motion.div
              key={`badge-${tab.id}`}
              initial={{ y: 8, opacity: 0, scale: 0.94 }}
              animate={{ y: 0, opacity: 1, scale: 1 }}
              transition={{
                type: "spring",
                stiffness: 420,
                damping: 30,
              }}
              className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-white/[0.1] shadow-[0_12px_32px_rgba(0,0,0,0.45)] sm:h-[72px] sm:w-[72px]"
              style={{ backgroundColor: "var(--bg-card)" }}
            >
              <TabIcon
                tab={tab.id}
                className="h-7 w-7 transition-colors duration-300 sm:h-8 sm:w-8"
                style={{ color: accent }}
              />
            </motion.div>

            <div className="min-w-0 pb-0.5">
              <h1 className="truncate text-2xl font-semibold tracking-tight text-[#ececea] sm:text-[28px]">
                {tab.label}
              </h1>
              <p className="truncate text-[13px] text-[#a1a19e]">
                {tab.subtitle}
              </p>
            </div>
          </div>

          {actions && (
            <div className="flex max-w-full shrink-0 flex-wrap items-center gap-2 pb-0.5">
              {actions}
            </div>
          )}
        </div>

        <div className="h-px w-full bg-white/[0.08]" />
      </div>
    </header>
  );
}
