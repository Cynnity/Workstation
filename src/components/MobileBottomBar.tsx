import { Menu } from "lucide-react";
import type { TabId } from "@/types/workstation";
import { TabIcon } from "./TabIcon";

interface MobileBottomBarProps {
  activeTab: TabId;
  onSelectTab: (tab: TabId) => void;
  onOpenMenu: () => void;
}

const ITEMS: { id: TabId; label: string }[] = [
  { id: "homescreen", label: "Home" },
  { id: "budget", label: "Budget" },
  { id: "workouts", label: "Gym" },
  { id: "japan", label: "Japan" },
  { id: "planner", label: "Plan" },
];

export function MobileBottomBar({
  activeTab,
  onSelectTab,
  onOpenMenu,
}: MobileBottomBarProps) {
  return (
    <nav
      aria-label="Mobile quick navigation"
      className="fixed inset-x-0 bottom-0 z-30 flex h-15 items-center justify-around border-t border-white/[0.09] bg-[#141414]/92 px-1 pb-[env(safe-area-inset-bottom)] backdrop-blur-lg md:hidden"
    >
      {ITEMS.map((item) => {
        const active = activeTab === item.id;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onSelectTab(item.id)}
            className={`flex min-w-[52px] flex-col items-center justify-center gap-0.5 rounded-lg py-1 text-[10px] font-medium transition-colors ${
              active ? "text-[var(--ws-accent)]" : "text-[#a1a19e]"
            }`}
          >
            <TabIcon tab={item.id} className="h-4.5 w-4.5" />
            <span>{item.label}</span>
          </button>
        );
      })}
      <button
        type="button"
        onClick={onOpenMenu}
        className="flex min-w-[52px] flex-col items-center justify-center gap-0.5 rounded-lg py-1 text-[10px] font-medium text-[#a1a19e]"
        aria-label="More tabs and settings"
      >
        <Menu className="h-4.5 w-4.5" />
        <span>More</span>
      </button>
    </nav>
  );
}
