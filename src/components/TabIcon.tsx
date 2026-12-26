import {
  BookOpen,
  CalendarDays,
  Dumbbell,
  LayoutGrid,
  MapPin,
  Sun,
  Wallet,
  type LucideProps,
} from "lucide-react";
import type { TabId } from "../types/workstation";

const ICONS: Record<TabId, React.ComponentType<LucideProps>> = {
  homescreen: LayoutGrid,
  today: Sun,
  planner: CalendarDays,
  budget: Wallet,
  workouts: Dumbbell,
  journal: BookOpen,
  japan: MapPin,
};

export function TabIcon({
  tab,
  ...props
}: { tab: TabId } & LucideProps) {
  const Icon = ICONS[tab];
  return <Icon {...props} />;
}
