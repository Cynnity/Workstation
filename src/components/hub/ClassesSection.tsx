import { useState } from "react";
import { Brain, GraduationCap, NotebookPen, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Hub } from "@/hooks/useHub";
import { useNow } from "@/hooks/useNow";
import { classesOn } from "@/lib/hub";
import { formatClock, WEEK, weekdayName } from "@/lib/when";
import type { FlashcardFolder } from "@/types/flashcards";
import type { HubClass } from "@/types/hub";
import { ClassDialog } from "./ClassDialog";
import { ClassRow } from "./ClassRow";
import { Panel, QUIET_BUTTON } from "./parts";

const daysText = (days: number[]) =>
  WEEK.filter((d) => days.includes(d)).map((d) => weekdayName(d)).join(", ");

export function ClassesSection({
  hub,
  folders,
  onOpenFlashcards,
  onOpenNotebook,
}: {
  hub: Hub;
  folders: FlashcardFolder[];
  onOpenFlashcards: (folderId: string) => void;
  /** One class, or all of them */
  onOpenNotebook: (classId?: string) => void;
}) {
  const linked = folders.filter((f) => hub.classes.some((c) => c.id === f.classId));
  const now = useNow(30_000);
  const [dialog, setDialog] = useState<HubClass | null | undefined>();
  const today = classesOn(hub.classes, new Date(now).getDay());

  return (
    <Panel
      icon={GraduationCap}
      title="Classes"
      action={
        <Button size="sm" variant="outline" onClick={() => setDialog(null)} className={QUIET_BUTTON}>
          <Plus /> Add
        </Button>
      }
    >
      {hub.classes.length === 0 ? (
        <p className="text-[13px] text-ink-soft">
          Add your schedule to see what’s next here and on Today.
        </p>
      ) : (
        <>
          {today.length > 0 ? (
            <ul className="space-y-1">
              {today.map((item) => (
                <ClassRow key={item.id} item={item} now={now} onNotebook={onOpenNotebook} />
              ))}
            </ul>
          ) : (
            <p className="text-[13px] text-ink-soft">No classes today.</p>
          )}
          <div className="mt-3 flex flex-wrap gap-1.5">
              <Button size="sm" variant="outline" onClick={() => onOpenNotebook()} className={QUIET_BUTTON}>
                <NotebookPen /> Notebooks
              </Button>
              {linked.map((folder) => (
                <Button
                  key={folder.id}
                  size="sm"
                  variant="outline"
                  onClick={() => onOpenFlashcards(folder.id)}
                  aria-label={`Flashcards: ${folder.name}`}
                  className={`${QUIET_BUTTON} max-w-full`}
                >
                  <Brain /> <span className="truncate">{folder.name}</span>
                </Button>
              ))}
          </div>
          <details className="mt-3 border-t border-line/[0.07] pt-2">
            <summary className="cursor-pointer py-1 text-[12.5px] font-medium text-ink-soft hover:text-ink">
              Whole schedule
            </summary>
            <ul className="mt-1">
              {hub.classes.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => setDialog(item)}
                    aria-label={`Edit ${item.name}`}
                    className="flex min-h-11 w-full items-center justify-between gap-3 rounded-lg px-2 text-left hover:bg-line/[0.05]"
                  >
                    <span className="min-w-0 truncate text-[13px] text-ink">{item.name}</span>
                    <span className="shrink-0 text-[12px] text-ink-soft">
                      {item.days.length > 0 ? `${daysText(item.days)} · ${formatClock(item.start)}` : "Online"}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </details>
        </>
      )}
      {dialog !== undefined && (
        <ClassDialog hub={hub} item={dialog} onClose={() => setDialog(undefined)} />
      )}
    </Panel>
  );
}
