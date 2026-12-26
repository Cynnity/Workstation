import {
  ArrowLeftRight,
  CheckCircle2,
  Database,
  LayoutGrid,
  Palette,
  Pause,
  Play,
  Plus,
  ReceiptText,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Volume2,
  VolumeX,
} from "lucide-react";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
  CommandShortcut,
} from "@/components/ui/command";
import { TAB_ORDER, TABS } from "@/config/tabs";
import { ACCENT_PRESETS, WIDGET_LIST } from "@/config/widgets";
import type {
  AccentPresetId,
  FocusModeConfig,
  FocusModeId,
  GridDensity,
  TabId,
  WidgetType,
} from "@/types/workstation";
import { TabIcon } from "./TabIcon";

interface CommandPaletteProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  focusModes: FocusModeConfig[];
  activeFocusMode: FocusModeConfig;
  activeTab: TabId;
  customizing: boolean;
  density: GridDensity;
  soundEnabled: boolean;
  timerRunning: boolean;
  accentPreset: AccentPresetId;
  onSelectTab: (tab: TabId) => void;
  onSelectFocusMode: (modeId: FocusModeId) => void;
  onToggleCustomize: () => void;
  onToggleTimer: () => void;
  onToggleSidebar: () => void;
  onToggleSound: () => void;
  onSetDensity: (d: GridDensity) => void;
  onSetAccentPreset: (a: AccentPresetId) => void;
  onAddWidget: (type: WidgetType) => void;
  onCheckIn: () => void;
  onResetLayout: () => void;
  onOpenCurrency: () => void;
  onOpenSync: () => void;
  onOpenQuickExpense: () => void;
}

