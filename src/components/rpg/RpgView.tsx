import { useState } from "react";
import { Check, ChevronsUpDown } from "lucide-react";
import { AnimatedNumber } from "@/components/AnimatedNumber";
import { PANEL } from "@/components/flashcards/parts";
import { SectionPage } from "@/components/SectionPage";
import { useToast } from "@/components/ToastProvider";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import type { Rpg } from "@/hooks/useRpg";
import { chosenTitle, SKILLS, type Badge, type Quest, type RpgSummary } from "@/lib/rpg";
import { dayInText } from "@/lib/when";
import { LevelRing, Meter, QuestRow, SkillBadge } from "./parts";
import { SkillMap } from "./SkillMap";

const whole = (n: number) => Math.round(n).toLocaleString();

function Quests({ title, quests, onClaim }: { title: string; quests: Quest[]; onClaim: (quest: Quest) => void }) {
  if (quests.length === 0) return null;
  return (
    <div>
      <h3 className="text-[12.5px] font-medium text-ink-soft">{title}</h3>
      <ul className="divide-y divide-line/[0.06]">
        {quests.map((q) => <QuestRow key={q.id} quest={q} onClaim={onClaim} />)}
      </ul>
    </div>
  );
}

function BadgeTile({ badge }: { badge: Badge }) {
  return (
    <li className="flex items-center gap-3 max-sm:flex-col max-sm:justify-start max-sm:gap-2 max-sm:text-center">
      <SkillBadge skill={badge.skill} muted={!badge.earned} size="h-12 w-12" />
      <div className="min-w-0 sm:flex-1">
        <p className={`text-[13px] leading-snug ${badge.earned ? "font-medium text-ink" : "text-ink-soft"}`}>{badge.name}</p>
        <p className="text-[11.5px] leading-snug text-ink-soft">
          {badge.earned ? (badge.on ? `Earned ${dayInText(badge.on)}` : "Earned") : badge.hint}
        </p>
        {!badge.earned && badge.goal > 1 && (
          <p className="text-[11.5px] text-ink-soft tabular-nums">{badge.have.toLocaleString()} of {badge.goal.toLocaleString()}</p>
        )}
      </div>
    </li>
  );
}

function TitleDialog({ summary, picked, onPick, onClose }: { summary: RpgSummary; picked: string; onPick: (id: string) => void; onClose: () => void }) {
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <div>
          <DialogTitle>Your title</DialogTitle>
          <DialogDescription className="mt-1 text-[12.5px] text-ink-soft">Higher levels bring more of them.</DialogDescription>
        </div>
        <ul className="divide-y divide-line/[0.06]">
          {[...summary.titles].sort((a, b) => Number(b.earned) - Number(a.earned)).map((t) => (
            <li key={t.id}>
              {t.earned ? (
                <button
                  type="button"
                  aria-pressed={t.name === picked}
                  onClick={() => { onPick(t.id); onClose(); }}
                  className="flex min-h-11 w-full items-center justify-between gap-3 py-2 text-left text-[14px] text-ink"
                >
                  {t.name}
                  {t.name === picked && <Check className="h-4 w-4 text-[var(--ws-accent)]" />}
                </button>
              ) : (
                <p className="flex min-h-11 items-center justify-between gap-3 py-2 text-[13px] text-ink-soft">
                  {t.name}
                  <span className="text-[12px]">{t.needs}</span>
                </p>
              )}
            </li>
          ))}
        </ul>
      </DialogContent>
    </Dialog>
  );
}

