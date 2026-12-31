import { Menu } from "lucide-react";
import { motion } from "motion/react";
import { BOTTOM_BAR_ORDER, TABS } from "@/config/tabs";
import type { TabId } from "@/types/workstation";
import { TabIcon } from "./TabIcon";

interface MobileBottomBarProps {
  activeTab: TabId;
  /** Tabs the current Focus Mode shows; the rest stay reachable under More */
  visibleTabs: TabId[];
  onSelectTab: (tab: TabId) => void;
  onOpenMenu: () => void;
}

export function MobileBottomBar({
  activeTab,
  visibleTabs,
  onSelectTab,
  onOpenMenu,
}: MobileBottomBarProps) {
  const items = BOTTOM_BAR_ORDER.filter((tab) => visibleTabs.includes(tab)).slice(0, 5);
  const inMore = !items.includes(activeTab);

  return (
    <nav
      aria-label="Mobile quick navigation"
      // The strip below it shows only if iOS leaves the bar too high
      className="bottom-bar fixed inset-x-0 bottom-0 z-30 flex h-[calc(3.75rem+var(--home-line))] touch-none items-stretch border-t border-line/[0.09] bg-canvas/92 px-1 pb-[var(--home-line)] backdrop-blur-lg after:absolute after:inset-x-0 after:top-full after:h-24 after:bg-canvas md:hidden"
    >
      {items.map((tab) => {
        const active = activeTab === tab;
        return (
          <button
            key={tab}
            type="button"
            onClick={() => onSelectTab(tab)}
            aria-current={active ? "page" : undefined}
            className={`relative flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-lg py-1 text-[10px] font-medium transition-colors ${
              active ? "text-[var(--ws-accent)]" : "text-ink-soft"
            }`}
          >
            {active && (
              <motion.span
                layoutId="bottom-bar-active"
                transition={{ type: "spring", stiffness: 480, damping: 36 }}
                className="absolute inset-x-1 inset-y-1.5 -z-10 rounded-xl bg-[var(--ws-accent-soft)]"
              />
            )}
            <TabIcon tab={tab} className="h-4.5 w-4.5" />
            <span>{TABS[tab].shortLabel ?? TABS[tab].label}</span>
          </button>
        );
      })}
      <button
        type="button"
        onClick={onOpenMenu}
        className={`flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-lg py-1 text-[10px] font-medium transition-colors ${
          inMore ? "text-[var(--ws-accent)]" : "text-ink-soft"
        }`}
        aria-label="More tabs and settings"
      >
        <Menu className="h-4.5 w-4.5" />
        <span>More</span>
      </button>
    </nav>
  );
}
