import { ChevronDown, Sparkles, TrendingUp, Wrench, type LucideIcon } from "lucide-react";
import { motion } from "motion/react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { APP_VERSION, RELEASES, type ChangeKind, type Release } from "@/config/changelog";
import { formatDay } from "@/lib/when";

const KINDS: Record<ChangeKind, { label: string; icon: LucideIcon; color: string }> = {
  new: { label: "New", icon: Sparkles, color: "text-[var(--ws-accent)]" },
  better: { label: "Better", icon: TrendingUp, color: "text-good" },
  fixed: { label: "Fixed", icon: Wrench, color: "text-warn" },
};
const KIND_ORDER: ChangeKind[] = ["new", "better", "fixed"];

function Changes({ release }: { release: Release }) {
  return (
    <div className="space-y-4">
      {KIND_ORDER.map((kind) => {
        const items = release.changes.filter(([k]) => k === kind);
        if (items.length === 0) return null;
        const { label, icon: Icon, color } = KINDS[kind];
        return (
          <div key={kind}>
            <h4 className={`mb-1.5 flex items-center gap-1.5 text-[12px] font-semibold ${color}`}>
              <Icon className="h-3.5 w-3.5" />
              {label}
            </h4>
            <ul className="space-y-1.5 pl-5">
              {items.map(([, text], i) => (
                <motion.li
                  key={text}
                  initial={{ opacity: 0, x: -6 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.25, delay: i * 0.035 }}
                  className="text-[13px] leading-relaxed text-ink"
                >
                  {text}
                </motion.li>
              ))}
            </ul>
          </div>
        );
      })}
    </div>
  );
}

/** The version, and what changed in this and earlier updates. */
export function WhatsNewDialog({ onClose }: { onClose: () => void }) {
  const [latest, ...earlier] = RELEASES;
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-baseline gap-2.5">
            <span className="text-[26px] leading-none font-semibold tracking-tight tabular-nums">
              {APP_VERSION}
            </span>
            <span className="text-[13px] font-medium text-ink-soft">What’s new</span>
          </DialogTitle>
          <DialogDescription className="text-ink-soft">
            {latest.title} · {formatDay(latest.date)}
          </DialogDescription>
        </DialogHeader>

        <section className="rounded-xl border border-line/[0.08] bg-card p-4">
          <Changes release={latest} />
        </section>

        <section>
          <h3 className="mb-1 text-[12px] font-medium text-ink-soft">Earlier</h3>
          <div className="divide-y divide-line/[0.08]">
            {earlier.map((release) => (
              <details key={release.version ?? release.date} className="group">
                <summary className="flex min-h-11 cursor-pointer list-none items-center gap-3 rounded-lg py-2 [&::-webkit-details-marker]:hidden">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-medium text-ink">
                      {release.version && `${release.version} · `}
                      {release.title}
                    </span>
                    <span className="block text-[11px] text-ink-soft">
                      {formatDay(release.date)} · {release.changes.length} changes
                    </span>
                  </span>
                  <ChevronDown className="h-4 w-4 shrink-0 text-ink-muted transition-transform group-open:rotate-180" />
                </summary>
                <div className="pt-1 pb-4">
                  <Changes release={release} />
                </div>
              </details>
            ))}
          </div>
        </section>
      </DialogContent>
    </Dialog>
  );
}
