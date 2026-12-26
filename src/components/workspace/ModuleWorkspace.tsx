import { useMemo, useState } from "react";
import { motion } from "motion/react";
import {
  Braces,
  CalendarDays,
  LayoutGrid,
  Plus,
  Search,
  Table2,
} from "lucide-react";
import { useConfirm } from "@/components/ConfirmDialog";
import { Button } from "@/components/ui/button";
import { MODULE_SCHEMAS } from "@/lib/workspaceSeed";
import type {
  ModuleCollection,
  WorkspaceItem,
  WorkspaceViewMode,
} from "@/types/records";
import { CalendarGrid } from "./CalendarGrid";
import { GalleryGrid } from "./GalleryGrid";
import { NoteDrawer } from "./NoteDrawer";
import { StructuredTable } from "./StructuredTable";

interface ModuleWorkspaceProps {
  collection: ModuleCollection;
  items: WorkspaceItem[];
  onCreateItem: (
    overrides?: Partial<Omit<WorkspaceItem, "id" | "collection" | "pageId">>,
  ) => WorkspaceItem;
  onUpdateItem: (
    id: string,
    patch: Partial<Omit<WorkspaceItem, "id" | "collection" | "pageId">>,
  ) => void;
  onCycleStatus: (id: string) => void;
  onDeleteItem: (id: string) => void;
  onSaveNote: (item: WorkspaceItem, markdown: string, plainText: string) => Promise<void>;
}

const VIEWS: {
  id: WorkspaceViewMode;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: "calendar", label: "Calendar", icon: CalendarDays },
  { id: "gallery", label: "Gallery", icon: LayoutGrid },
  { id: "table", label: "Table", icon: Table2 },
];

