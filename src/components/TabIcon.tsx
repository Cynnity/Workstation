import type { LucideProps } from "lucide-react";
import { TABS } from "@/config/tabs";
import type { TabId } from "@/types/workstation";

export function TabIcon({ tab, ...props }: { tab: TabId } & LucideProps) {
  const Icon = TABS[tab].icon;
  return <Icon {...props} />;
}
