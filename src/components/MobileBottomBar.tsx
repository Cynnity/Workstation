import { Menu } from "lucide-react";
import { motion } from "motion/react";
import type { TabId } from "@/types/workstation";
import { TabIcon } from "./TabIcon";

interface MobileBottomBarProps {
  activeTab: TabId;
  /** Tabs the current Focus Mode shows; the rest stay reachable under More */
  visibleTabs: TabId[];
  onSelectTab: (tab: TabId) => void;
  onOpenMenu: () => void;
}

const ITEMS: { id: TabId; label: string }[] = [
  { id: "homescreen", label: "Home" },
  { id: "today", label: "Today" },
  { id: "hub", label: "Hub" },
  { id: "budget", label: "Budget" },
  { id: "workouts", label: "Gym" },
  { id: "japan", label: "Japan" },
  { id: "planner", label: "Plan" },
  { id: "journal", label: "Journal" },
  { id: "cards", label: "Cards" },
  { id: "games", label: "Games" },
];

export function MobileBottomBar({
  activeTab,
  visibleTabs,
  onSelectTab,
  onOpenMenu,
}: MobileBottomBarProps) {
  const items = ITEMS.filter((item) => visibleTabs.includes(item.id)).slice(0, 5);
  const inMore = !items.some((item) => item.id === activeTab);

  return (
    <nav
      aria-label="Mobile quick navigation"
      // The strip below it shows only if iOS leaves the bar too high
      className="bottom-bar fixed inset-x-0 bottom-0 z-30 flex h-[calc(3.75rem+env(safe-area-inset-bottom))] touch-none items-stretch border-t border-line/[0.09] bg-canvas/92 px-1 pb-[env(safe-area-inset-bottom)] backdrop-blur-lg after:absolute after:inset-x-0 after:top-full after:h-24 after:bg-canvas md:hidden"
    >
      {items.map((item) => {
        const active = activeTab === item.id;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onSelectTab(item.id)}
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
            <TabIcon tab={item.id} className="h-4.5 w-4.5" />
            <span>{item.label}</span>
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