export function ModuleWorkspace({
  collection,
  items,
  onCreateItem,
  onUpdateItem,
  onCycleStatus,
  onDeleteItem,
  onSaveNote,
}: ModuleWorkspaceProps) {
  const schema = MODULE_SCHEMAS[collection];
  const [view, setView] = useState<WorkspaceViewMode>(schema.defaultView);
  const [query, setQuery] = useState("");
  const [activeTag, setActiveTag] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const confirm = useConfirm();

  const selectedItem = useMemo(
    () => items.find((i) => i.id === selectedId) ?? null,
    [items, selectedId],
  );

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((item) => {
      if (activeTag && item.tag !== activeTag) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.tag.toLowerCase().includes(q) ||
        item.excerpt.toLowerCase().includes(q)
      );
    });
  }, [items, query, activeTag]);

  function handleCreate(date?: string) {
    // Inherit the active filters, or the new item would be hidden right away
    const created = onCreateItem({
      ...(date && { date }),
      ...(activeTag && { tag: activeTag }),
    });
    setQuery("");
    setSelectedId(created.id);
  }

  async function handleDelete(id: string) {
    const target = items.find((i) => i.id === id);
    const ok = await confirm({
      title: `Delete “${target?.title || "Untitled"}”?`,
      description: "The entry and its note are deleted here and on your synced devices.",
      confirmLabel: "Delete",
    });
    if (ok) onDeleteItem(id);
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
      className="space-y-4"
    >
      {/* Toolbar: View Switcher + Search + New + JSON pill */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {/* Calendar | Gallery | Table pill switcher */}
          <div
            className="inline-flex items-center gap-0.5 rounded-full border border-white/[0.08] p-1"
            style={{ backgroundColor: "var(--bg-sidebar)" }}
            role="group"
            aria-label="Workspace view mode"
          >
            {VIEWS.map((v) => {
              const active = view === v.id;
              const Icon = v.icon;
              return (
                <button
                  key={v.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setView(v.id)}
                  className={`relative inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[12px] font-medium transition-colors ${
                    active
                      ? "text-[#ececea]"
                      : "text-[#a1a19e] hover:text-[#ececea]"
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId={`workspace-view-${collection}`}
                      transition={{
                        type: "spring",
                        stiffness: 420,
                        damping: 32,
                      }}
                      className="absolute inset-0 rounded-full border border-white/[0.1] bg-white/[0.08]"
                    />
                  )}
                  <Icon className="relative z-10 h-3.5 w-3.5" />
                  <span className="relative z-10">{v.label}</span>
                </button>
              );
            })}
          </div>

          <span
            className="hidden items-center gap-1.5 rounded-full border border-white/[0.08] px-2.5 py-1 font-mono text-[10px] text-[#a1a19e] sm:inline-flex"
            style={{ backgroundColor: "var(--bg-sidebar)" }}
          >
            <Braces
              className="h-3 w-3"
              style={{ color: "var(--ws-accent)" }}
            />
            data/{schema.fileName}
          </span>
        </div>

        <div className="flex w-full items-center gap-2 sm:w-auto">
          <div className="relative flex-1 sm:flex-none">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={`Filter ${schema.label.toLowerCase()}…`}
              aria-label={`Filter ${schema.label.toLowerCase()}`}
              className="h-8 w-full rounded-lg border border-white/[0.09] bg-white/[0.03] pr-2.5 pl-8 text-[12px] text-[#ececea] placeholder:text-ink-muted focus:border-white/[0.2] focus:outline-none sm:w-44"
            />
          </div>
          <Button
            size="sm"
            onClick={() => handleCreate()}
            className="h-8 gap-1.5 border-transparent text-[#141414] hover:opacity-90"
            style={{ backgroundColor: "var(--ws-accent)" }}
          >
            <Plus className="h-3.5 w-3.5" />
            New {schema.singular}
          </Button>
        </div>
      </div>

      {/* Tag filter pills */}
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => setActiveTag(null)}
          aria-pressed={activeTag === null}
          className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition-colors ${
            activeTag === null
              ? "border-transparent text-[#141414]"
              : "border-white/[0.08] bg-white/[0.03] text-[#a1a19e] hover:text-[#ececea]"
          }`}
          style={
            activeTag === null
              ? { backgroundColor: "var(--ws-accent)" }
              : undefined
          }
        >
          All
        </button>
        {schema.tags.map((tag) => {
          const active = activeTag === tag;
          return (
            <button
              key={tag}
              type="button"
              onClick={() => setActiveTag(active ? null : tag)}
              aria-pressed={active}
              className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition-colors ${
                active
                  ? "border-white/25 bg-white/[0.1] text-[#ececea]"
                  : "border-white/[0.08] bg-white/[0.025] text-[#a1a19e] hover:text-[#ececea]"
              }`}
            >
              {tag}
            </button>
          );
        })}
      </div>

      {/* Active View */}
      {view === "calendar" && (
        <CalendarGrid
          items={filteredItems}
          schema={schema}
          onSelectItem={(item) => setSelectedId(item.id)}
          onCreateOnDate={(date) => handleCreate(date)}
        />
      )}
      {view === "gallery" && (
        <GalleryGrid
          items={filteredItems}
          schema={schema}
          onSelectItem={(item) => setSelectedId(item.id)}
          onCycleStatus={onCycleStatus}
          onCreate={() => handleCreate()}
        />
      )}
      {view === "table" && (
        <StructuredTable
          items={filteredItems}
          schema={schema}
          onSelectItem={(item) => setSelectedId(item.id)}
          onCycleStatus={onCycleStatus}
          onDeleteItem={(id) => void handleDelete(id)}
          onCreate={() => handleCreate()}
        />
      )}

      {/* TipTap Rich Note Drawer */}
      <NoteDrawer
        item={selectedItem}
        schema={schema}
        onClose={() => setSelectedId(null)}
        onUpdateItem={onUpdateItem}
        onDeleteItem={onDeleteItem}
        onSaveNote={onSaveNote}
      />
    </motion.div>
  );
}
