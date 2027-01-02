import type { ReactNode } from "react";
import { motion } from "motion/react";
import { BicepsFlexed, Brain, Coins, Map, ShieldCheck, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SKILLS, type Quest } from "@/lib/rpg";
import { inkOf } from "@/lib/utils";
import type { SkillId } from "@/types/rpg";

export const SKILL_ICON: Record<SkillId, LucideIcon> = {
  strength: BicepsFlexed,
  mind: Brain,
  discipline: ShieldCheck,
  wealth: Coins,
  explorer: Map,
};
export const skillOf = (id: SkillId) => SKILLS.find((s) => s.id === id)!;

/** A round icon in the color of a skill, or grey for something that's still to earn. */
export function SkillBadge({ skill, size = "h-9 w-9", muted }: { skill: SkillId; size?: string; muted?: boolean }) {
  const Icon = SKILL_ICON[skill];
  const { color } = skillOf(skill);
  return (
    <span
      aria-hidden
      className={`flex shrink-0 items-center justify-center rounded-full ${size} ${muted ? "border border-dashed border-line/20 text-ink-muted" : ""}`}
      style={muted ? undefined : { color: inkOf(color), backgroundColor: `color-mix(in srgb, ${color} 18%, transparent)` }}
    >
      <Icon className="h-[46%] w-[46%]" />
    </span>
  );
}

export function Meter({ share, color = "var(--ws-accent)", label, now, max }: { share: number; color?: string; label: string; now: number; max: number }) {
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={Math.min(now, max)}
      className="h-1.5 overflow-hidden rounded-full bg-line/[0.09]"
    >
      <motion.div
        className="h-full rounded-full"
        style={{ backgroundColor: color }}
        initial={false}
        animate={{ width: `${Math.min(100, share * 100)}%` }}
        transition={{ type: "spring", stiffness: 140, damping: 24 }}
      />
    </div>
  );
}

const SIZE = 100;
const RADIUS = 44;
const AROUND = 2 * Math.PI * RADIUS;

/** The level, with a ring that fills up to the next one. */
export function LevelRing({ level, share, className, children }: { level: number; share: number; className: string; children?: ReactNode }) {
  return (
    <div className={`relative shrink-0 ${className}`}>
      <svg viewBox={`0 0 ${SIZE} ${SIZE}`} className="h-full w-full -rotate-90" aria-hidden>
        <circle cx={SIZE / 2} cy={SIZE / 2} r={RADIUS} fill="none" strokeWidth={7} className="stroke-line/10" />
        <motion.circle
          cx={SIZE / 2} cy={SIZE / 2} r={RADIUS} fill="none" strokeWidth={7} strokeLinecap="round" stroke="var(--ws-accent)"
          strokeDasharray={AROUND}
          initial={false}
          animate={{ strokeDashoffset: AROUND * (1 - Math.max(0.015, Math.min(1, share))) }}
          transition={{ type: "spring", stiffness: 90, damping: 20 }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center leading-none">
        <span className="sr-only">Level </span>
        {children ?? <span className="font-semibold tracking-tight text-ink">{level}</span>}
      </div>
    </div>
  );
}

export function QuestRow({ quest, onClaim, compact }: { quest: Quest; onClaim: (quest: Quest) => void; compact?: boolean }) {
  const { color } = skillOf(quest.skill);
  const have = Math.min(quest.have, quest.goal);
  return (
    <li className="flex items-center gap-3 py-2.5">
      {!compact && <SkillBadge skill={quest.skill} />}
      <div className="min-w-0 flex-1">
        <p className={`text-[13px] leading-snug ${quest.claimed ? "text-ink-soft line-through decoration-line/30" : "text-ink"}`}>{quest.text}</p>
        {quest.claimed ? (
          <p className="text-[11.5px] text-ink-soft">{quest.xp} XP earned</p>
        ) : (
          !quest.done && (
            <div className="mt-1.5 flex items-center gap-2.5">
              <div className="flex-1">
                <Meter share={have / quest.goal} color={color} label={quest.text} now={have} max={quest.goal} />
              </div>
              <span className="text-[11.5px] text-ink-soft tabular-nums">{have} of {quest.goal}</span>
            </div>
          )
        )}
        {quest.done && !quest.claimed && quest.late && (
          <p className="text-[11.5px] text-ink-soft">Finished {quest.every === "day" ? "yesterday" : "last week"}</p>
        )}
      </div>
      {quest.done && !quest.claimed && (
        <Button size="sm" variant="accent" onClick={() => onClaim(quest)} aria-label={`Claim ${quest.xp} XP: ${quest.text}`}>
          Claim {quest.xp} XP
        </Button>
      )}
    </li>
  );
}
