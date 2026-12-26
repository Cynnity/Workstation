import { useState } from "react";
import { Check, ExternalLink, Gift, Heart, PiggyBank, Plus } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { AnimatedNumber } from "@/components/AnimatedNumber";
import { useToast } from "@/components/ToastProvider";
import { Button } from "@/components/ui/button";
import type { Hub } from "@/hooks/useHub";
import { formatCurrency } from "@/lib/budget";
import { sortWishes } from "@/lib/hub";
import type { SavingsGoal } from "@/types/budget";
import type { Wish } from "@/types/hub";
import { ICON_BUTTON, Panel, QUIET_BUTTON } from "./parts";
import { WANT, WishDialog } from "./WishDialog";

export function WishSection({
  hub,
  goals,
  onSaveFor,
}: {
  hub: Hub;
  goals: SavingsGoal[];
  onSaveFor: (goal: Omit<SavingsGoal, "id" | "saved">) => void;
}) {
  const { show } = useToast();
  const [dialog, setDialog] = useState<Wish | null | undefined>();
  const { open, got } = sortWishes(hub.wishes);
  const total = open.reduce((sum, w) => sum + (w.price ?? 0), 0);

  const row = (wish: Wish) => {
    const goal = goals.find((g) => g.name === wish.title);
    return (
      <motion.li
        key={wish.id}
        layout="position"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="flex min-h-14 items-center gap-1"
      >
        <button
          type="button"
          role="checkbox"
          aria-checked={Boolean(wish.gotOn)}
          aria-label={`Got ${wish.title}`}
          title="Got it"
          onClick={() => hub.toggleGot(wish.id)}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg hover:bg-line/[0.05]"
        >
          <motion.span
            animate={{ scale: wish.gotOn ? [1, 1.25, 1] : 1 }}
            className={`flex h-5 w-5 items-center justify-center rounded-full border-2 ${wish.gotOn ? "border-transparent bg-[var(--ws-accent)] text-on-accent" : "border-line/[0.28]"}`}
          >
            {wish.gotOn && <Check className="h-3 w-3" strokeWidth={3} />}
          </motion.span>
        </button>
        <button
          type="button"
          onClick={() => setDialog(wish)}
          title="Edit"
          className="min-h-12 min-w-0 flex-1 rounded-lg px-1.5 text-left hover:bg-line/[0.05]"
        >
          <span className={`flex items-center gap-1.5 text-[14px] ${wish.gotOn ? "text-ink-muted line-through" : "text-ink"}`}>
            <span className="truncate">{wish.title}</span>
            {wish.want === 3 && !wish.gotOn && (
              <Heart className="h-3.5 w-3.5 shrink-0 fill-[var(--ws-accent)] text-[var(--ws-accent)]" aria-label={WANT[3]} />
            )}
          </span>
          <span className="block truncate text-[12px] text-ink-soft">
            {wish.price !== undefined ? formatCurrency(wish.price, true) : "No price yet"}
            {goal && !wish.gotOn && ` · ${formatCurrency(goal.saved)} saved`}
          </span>
        </button>
        {!wish.gotOn && !goal && Boolean(wish.price) && (
          <button
            type="button"
            aria-label={`Save up for ${wish.title}`}
            title="Save up for it"
            onClick={() => {
              onSaveFor({ name: wish.title, target: wish.price! });
              show({ key: "wish", message: "Added to your savings goals", detail: "Find it in Budget to add money.", durationMs: 6_000 });
            }}
            className={ICON_BUTTON}
          >
            <PiggyBank className="h-4 w-4" />
          </button>
        )}
        {wish.url && (
          <a href={wish.url} target="_blank" rel="noreferrer" aria-label={`Open the page for ${wish.title}`} className={ICON_BUTTON}>
            <ExternalLink className="h-4 w-4" />
          </a>
        )}
      </motion.li>
    );
  };

  return (
    <Panel
      icon={Gift}
      title="Wish list"
      action={
        <Button size="sm" variant="outline" onClick={() => setDialog(null)} className={QUIET_BUTTON}>
          <Plus /> Add
        </Button>
      }
    >
      {hub.wishes.length === 0 ? (
        <p className="text-[13px] text-ink-soft">Things you want, with prices and links. Save up for the big ones.</p>
      ) : (
        <>
          {total > 0 && (
            <p className="mb-2 text-[13px] text-ink-soft">
              <span className="text-[20px] font-semibold tracking-tight text-ink">
                <AnimatedNumber value={total} format={formatCurrency} />
              </span>{" "}
              for everything on it
            </p>
          )}
          <ul className="-ml-2.5">
            <AnimatePresence initial={false}>{open.map(row)}</AnimatePresence>
          </ul>
          {got.length > 0 && (
            <details className="mt-2 border-t border-line/[0.07] pt-2">
              <summary className="cursor-pointer py-1 text-[12.5px] font-medium text-ink-soft hover:text-ink">
                Got {got.length}
              </summary>
              <ul className="-ml-2.5">{got.map(row)}</ul>
            </details>
          )}
        </>
      )}
      {dialog !== undefined && <WishDialog hub={hub} wish={dialog} onClose={() => setDialog(undefined)} />}
    </Panel>
  );
}
