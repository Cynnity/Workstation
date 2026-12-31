import { useMemo, useState } from "react";
import { motion } from "motion/react";
import { FileText, Plus, Trash2, ListTodo } from "lucide-react";
import { EmptyState } from "@/components/EmptyState";
import { getTodayDateKey } from "@/config/widgets";
import { ItemWhen } from "./ItemWhen";
import type { ModuleSchema, TableScope, WorkspaceItem } from "@/types/records";

interface StructuredTableProps {
  items: WorkspaceItem[];
  schema: ModuleSchema;
  onSelectItem: (item: WorkspaceItem) => void;
  onCycleStatus: (id: string) => void;
  onDeleteItem: (id: string) => void;
  onCreate: () => void;
}

const SCOPES: { id: TableScope; label: string }[] = [
  { id: "week", label: "Week" },
  { id: "month", label: "Month" },
  { id: "list", label: "List" },
];

export function StructuredTable({
  items,
  schema,
  onSelectItem,
  onCycleStatus,
  onDeleteItem,
  onCreate,
}: StructuredTableProps) {
  const [scope, setScope] = useState<TableScope>("list");

  const filtered = useMemo(() => {
    const now = new Date();
    const monthPrefix = getTodayDateKey(now).slice(0, 7);
    const startOfWeek = new Date(now);
    startOfWeek.setDate(now.getDate() - now.getDay());
    const endOfWeek = new Date(startOfWeek);
    endOfWeek.setDate(startOfWeek.getDate() + 6);
    const startKey = getTodayDateKey(startOfWeek);
    const endKey = getTodayDateKey(endOfWeek);

    // Records read newest first. Tasks still to do read by what's due soonest.
    const isOpen = (i: WorkspaceItem) => i.collection === "planner" && i.status !== "Done";
    const sorted = [...items].sort((a, b) => {
      if (isOpen(a) !== isOpen(b)) return isOpen(a) ? -1 : 1;
      return isOpen(a) ? a.date.localeCompare(b.date) : b.date.localeCompare(a.date);
    });

    if (scope === "week") {
      return sorted.filter((i) => i.date >= startKey && i.date <= endKey);
    }
    if (scope === "month") {
      return sorted.filter((i) => i.date.startsWith(monthPrefix));
    }
    return sorted;
  }, [items, scope]);

  return (
    <div
      className="overflow-hidden rounded-2xl border border-line/[0.08]"
      style={{ backgroundColor: "var(--bg-card)" }}
    >
      {/* Scope Bar: Week | Month | List */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line/[0.08] px-4 py-2.5">
        <div
          className="inline-flex items-center gap-0.5 rounded-lg border border-line/[0.08] p-0.5"
          style={{ backgroundColor: "var(--bg-sidebar)" }}
          role="group"
          aria-label="Table scope"
        >
          {SCOPES.map((s) => {
            const active = scope === s.id;
            return (
              <button
                key={s.id}
                type="button"
                aria-pressed={active}
                onClick={() => setScope(s.id)}
                className={`relative rounded-md px-3 py-1 text-[11px] font-medium transition-colors ${
                  active ? "text-ink" : "text-ink-soft hover:text-ink"
                }`}
              >
                {active && (
                  <motion.span
                    layoutId={`table-scope-${schema.collection}`}
                    transition={{ type: "spring", stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-md border border-line/[0.09] bg-line/[0.08]"
                  />
                )}
                <span className="relative z-10">{s.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 text-[11px] text-ink-muted">
          <span>{filtered.length} rows</span>
          <button
            type="button"
            onClick={onCreate}
            className="inline-flex items-center gap-1 rounded-md border border-line/[0.1] bg-line/[0.04] px-2.5 py-1 text-[11px] font-medium text-ink hover:bg-line/[0.09]"
          >
            <Plus className="h-3 w-3" />
            New
          </button>
        </div>
      </div>

      {/* Responsive Table */}
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="border-b border-line/[0.07] text-[11px] font-medium tracking-wider text-ink-muted uppercase">
              <th className="px-4 py-2.5">Title</th>
              <th className="hidden px-3 py-2.5 whitespace-nowrap sm:table-cell">
                Date
              </th>
              <th className="px-3 py-2.5 whitespace-nowrap">Status</th>
              <th className="hidden px-3 py-2.5 sm:table-cell">Tag</th>
              <th className="hidden px-3 py-2.5 lg:table-cell">Detail</th>
              <th className="w-16 px-2 py-2.5 text-right sm:px-3 whitespace-nowrap">
                Note
              </th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={6}>
                  <EmptyState
                    icon={ListTodo}
                    title={
                      scope === "list"
                        ? "Nothing here yet"
                        : `Nothing this ${scope}`
                    }
                    hint="Tap New to add something."
                  />
                </td>
              </tr>
            ) : (
              filtered.map((item) => {
                const statusColor =
                  schema.statusColors[item.status] ?? "var(--ws-accent)";
                return (
                  <tr
                    key={item.id}
                    onClick={() => onSelectItem(item)}
                    className="group cursor-pointer border-b border-line/[0.05] text-[12px] transition-colors last:border-b-0 hover:bg-line/[0.03]"
                  >
                    <td className="w-full max-w-0 px-4 py-3 font-medium text-ink">
                      {/* Click bubbles to the row; the button makes it keyboard-reachable */}
                      <button
                        type="button"
                        className="block max-w-full truncate rounded text-left"
                      >
                        {item.title || "Untitled"}
                      </button>
                      <span className="mt-0.5 block font-mono text-[11px] font-normal text-ink-muted sm:hidden">
                        <ItemWhen item={item} />
                      </span>
                    </td>
                    <td className="hidden px-3 py-3 sm:table-cell font-mono text-[11px] whitespace-nowrap text-ink-soft">
                      <ItemWhen item={item} />
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onCycleStatus(item.id);
                        }}
                        aria-label={`Status: ${item.status}. Change status`}
                        title="Click to cycle status"
                        className="inline-flex items-center gap-1.5 rounded-full border border-line/[0.09] bg-line/[0.03] px-2.5 py-0.5 text-[11px] font-medium whitespace-nowrap text-ink transition-colors hover:border-line/[0.2]"
                      >
                        <span
                          className="h-1.5 w-1.5 shrink-0 rounded-full"
                          style={{ backgroundColor: statusColor }}
                        />
                        {item.status}
                      </button>
                    </td>
                    <td className="hidden px-3 py-3 whitespace-nowrap sm:table-cell">
                      <span className="rounded-md border border-line/[0.07] bg-line/[0.03] px-2 py-0.5 text-[11px] text-ink-soft">
                        {item.tag}
                      </span>
                    </td>
                    <td className="hidden max-w-[160px] truncate px-3 py-3 text-[11px] text-ink-soft lg:table-cell">
                      {item.metric || "—"}
                    </td>
                    <td className="px-2 py-3 text-right sm:px-3">
                      <div className="inline-flex items-center gap-1">
                        <span
                          aria-hidden="true"
                          title="Open note"
                          className="hidden rounded p-1 sm:inline-block text-ink-soft hover:bg-line/[0.08] hover:text-ink"
                        >
                          <FileText className="h-3.5 w-3.5" />
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteItem(item.id);
                          }}
                          aria-label={`Delete ${item.title}`}
                          className="rounded p-1.5 text-ink-muted reveal-on-hover transition-all hover:bg-red-500/15 hover:text-danger"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
