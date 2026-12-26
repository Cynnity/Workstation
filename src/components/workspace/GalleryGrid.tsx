import { motion } from "motion/react";
import { CalendarDays, FileText, Plus } from "lucide-react";
import { ItemWhen } from "./ItemWhen";
import type { ModuleSchema, WorkspaceItem } from "@/types/records";

interface GalleryGridProps {
  items: WorkspaceItem[];
  schema: ModuleSchema;
  onSelectItem: (item: WorkspaceItem) => void;
  onCycleStatus: (id: string) => void;
  onCreate: () => void;
}

export function GalleryGrid({
  items,
  schema,
  onSelectItem,
  onCycleStatus,
  onCreate,
}: GalleryGridProps) {
  return (
    <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
      {items.map((item) => {
        const statusColor =
          schema.statusColors[item.status] ?? "var(--ws-accent)";

        return (
          <motion.article
            key={item.id}
            layout
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => onSelectItem(item)}
            className="group relative flex min-h-[168px] cursor-pointer flex-col justify-between overflow-hidden rounded-2xl border border-white/[0.08] p-4 transition-colors hover:border-white/[0.16]"
            style={{ backgroundColor: "var(--bg-card)" }}
          >
            {/* Subtle top accent gradient strip */}
            <div
              className="pointer-events-none absolute inset-x-0 top-0 h-14 opacity-30 transition-opacity group-hover:opacity-45"
              style={{
                background: `linear-gradient(180deg, ${statusColor}35 0%, transparent 100%)`,
              }}
            />

            <div className="relative space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onCycleStatus(item.id);
                  }}
                  aria-label={`Status: ${item.status}. Change status`}
                  title="Click to cycle status"
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.09] bg-canvas/65 px-2 py-0.5 text-[10px] font-medium text-[#ececea] transition-colors hover:border-white/[0.2]"
                >
                  <span
                    className="h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: statusColor }}
                  />
                  {item.status}
                </button>
                <span className="rounded-md border border-white/[0.07] bg-white/[0.03] px-1.5 py-0.5 text-[10px] text-[#a1a19e]">
                  {item.tag}
                </span>
              </div>

              <div>
                <h3 className="text-[14px] font-semibold tracking-tight text-[#ececea]">
                  {/* Click bubbles to the card; the button makes it keyboard-reachable */}
                  <button type="button" className="line-clamp-2 rounded text-left">
                    {item.title || "Untitled"}
                  </button>
                </h3>
                <p className="mt-1 line-clamp-2 text-[12px] leading-relaxed text-[#a1a19e]">
                  {item.excerpt || "Click to write rich Markdown notes with checklists…"}
                </p>
              </div>
            </div>

            <div className="relative mt-4 flex items-center justify-between gap-2 border-t border-white/[0.07] pt-2.5 text-[10px] text-ink-muted">
              <span className="inline-flex items-center gap-1 font-mono">
                <CalendarDays className="h-3 w-3" />
                <ItemWhen item={item} />
              </span>
              <span className="inline-flex items-center gap-1 truncate text-[#a1a19e]">
                {item.metric ? (
                  item.metric
                ) : (
                  <>
                    <FileText className="h-3 w-3" />
                    Open note
                  </>
                )}
              </span>
            </div>
          </motion.article>
        );
      })}

      {/* Add new card tile */}
      <button
        type="button"
        onClick={onCreate}
        className="flex min-h-[168px] flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-white/[0.11] bg-white/[0.015] p-4 text-[12px] font-medium text-ink-muted transition-colors hover:border-white/[0.2] hover:bg-white/[0.03] hover:text-[#ececea]"
      >
        <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/[0.1] bg-white/[0.03]">
          <Plus className="h-4 w-4" />
        </span>
        New {schema.singular}
      </button>
    </div>
  );
}