export function RpgView({ rpg }: { rpg: Rpg }) {
  const { show } = useToast();
  const [picking, setPicking] = useState(false);
  const { summary } = rpg;
  if (!summary) return null;
  const title = chosenTitle(summary.titles, rpg.title);
  const quests = (every: Quest["every"]) => summary.quests.filter((q) => q.every === every && !q.late);
  const late = summary.quests.filter((q) => q.late);
  // What's earned first, then whatever is closest
  const badges = [...summary.badges].sort((a, b) => Number(b.earned) - Number(a.earned) || b.have / b.goal - a.have / a.goal);

  return (
    <SectionPage>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
        <section className={`${PANEL} flex flex-col gap-5`} aria-label="Your level">
          <div className="flex items-center gap-4 sm:gap-5">
            <LevelRing level={summary.level} share={summary.into / summary.need} className="h-28 w-28">
              <span className="text-[40px] font-semibold tracking-tight text-ink">{summary.level}</span>
              <span aria-hidden className="text-[11px] text-ink-soft">level</span>
            </LevelRing>
            <div className="min-w-0 flex-1">
              <button type="button" onClick={() => setPicking(true)} aria-label={`${title}. Choose another title`} className="inline-flex max-w-full items-center gap-1.5 text-left text-[22px] leading-tight font-semibold tracking-tight text-ink">
                <span className="truncate">{title}</span>
                <ChevronsUpDown className="h-4 w-4 shrink-0 text-ink-muted" />
              </button>
              <p className="mt-1 text-[13px] text-ink-soft">
                {whole(summary.need - summary.into)} XP to level {summary.level + 1}
              </p>
              <p className="text-[13px] text-ink-soft">
                <AnimatedNumber value={summary.xp} format={whole} /> XP in total{summary.today > 0 && `, ${whole(summary.today)} from today`}
              </p>
            </div>
          </div>
          <div className="flex flex-1 items-center">
            <SkillMap skills={summary.skills} />
          </div>
        </section>

        <section className={`${PANEL} space-y-4`} aria-labelledby="rpg-quests">
          <h2 id="rpg-quests" className="text-[15px] font-semibold text-ink">Quests</h2>
          <Quests title="Still to claim" quests={late} onClaim={rpg.claim} />
          <Quests title="Today" quests={quests("day")} onClaim={rpg.claim} />
          <Quests title="This week" quests={quests("week")} onClaim={rpg.claim} />
        </section>
      </div>

      <section className={PANEL} aria-labelledby="rpg-skills">
        <h2 id="rpg-skills" className="text-[15px] font-semibold text-ink">Skills</h2>
        <ul className="mt-3 grid gap-x-8 gap-y-4 md:grid-cols-2">
          {summary.skills.map((s, i) => {
            const { name, from, color } = SKILLS[i];
            return (
              <li key={s.id} className="flex items-center gap-3">
                <SkillBadge skill={s.id} size="h-10 w-10" />
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="text-[13.5px] font-medium text-ink">{name} {s.level}</span>
                    <span className="text-[11.5px] text-ink-soft tabular-nums">{whole(s.into)} of {whole(s.need)} XP</span>
                  </div>
                  <Meter share={s.into / s.need} color={color} label={`${name}, to level ${s.level + 1}`} now={s.into} max={s.need} />
                  <p className="text-[11.5px] leading-snug text-ink-soft">{from}</p>
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      <section className={PANEL} aria-labelledby="rpg-badges">
        <h2 id="rpg-badges" className="text-[15px] font-semibold text-ink">
          Badges <span className="font-normal text-ink-soft">{badges.filter((b) => b.earned).length} of {badges.length}</span>
        </h2>
        <ul className="mt-4 grid grid-cols-2 gap-x-4 gap-y-5 sm:gap-x-6 lg:grid-cols-4">
          {badges.map((b) => <BadgeTile key={b.id} badge={b} />)}
        </ul>
      </section>

      <section className={`${PANEL} flex flex-wrap items-center justify-between gap-4`}>
        <p className="max-w-prose text-[12.5px] leading-relaxed text-ink-soft">
          XP comes from what you do in the rest of the app, with a limit per day. A day off costs nothing, and you never lose a level.
        </p>
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            rpg.setOff(true);
            show({ key: "rpg", message: "Life RPG is off", detail: "You can turn it on again under Appearance, at the top.", action: { label: "Undo", run: () => rpg.setOff(false) }, durationMs: 9_000 });
          }}
        >
          Turn off Life RPG
        </Button>
      </section>

      {picking && <TitleDialog summary={summary} picked={title} onPick={rpg.pickTitle} onClose={() => setPicking(false)} />}
    </SectionPage>
  );
}
