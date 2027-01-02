import { useEffect, useMemo, useState } from "react";
import { defaultFilter } from "cmdk";
import {
  ArrowLeftRight,
  CheckCircle2,
  Database,
  ChartNoAxesCombined,
  Clock,
  MessageCircleQuestion,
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
  X,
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
import { Button } from "@/components/ui/button";
import { APP_VERSION } from "@/config/changelog";
import { TABS } from "@/config/tabs";
import { ACCENT_PRESETS } from "@/config/widgets";
import type {
  AccentPresetId,
  FocusModeConfig,
  FocusModeId,
  GridDensity,
  TabId,
  WidgetDefinition,
  WidgetType,
} from "@/types/workstation";
import { parseQuickAdd, type QuickEntry } from "@/lib/quickAdd";
import type { Found } from "@/lib/searchAll";
import { FoundItems, scoreFound } from "./FoundItems";
import { QuickAddItems, scoreQuickAdd } from "./QuickAddItems";
import { TabIcon } from "./TabIcon";

interface CommandPaletteProps {
  /** Amounts in it go with the trip */
  tripCurrency: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  focusModes: FocusModeConfig[];
  activeFocusMode: FocusModeConfig;
  activeTab: TabId;
  /** The ones there are, without what was turned off */
  tabs: TabId[];
  widgets: WidgetDefinition[];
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
  onOpenPatterns: () => void;
  onOpenSync: () => void;
  onOpenWhatsNew: () => void;
  onAskClaude: () => void;
  onOpenQuickExpense: () => void;
  onOpenShifts: () => void;
  onQuickAdd: (entry: QuickEntry) => void;
  expenseCategoryOf: (merchant: string) => string;
  search: (text: string) => Found[];
  onOpenFound: (item: Found) => void;
}

function rank(value: string, search: string, keywords?: string[]) {
  return scoreQuickAdd(value) ?? scoreFound(value) ?? defaultFilter(value, search, keywords);
}

export function CommandPalette({
  tripCurrency,
  open,
  onOpenChange,
  focusModes,
  activeFocusMode,
  activeTab,
  tabs,
  widgets,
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
  onOpenPatterns,
  onOpenSync,
  onOpenWhatsNew,
  onAskClaude,
  onOpenQuickExpense,
  onOpenShifts,
  onQuickAdd,
  expenseCategoryOf,
  search,
  onOpenFound,
}: CommandPaletteProps) {
  const [text, setText] = useState("");
  useEffect(() => {
    if (open) setText("");
  }, [open]);
  const quickAdd = useMemo(() => parseQuickAdd(text, new Date(), tripCurrency), [text, tripCurrency]);

  function run(fn: () => void) {
    fn();
    onOpenChange(false);
  }

  // cmdk doesn't reorder groups, so plain words are placed below the commands
  const addItems = (
    <QuickAddItems
      result={quickAdd}
      categoryOf={expenseCategoryOf}
      onAdd={(entry) => run(() => onQuickAdd(entry))}
    />
  );

  return (
    <CommandDialog
      open={open}
      onOpenChange={onOpenChange}
      filter={rank}
      title="Search and commands"
      description="Find anything, add something, or go to a section."
      className="sm:max-w-lg border-line/[0.1] bg-sidebar text-ink shadow-[0_24px_64px_rgb(0_0_0/calc(0.65*var(--shadow-k)))]"
    >
      <div className="flex items-center">
        <div className="min-w-0 flex-1">
          <CommandInput
            value={text}
            onValueChange={setText}
            placeholder="Search, or add “gym tomorrow 6pm”"
          />
        </div>
        {/* Next to what you type, where the keyboard can't cover it */}
        <Button variant="ghost" size="icon" aria-label="Close" onClick={() => onOpenChange(false)} className="mt-1 mr-0.5 text-ink-soft">
          <X />
        </Button>
      </div>
      <CommandList className="max-h-[380px]">
        <CommandEmpty>Nothing found. Try another word.</CommandEmpty>

        {text === "" && (
          <p className="px-3 pt-2 pb-1 text-[11px] leading-relaxed text-ink-muted">
            Add something by typing it: “$14 ramen”, “remind me to pack Friday”
            or “note: an idea”.
          </p>
        )}
        {quickAdd.confident && addItems}
        <FoundItems
          found={search(text)}
          onOpen={(item) => run(() => onOpenFound(item))}
        />

        <CommandGroup heading="Actions">
          <CommandItem onSelect={() => run(onOpenQuickExpense)}>
            <ReceiptText className="h-4 w-4 text-good" />
            <span>Log an expense</span>
            <CommandShortcut>Budget</CommandShortcut>
          </CommandItem>
          <CommandItem onSelect={() => run(onOpenShifts)} keywords={["work", "job", "hours", "paycheck", "payday", "earned"]}>
            <Clock className="h-4 w-4" />
            <span>Shifts and pay</span>
            <CommandShortcut>Budget</CommandShortcut>
          </CommandItem>
          <CommandItem onSelect={() => run(onAskClaude)}>
            <MessageCircleQuestion className="h-4 w-4 text-[var(--ws-accent)]" />
            <span>Ask Claude</span>
          </CommandItem>
          <CommandItem onSelect={() => run(onOpenPatterns)}>
            <ChartNoAxesCombined className="h-4 w-4" />
            <span>Patterns</span>
          </CommandItem>
          <CommandItem onSelect={() => run(onOpenSync)}>
            <Database className="h-4 w-4" />
            <span>Sync and backup</span>
          </CommandItem>
          <CommandItem onSelect={() => run(onOpenWhatsNew)}>
            <Sparkles className="h-4 w-4 text-ink-soft" />
            <span>What’s new in {APP_VERSION}</span>
          </CommandItem>
          <CommandItem onSelect={() => run(onOpenCurrency)}>
            <ArrowLeftRight className="h-4 w-4 text-[var(--ws-accent)]" />
            <span>Currency converter</span>
            <CommandShortcut>¥</CommandShortcut>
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
                onSelectTab("homescreen");
                onToggleCustomize();
              })
            }
          >
            <SlidersHorizontal className="h-4 w-4" />
            <span>
              {customizing
                ? "Finish customizing Home"
                : "Customize Home"}
            </span>
          </CommandItem>
          <CommandItem onSelect={() => run(onToggleSidebar)} className="max-md:hidden">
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
              {soundEnabled ? "Turn sounds off" : "Turn sounds on"}
            </span>
          </CommandItem>
          <CommandItem
            onSelect={() =>
              run(() => onSetDensity(density === "cozy" ? "compact" : "cozy"))
            }
          >
            <Sparkles className="h-4 w-4" />
            <span>
              Change spacing to{" "}
              {density === "cozy" ? "Compact" : "Cozy"}
            </span>
          </CommandItem>
          <CommandItem onSelect={() => run(onResetLayout)}>
            <RotateCcw className="h-4 w-4" />
            <span>Reset {activeFocusMode.label} widgets</span>
          </CommandItem>
        </CommandGroup>

        <CommandSeparator />

        <CommandGroup heading="Go to">
          {tabs.map((tabId) => {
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
                  <CommandShortcut>Hidden in this mode</CommandShortcut>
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
          {widgets.map((widget) => (
            <CommandItem
              key={widget.type}
              onSelect={() =>
                run(() => {
                  onSelectTab("homescreen");
                  onAddWidget(widget.type);
                })
              }
            >
              <Plus className="h-4 w-4 text-ink-soft" />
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

        {!quickAdd.confident && addItems}
      </CommandList>
    </CommandDialog>
  );
}