export function CommandPalette({
  open,
  onOpenChange,
  focusModes,
  activeFocusMode,
  activeTab,
  customizing,
  density,
  soundEnabled,
  timerRunning,
  accentPreset,
  onSelectTab,
  onSelectFocusMode,
  onToggleCustomize,
  onToggleTimer,
  onToggleSidebar,
  onToggleSound,
  onSetDensity,
  onSetAccentPreset,
  onAddWidget,
  onCheckIn,
  onResetLayout,
  onOpenCurrency,
  onOpenSync,
  onOpenQuickExpense,
}: CommandPaletteProps) {
  function run(fn: () => void) {
    fn();
    onOpenChange(false);
  }

  return (
    <CommandDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Workstation Command Palette"
      description="Jump between tabs, switch Focus Modes, toggle settings, or add widgets."
      className="border-white/[0.1] bg-[#191919] text-[#ececea] shadow-[0_24px_64px_rgba(0,0,0,0.65)]"
    >
      <CommandInput placeholder="Type a command, tab, mode, or widget…" />
      <CommandList className="max-h-[380px]">
        <CommandEmpty>No matching commands.</CommandEmpty>

        <CommandGroup heading="Quick Actions">
          <CommandItem onSelect={() => run(onOpenQuickExpense)}>
            <ReceiptText className="h-4 w-4 text-emerald-400" />
            <span>Quick Log Expense ($)</span>
            <CommandShortcut>Budget</CommandShortcut>
          </CommandItem>
          <CommandItem onSelect={() => run(onOpenSync)}>
            <Database className="h-4 w-4" />
            <span>Open Sync, APIs &amp; Backup Hub</span>
          </CommandItem>
          <CommandItem onSelect={() => run(onOpenCurrency)}>
            <ArrowLeftRight className="h-4 w-4 text-[var(--ws-accent)]" />
            <span>Open Travel Currency Converter</span>
            <CommandShortcut>FX</CommandShortcut>
          </CommandItem>
          <CommandItem onSelect={() => run(onCheckIn)}>
            <CheckCircle2 className="h-4 w-4 text-[var(--ws-accent)]" />
            <span>Check in today (Streak)</span>
            <CommandShortcut>+1</CommandShortcut>
          </CommandItem>
          <CommandItem onSelect={() => run(onToggleTimer)}>
            {timerRunning ? (
              <Pause className="h-4 w-4 text-[var(--ws-accent)]" />
            ) : (
              <Play className="h-4 w-4 text-[var(--ws-accent)]" />
            )}
            <span>{timerRunning ? "Pause Focus Timer" : "Start Focus Timer"}</span>
          </CommandItem>
          <CommandItem
            onSelect={() =>
              run(() => {
                if (activeTab !== "homescreen") onSelectTab("homescreen");
                onToggleCustomize();
              })
            }
          >
            <SlidersHorizontal className="h-4 w-4" />
            <span>
              {customizing
                ? "Exit Bento Customize mode"
                : "Customize Homescreen Bento Grid"}
            </span>
          </CommandItem>
          <CommandItem onSelect={() => run(onToggleSidebar)}>
            <LayoutGrid className="h-4 w-4" />
            <span>Toggle sidebar</span>
          </CommandItem>
          <CommandItem onSelect={() => run(onToggleSound)}>
            {soundEnabled ? (
              <Volume2 className="h-4 w-4" />
            ) : (
              <VolumeX className="h-4 w-4" />
            )}
            <span>
              {soundEnabled ? "Mute UI sound ticks" : "Enable UI sound ticks"}
            </span>
          </CommandItem>
          <CommandItem
            onSelect={() =>
              run(() => onSetDensity(density === "cozy" ? "compact" : "cozy"))
            }
          >
            <Sparkles className="h-4 w-4" />
            <span>
              Switch grid density to{" "}
              {density === "cozy" ? "Compact" : "Cozy"}
            </span>
          </CommandItem>
          <CommandItem onSelect={() => run(onResetLayout)}>
            <RotateCcw className="h-4 w-4" />
            <span>Reset {activeFocusMode.label} widget layout</span>
          </CommandItem>
        </CommandGroup>

        <CommandSeparator />

        <CommandGroup heading="Navigate">
          {TAB_ORDER.map((tabId) => {
            const tab = TABS[tabId];
            const isHidden = !activeFocusMode.visibleTabs.includes(tabId);
            return (
              <CommandItem
                key={tabId}
                onSelect={() => run(() => onSelectTab(tabId))}
              >
                <TabIcon tab={tabId} className="h-4 w-4" />
                <span>{tab.label}</span>
                {activeTab === tabId ? (
                  <CommandShortcut>Current</CommandShortcut>
                ) : isHidden ? (
                  <CommandShortcut>Filtered</CommandShortcut>
                ) : null}
              </CommandItem>
            );
          })}
        </CommandGroup>

        <CommandSeparator />

        <CommandGroup heading="Focus Modes">
          {focusModes.map((mode) => (
            <CommandItem
              key={mode.id}
              onSelect={() => run(() => onSelectFocusMode(mode.id))}
            >
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: mode.accent }}
              />
              <span>{mode.label} Mode</span>
              {activeFocusMode.id === mode.id && (
                <CommandShortcut>Active</CommandShortcut>
              )}
            </CommandItem>
          ))}
        </CommandGroup>

        <CommandSeparator />

        <CommandGroup heading="Add Widget to Homescreen">
          {WIDGET_LIST.map((widget) => (
            <CommandItem
              key={widget.type}
              onSelect={() =>
                run(() => {
                  onSelectTab("homescreen");
                  onAddWidget(widget.type);
                })
              }
            >
              <Plus className="h-4 w-4 text-[#a1a19e]" />
              <span>Add {widget.title}</span>
              <CommandShortcut>{widget.defaultSize}</CommandShortcut>
            </CommandItem>
          ))}
        </CommandGroup>

        <CommandSeparator />

        <CommandGroup heading="Accent Color">
          {ACCENT_PRESETS.map((preset) => (
            <CommandItem
              key={preset.id}
              onSelect={() => run(() => onSetAccentPreset(preset.id))}
            >
              {preset.hex ? (
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: preset.hex }}
                />
              ) : (
                <Palette className="h-3.5 w-3.5" />
              )}
              <span>Accent: {preset.label}</span>
              {accentPreset === preset.id && (
                <CommandShortcut>Active</CommandShortcut>
              )}
            </CommandItem>
          ))}
        </CommandGroup>
      </CommandList>
    </CommandDialog>
  );
}
