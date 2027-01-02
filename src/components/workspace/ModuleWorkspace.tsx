import { useEffect, useMemo, useState } from "react";
import {
  CalendarClock,
  CalendarDays,
  LayoutGrid,
  Plus,
  Search,
  Table2,
} from "lucide-react";
import { DayView } from "@/components/planner/DayView";
import { DAY_VIEW, type DayContext } from "@/components/planner/planner";
import { SectionPage } from "@/components/SectionPage";
import { SectionTabs, type SectionTab } from "@/components/SectionTabs";
import { Button } from "@/components/ui/button";
import { MODULE_SCHEMAS } from "@/lib/workspaceSeed";
import type { HubClass } from "@/types/hub";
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
  /** Adds the Day view, only for the planner */
  day?: DayContext;
  /** Item to open, e.g. from a reminder, or `DAY_VIEW` */
  openRequest: string | null;
  onOpenHandled: () => void;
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

const VIEWS: SectionTab<WorkspaceViewMode>[] = [
  { id: "calendar", label: "Calendar", icon: CalendarDays },
  { id: "gallery", label: "Gallery", icon: LayoutGrid },
  { id: "table", label: "Table", icon: Table2 },
];
const PLANNER_VIEWS: typeof VIEWS = [{ id: "day", label: "Day", icon: CalendarClock }, ...VIEWS];
const NO_CLASSES: HubClass[] = [];

export function ModuleWorkspace({
  collection,
  items,
  day,
  openRequest,
  onOpenHandled,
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

  useEffect(() => {
    if (!openRequest) return;
    if (openRequest === DAY_VIEW) setView("day");
    else setSelectedId(openRequest);
    onOpenHandled();
  }, [openRequest, onOpenHandled]);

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

  return (
    <SectionPage>
      {/* Toolbar: View Switcher + Search + New + JSON pill */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {/* Calendar | Gallery | Table pill switcher */}
          <SectionTabs label={`${schema.label} views`} tabs={day ? PLANNER_VIEWS : VIEWS} value={view} onChange={setView} />
        </div>

        <div className={view === "day" ? "hidden" : "flex w-full items-center gap-2 sm:w-auto"}>
          <div className="relative flex-1 sm:flex-none">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={`Filter ${schema.label.toLowerCase()}…`}
              aria-label={`Filter ${schema.label.toLowerCase()}`}
              className="h-8 w-full rounded-lg border border-line/[0.09] bg-line/[0.03] pr-2.5 pl-8 text-[12px] text-ink placeholder:text-ink-muted focus:border-line/[0.2] focus:outline-none sm:w-44"
            />
          </div>
          <Button variant="accent" size="sm" onClick={() => handleCreate()} className="h-8">
            <Plus className="h-3.5 w-3.5" />
            New {schema.singular}
          </Button>
        </div>
      </div>

      {/* Tag filter pills */}
      <div className={view === "day" ? "hidden" : "flex flex-wrap items-center gap-1.5"}>
        <button
          type="button"
          onClick={() => setActiveTag(null)}
          aria-pressed={activeTag === null}
          className={`rounded-full border px-2.5 py-0.5 pointer-coarse:py-2 text-[11px] font-medium transition-colors ${
            activeTag === null
              ? "border-transparent text-on-accent"
              : "border-line/[0.08] bg-line/[0.03] text-ink-soft hover:text-ink"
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
              className={`rounded-full border px-2.5 py-0.5 pointer-coarse:py-2 text-[11px] font-medium transition-colors ${
                active
                  ? "border-line/25 bg-line/[0.1] text-ink"
                  : "border-line/[0.08] bg-line/[0.025] text-ink-soft hover:text-ink"
              }`}
            >
              {tag}
            </button>
          );
        })}
      </div>

      {/* Active View */}
      {view === "day" && day && (
        <DayView {...day} tasks={items} onUpdateItem={onUpdateItem} onOpenNote={(item) => setSelectedId(item.id)} onNewTask={handleCreate} />
      )}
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
          onDeleteItem={onDeleteItem}
          onCreate={() => handleCreate()}
        />
      )}

      {/* TipTap Rich Note Drawer */}
      <NoteDrawer
        item={selectedItem}
        schema={schema}
        classes={day?.classes ?? NO_CLASSES}
        onClose={() => setSelectedId(null)}
        onUpdateItem={onUpdateItem}
        onDeleteItem={onDeleteItem}
        onSaveNote={onSaveNote}
      />
    </SectionPage>
  );
}
