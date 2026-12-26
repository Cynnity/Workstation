import { useEffect, useRef } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  Database,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import { TAB_ORDER, TABS } from "@/config/tabs";
import { useFocusTrap } from "@/hooks/useFocusTrap";
import { COMMAND_KEY_LABEL } from "@/lib/platform";
import { useSyncStatus } from "@/hooks/useSyncStatus";
import type { SyncStatus } from "@/lib/sync";
import { Badge } from "@/components/ui/badge";
import type { FocusModeConfig, TabId } from "@/types/workstation";
import { TabIcon } from "./TabIcon";

const SYNC_BADGES: Record<
  SyncStatus["phase"],
  { label: string; className: string }
> = {
  off: { label: "On device", className: "bg-white/[0.06] text-[#a1a19e]" },
  idle: { label: "Synced", className: "bg-emerald-500/10 text-emerald-400" },
  syncing: { label: "Syncing", className: "bg-emerald-500/10 text-emerald-400" },
  offline: { label: "Offline", className: "bg-amber-500/10 text-amber-300" },
  error: { label: "Check sync", className: "bg-red-500/10 text-red-300" },
};

interface SidebarProps {
  activeTab: TabId;
  activeFocusMode: FocusModeConfig;
  collapsed: boolean;
  mobileOpen: boolean;
  onSelectTab: (tab: TabId) => void;
  onToggleCollapse: () => void;
  onCloseMobile: () => void;
  onOpenCommand: () => void;
  onOpenSync: () => void;
}

const SPRING = {
  type: "spring" as const,
  stiffness: 380,
  damping: 34,
  mass: 0.9,
};

