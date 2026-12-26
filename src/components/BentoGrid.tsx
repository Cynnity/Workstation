import { AnimatePresence, motion } from "motion/react";
import { LayoutGrid, Plus, RotateCcw, SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { COMMAND_KEY_LABEL } from "@/lib/platform";
import { WIDGET_LIST } from "@/config/widgets";
import type {
  FocusModeConfig,
  GridDensity,
  WidgetType,
} from "@/types/workstation";
import { WidgetCard, type LiveWidgetContext } from "./WidgetCard";

interface BentoGridProps {
  focusMode: FocusModeConfig;
  customizing: boolean;
  density: GridDensity;
  live: LiveWidgetContext;
  onToggleCustomize: () => void;
  onAddWidget: (type: WidgetType) => void;
  onRemoveWidget: (id: string) => void;
  onMoveWidget: (id: string, direction: -1 | 1) => void;
  onCycleSize: (id: string) => void;
  onResetLayout: () => void;
}

const PANEL_SPRING = {
  type: "spring" as const,
  stiffness: 380,
  damping: 32,
};

export function BentoGrid({
  focusMode,
  customizing,
  density,
  live,
  onToggleCustomize,
  onAddWidget,
  onRemoveWidget,
  onMoveWidget,
  onCycleSize,
  onResetLayout,
}: BentoGridProps) {
  const layout = focusMode.layout;

  return (
    <div className="space-y-5">
      {/* Mode summary & Customize toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 flex-1 items-center gap-2.5 text-[12px] text-[#a1a19e]">
          <span
            className="h-2 w-2 shrink-0 rounded-full transition-colors duration-300"
            style={{ backgroundColor: focusMode.accent }}
          />
          <span className="min-w-0 leading-snug">
            <strong className="font-medium text-[#ececea]">
              {focusMode.label}
            </strong>{" "}
            — {focusMode.description}
          </span>
        </div>

        <div className="ml-auto flex shrink-0 items-center gap-2">
          <AnimatePresence>
            {customizing && (
              <motion.div
                initial={{ opacity: 0, x: 8 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 8 }}
                transition={{ duration: 0.16 }}
              >
                <Button
                  variant="outline"
                  size="sm"
                  onClick={onResetLayout}
                  className="gap-1.5 border-white/[0.1] bg-white/[0.03] text-[#a1a19e] hover:bg-white/[0.08] hover:text-[#ececea]"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset
                </Button>
              </motion.div>
            )}
          </AnimatePresence>

          <Button
            variant={customizing ? "default" : "outline"}
            size="sm"
            onClick={onToggleCustomize}
            className={
              customizing
                ? "gap-1.5 border-transparent text-[#141414] hover:opacity-90"
                : "gap-1.5 border-white/[0.1] bg-white/[0.04] text-[#ececea] hover:bg-white/[0.09]"
            }
            style={
              customizing ? { backgroundColor: "var(--ws-accent)" } : undefined
            }
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            {customizing ? "Done" : "Customize"}
          </Button>
        </div>
      </div>

      {/* Expandable Widget Library drawer while customizing */}
      <AnimatePresence initial={false}>
        {customizing && (
          <motion.section
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={PANEL_SPRING}
            className="overflow-hidden"
          >
            <div
              className="rounded-2xl border border-white/[0.1] p-4"
              style={{ backgroundColor: "var(--bg-sidebar)" }}
            >
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-[13px] font-semibold text-[#ececea]">
                    Add widgets to {focusMode.label}
                  </h2>
                  <p className="text-[11px] text-ink-muted">
                    Layout changes save automatically.
                  </p>
                </div>
                <span
                  className="rounded-full border border-white/[0.08] px-2.5 py-0.5 text-[11px] text-[#a1a19e]"
                  style={{ backgroundColor: "var(--bg-card)" }}
                >
                  {layout.length} active
                </span>
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {WIDGET_LIST.map((widget) => {
                  const count = layout.filter(
                    (w) => w.type === widget.type,
                  ).length;

                  return (
                    <button
                      key={widget.type}
                      type="button"
                      onClick={() => onAddWidget(widget.type)}
                      className="group flex items-start justify-between gap-3 rounded-xl border border-white/[0.08] p-3 text-left transition-colors hover:border-white/[0.16] hover:bg-white/[0.05]"
                      style={{ backgroundColor: "var(--bg-card)" }}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="truncate text-[12px] font-medium text-[#ececea]">
                            {widget.title}
                          </span>
                          {count > 0 && (
                            <span
                              className="shrink-0 rounded-full px-1.5 py-0.2 text-[10px] font-medium"
                              style={{
                                backgroundColor: "var(--ws-accent-soft)",
                                color: "var(--ws-accent)",
                              }}
                            >
                              {count} on grid
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-ink-muted">
                          {widget.description}
                        </p>
                      </div>
                      <span
                        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-white/[0.09] text-[#a1a19e] transition-colors group-hover:text-[#ececea]"
                        style={{ backgroundColor: "var(--bg-sidebar)" }}
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </motion.section>
        )}
      </AnimatePresence>

      {/* Bento Grid or custom empty state */}
      {layout.length === 0 ? (
        <div
          className="flex min-h-[260px] flex-col items-center justify-center rounded-2xl border border-dashed border-white/[0.12] p-8 text-center"
          style={{ backgroundColor: "var(--bg-sidebar)" }}
        >
          <div className="relative mb-4 flex h-14 w-14 items-center justify-center">
            <span className="absolute inset-0 rounded-2xl border border-white/[0.08] bg-white/[0.03] rotate-6" />
            <span
              className="relative flex h-12 w-12 items-center justify-center rounded-2xl border border-white/[0.1]"
              style={{ backgroundColor: "var(--bg-card)" }}
            >
              <LayoutGrid
                className="h-5 w-5"
                style={{ color: "var(--ws-accent)" }}
              />
            </span>
          </div>
          <p className="text-[14px] font-medium text-[#ececea]">
            {focusMode.label} canvas is empty
          </p>
          <p className="mt-1 max-w-sm text-[12px] text-ink-muted">
            Press <kbd className="rounded border border-white/[0.1] bg-white/[0.05] px-1 py-0.5 font-mono text-[10px] text-[#a1a19e]">{COMMAND_KEY_LABEL}</kbd> to add a widget, open Customize, or restore this mode&apos;s starter layout.
          </p>
          <div className="mt-4 flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={onToggleCustomize}
              className="border-white/[0.1] bg-white/[0.04] text-[#ececea]"
            >
              <Plus className="h-3.5 w-3.5" />
              Add widgets
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={onResetLayout}
              className="text-[#a1a19e] hover:text-[#ececea]"
            >
              Restore default
            </Button>
          </div>
        </div>
      ) : (
        <motion.div
          layout
          className={`grid grid-flow-dense grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 ${
            density === "compact" ? "gap-2.5" : "gap-3.5"
          }`}
        >
          <AnimatePresence mode="popLayout">
            {layout.map((instance, index) => (
              <WidgetCard
                key={instance.id}
                instance={instance}
                index={index}
                total={layout.length}
                customizing={customizing}
                density={density}
                live={live}
                onMove={onMoveWidget}
                onCycleSize={onCycleSize}
                onRemove={onRemoveWidget}
              />
            ))}
          </AnimatePresence>
        </motion.div>
      )}
    </div>
  );
}
