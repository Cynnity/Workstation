import type { Rpg } from "@/hooks/useRpg";
import { chosenTitle, readyToClaim } from "@/lib/rpg";
import { LevelRing, QuestRow } from "./parts";

export function RpgWidget({ rpg, wide, onOpen }: { rpg: Rpg; wide: boolean; onOpen: () => void }) {
  const { summary } = rpg;
  if (!summary) return null;
  const today = summary.quests.filter((q) => q.every === "day" && !q.late);
  const waiting = readyToClaim(summary.quests).length;
  const left = today.filter((q) => !q.done).length;
  return (
    <div className={`mt-auto flex flex-1 pt-2.5 ${wide ? "flex-col gap-1 sm:flex-row sm:items-center sm:gap-5" : "items-end"}`}>
      <button type="button" onClick={onOpen} title="Open Life RPG" className="flex min-w-0 items-center gap-3 text-left">
        <LevelRing level={summary.level} share={summary.into / summary.need} className="h-16 w-16 text-[22px]" />
        <span className="min-w-0">
          <span className="block truncate text-[13px] font-medium text-ink">{chosenTitle(summary.titles, rpg.title)}</span>
          <span className="block text-[11.5px] text-ink-soft">
            {waiting > 0 ? `${waiting} to claim` : left === 0 ? "Today’s quests are done" : `${left} ${left === 1 ? "quest" : "quests"} left today`}
          </span>
        </span>
      </button>
      {wide && (
        <ul className="min-w-0 flex-1 divide-y divide-line/[0.06]">
          {today.slice(0, 3).map((q) => <QuestRow key={q.id} quest={q} onClaim={rpg.claim} compact />)}
        </ul>
      )}
    </div>
  );
}