function SidebarInner({
  activeTab,
  activeFocusMode,
  collapsed,
  isMobile,
  onSelectTab,
  onToggleCollapse,
  onCloseMobile,
  onOpenCommand,
  onOpenSync,
}: {
  activeTab: TabId;
  activeFocusMode: FocusModeConfig;
  collapsed: boolean;
  isMobile: boolean;
  onSelectTab: (tab: TabId) => void;
  onToggleCollapse: () => void;
  onCloseMobile: () => void;
  onOpenCommand: () => void;
  onOpenSync: () => void;
}) {
  const visibleTabs = TAB_ORDER.filter((id) =>
    activeFocusMode.visibleTabs.includes(id),
  );
  const hiddenCount = TAB_ORDER.length - visibleTabs.length;
  const sync = useSyncStatus();
  const badge = SYNC_BADGES[sync.phase];
  const compact = !isMobile && collapsed;

  return (
    <div
      className="flex h-full flex-col select-none"
      style={{ backgroundColor: "var(--bg-sidebar)" }}
    >
      {/* Brand / Header */}
      <div
        className={`flex h-14 items-center border-b border-white/[0.08] px-3 ${
          compact ? "justify-center" : "justify-between"
        }`}
      >
        {!compact && (
          <div className="flex min-w-0 items-center gap-2.5 px-1">
            <div
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-white/[0.1]"
              style={{
                backgroundColor: "var(--bg-card)",
                boxShadow: "inset 0 1px 0 rgba(255,255,255,0.06)",
              }}
            >
              <span
                className="block h-3 w-3 rounded-[3px] transition-colors duration-300"
                style={{ backgroundColor: "var(--ws-accent)" }}
              />
            </div>
            <div className="min-w-0">
              <div className="truncate text-[13px] font-semibold tracking-tight text-[#ececea]">
                Workstation
              </div>
              <div className="truncate text-[10px] tracking-wide text-ink-muted uppercase">
                Local-First
              </div>
            </div>
          </div>
        )}

        {isMobile ? (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[#a1a19e] transition-colors hover:bg-white/[0.06] hover:text-[#ececea]"
          >
            <X className="h-4 w-4" />
          </button>
        ) : (
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[#a1a19e] transition-colors hover:bg-white/[0.06] hover:text-[#ececea]"
          >
            {collapsed ? (
              <PanelLeftOpen className="h-4 w-4" />
            ) : (
              <PanelLeftClose className="h-4 w-4" />
            )}
          </button>
        )}
      </div>

      {/* Cmd+K Search / Command Trigger */}
      <div className="px-3 pt-3">
        {compact ? (
          <button
            type="button"
            onClick={onOpenCommand}
            aria-label="Open command palette"
            title={`Command Palette (${COMMAND_KEY_LABEL})`}
            className="flex h-9 w-full items-center justify-center rounded-lg border border-white/[0.08] text-[#a1a19e] transition-colors hover:border-white/[0.15] hover:text-[#ececea]"
            style={{ backgroundColor: "var(--bg-card)" }}
          >
            <Search className="h-3.5 w-3.5" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => {
              onOpenCommand();
              if (isMobile) onCloseMobile();
            }}
            className="flex w-full items-center justify-between gap-2 rounded-lg border border-white/[0.08] px-2.5 py-2 text-[12px] text-[#a1a19e] transition-colors hover:border-white/[0.15] hover:text-[#ececea]"
            style={{ backgroundColor: "var(--bg-card)" }}
          >
            <span className="flex items-center gap-2 truncate">
              <Search className="h-3.5 w-3.5 shrink-0 text-ink-muted" />
              <span>Command…</span>
            </span>
            <kbd className="shrink-0 rounded border border-white/[0.1] bg-white/[0.04] px-1.5 py-0.5 font-mono text-[10px] text-[#a1a19e]">
              {COMMAND_KEY_LABEL}
            </kbd>
          </button>
        )}
      </div>

      {/* Focus mode chip */}
      <div className="px-3 pt-2.5 pb-1">
        {compact ? (
          <div
            className="flex h-9 w-full items-center justify-center rounded-lg border border-white/[0.08]"
            style={{ backgroundColor: "var(--bg-card)" }}
            title={`Focus Mode: ${activeFocusMode.label}`}
          >
            <span
              className="h-2.5 w-2.5 rounded-full transition-colors duration-300"
              style={{ backgroundColor: activeFocusMode.accent }}
            />
          </div>
        ) : (
          <div className="flex items-center justify-between rounded-lg border border-white/[0.08] bg-white/[0.025] px-2.5 py-2">
            <div className="flex min-w-0 items-center gap-2">
              <Sparkles
                className="h-3.5 w-3.5 shrink-0 transition-colors duration-300"
                style={{ color: activeFocusMode.accent }}
              />
              <span className="truncate text-[11px] font-medium text-[#ececea]">
                {activeFocusMode.label} Mode
              </span>
            </div>
            {hiddenCount > 0 && (
              <Badge
                variant="outline"
                className="h-4 border-white/[0.08] bg-white/[0.04] px-1.5 text-[10px] font-normal text-[#a1a19e]"
                title={`${hiddenCount} tabs hidden in this mode`}
              >
                {hiddenCount} hidden
              </Badge>
            )}
          </div>
        )}
      </div>

      {/* Navigation */}
      <nav
        className="flex-1 overflow-y-auto px-3 py-3"
        aria-label="Workspace tabs"
      >
        {!compact && (
          <div className="mb-2 px-2 text-[10px] font-medium tracking-wider text-ink-muted uppercase">
            Workspace
          </div>
        )}

        <ul className="space-y-1">
          <AnimatePresence initial={false} mode="popLayout">
            {visibleTabs.map((tabId) => {
              const tab = TABS[tabId];
              const isActive = activeTab === tabId;

              return (
                <motion.li
                  key={tabId}
                  layout
                  initial={{ opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -8 }}
                  transition={SPRING}
                >
                  <button
                    type="button"
                    onClick={() => {
                      onSelectTab(tabId);
                      if (isMobile) onCloseMobile();
                    }}
                    title={compact ? tab.label : undefined}
                    aria-label={tab.label}
                    aria-current={isActive ? "page" : undefined}
                    className={`group relative flex w-full items-center rounded-lg transition-colors ${
                      compact
                        ? "justify-center px-0 py-2.5"
                        : "gap-2.5 px-2.5 py-2"
                    } ${
                      isActive
                        ? "text-[#ececea]"
                        : "text-[#a1a19e] hover:text-[#ececea]"
                    }`}
                  >
                    {isActive && (
                      <motion.span
                        layoutId={
                          isMobile
                            ? "mobile-sidebar-active-pill"
                            : "sidebar-active-pill"
                        }
                        transition={SPRING}
                        className="absolute inset-0 rounded-lg border border-white/[0.09] bg-white/[0.06]"
                        style={{
                          boxShadow: "inset 0 1px 0 rgba(255,255,255,0.05)",
                        }}
                      />
                    )}
                    {!isActive && (
                      <span className="absolute inset-0 rounded-lg bg-white/0 transition-colors group-hover:bg-white/[0.04]" />
                    )}

                    <TabIcon
                      tab={tabId}
                      className="relative z-10 h-4 w-4 shrink-0 transition-colors duration-200"
                      style={
                        isActive ? { color: "var(--ws-accent)" } : undefined
                      }
                    />

                    {!compact && (
                      <>
                        <span className="relative z-10 flex-1 truncate text-left text-[13px] font-medium">
                          {tab.label}
                        </span>
                        {isActive && (
                          <span
                            className="relative z-10 h-1.5 w-1.5 shrink-0 rounded-full"
                            style={{ backgroundColor: "var(--ws-accent)" }}
                          />
                        )}
                      </>
                    )}
                  </button>
                </motion.li>
              );
            })}
          </AnimatePresence>
        </ul>

        {!compact && hiddenCount > 0 && (
          <p className="mt-4 px-2 text-[11px] leading-relaxed text-ink-muted">
            Some tabs are filtered in{" "}
            <span className="text-[#a1a19e]">{activeFocusMode.label}</span>{" "}
            mode. Use{" "}
            <span className="font-mono text-[#a1a19e]">{COMMAND_KEY_LABEL}</span> to
            jump anywhere.
          </p>
        )}
      </nav>

      {/* Bottom local-first storage status (clickable -> Sync Hub) */}
      <div className="border-t border-white/[0.08] p-3">
        {compact ? (
          <button
            type="button"
            onClick={onOpenSync}
            className="flex h-9 w-full items-center justify-center rounded-lg border border-white/[0.08] text-[#a1a19e] transition-colors hover:border-white/[0.18] hover:text-[#ececea]"
            style={{ backgroundColor: "var(--bg-card)" }}
            title={`${sync.message} Open Sync & Data Hub`}
            aria-label={`Sync settings. ${sync.message}`}
          >
            <Database className="h-3.5 w-3.5" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => {
              onOpenSync();
              if (isMobile) onCloseMobile();
            }}
            className="w-full rounded-lg border border-white/[0.08] px-2.5 py-2 text-left transition-colors hover:border-white/[0.18]"
            style={{ backgroundColor: "var(--bg-card)" }}
            title="Open Sync, APIs & Backup Hub"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-1.5 text-[11px] font-medium text-[#ececea]">
                <Database className="h-3 w-3 shrink-0 text-[#a1a19e]" />
                <span className="truncate">Your data</span>
              </div>
              <span
                className={`inline-flex shrink-0 items-center gap-1 rounded-full px-1.5 py-0.5 text-[10px] font-medium ${badge.className}`}
              >
                <span className="h-1.5 w-1.5 rounded-full bg-current" />
                {badge.label}
              </span>
            </div>
            <p className="mt-1 truncate text-[10px] text-ink-muted">
              {sync.phase === "error"
                ? sync.message
                : "Sync, Backup & API Settings →"}
            </p>
          </button>
        )}
      </div>
    </div>
  );
}

export function Sidebar({
  activeTab,
  activeFocusMode,
  collapsed,
  mobileOpen,
  onSelectTab,
  onToggleCollapse,
  onCloseMobile,
  onOpenCommand,
  onOpenSync,
}: SidebarProps) {
  const drawerRef = useRef<HTMLElement | null>(null);
  useFocusTrap(drawerRef, mobileOpen);

  useEffect(() => {
    if (!mobileOpen) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape" && !e.defaultPrevented) onCloseMobile();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mobileOpen, onCloseMobile]);

  return (
    <>
      {/* Desktop collapsible rail */}
      <motion.aside
        initial={false}
        animate={{ width: collapsed ? 68 : 244 }}
        transition={SPRING}
        className="hidden shrink-0 border-r border-white/[0.08] md:block"
      >
        <SidebarInner
          activeTab={activeTab}
          activeFocusMode={activeFocusMode}
          collapsed={collapsed}
          isMobile={false}
          onSelectTab={onSelectTab}
          onToggleCollapse={onToggleCollapse}
          onCloseMobile={onCloseMobile}
          onOpenCommand={onOpenCommand}
          onOpenSync={onOpenSync}
        />
      </motion.aside>

      {/* Mobile slide-over drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-50 md:hidden">
            <motion.button
              type="button"
              aria-hidden="true"
              tabIndex={-1}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              onClick={onCloseMobile}
              className="absolute inset-0 bg-black/65 backdrop-blur-[2px]"
            />
            <motion.aside
              ref={drawerRef}
              role="dialog"
              aria-modal="true"
              aria-label="Navigation"
              tabIndex={-1}
              initial={{ x: -272 }}
              animate={{ x: 0 }}
              exit={{ x: -272 }}
              transition={SPRING}
              className="relative z-10 h-full w-[264px] border-r border-white/[0.08] bg-sidebar pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] shadow-2xl outline-none"
            >
              <SidebarInner
                activeTab={activeTab}
                activeFocusMode={activeFocusMode}
                collapsed={false}
                isMobile={true}
                onSelectTab={onSelectTab}
                onToggleCollapse={onToggleCollapse}
                onCloseMobile={onCloseMobile}
                onOpenCommand={onOpenCommand}
                onOpenSync={onOpenSync}
              />
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
