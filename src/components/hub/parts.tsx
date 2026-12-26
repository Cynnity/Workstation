import type { ReactNode } from "react";
import { motion } from "motion/react";
import type { LucideIcon } from "lucide-react";
import { tileColor } from "@/lib/hub";

export const ACCENT_BUTTON =
  "border-transparent bg-[var(--ws-accent)] text-on-accent hover:bg-[var(--ws-accent)] hover:opacity-90";
export const QUIET_BUTTON = "border-line/[0.12] bg-line/[0.04] text-ink";
export const ICON_BUTTON =
  "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-ink-soft hover:bg-line/[0.06] hover:text-ink disabled:opacity-30";

export function Panel({
  icon: Icon,
  title,
  action,
  children,
}: {
  icon: LucideIcon;
  title: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <motion.section
      variants={{
        hidden: { opacity: 0, y: 14 },
        shown: { opacity: 1, y: 0, transition: { duration: 0.35, ease: [0.22, 1, 0.36, 1] } },
      }}
      className="rounded-2xl border border-line/[0.08] bg-card p-4 sm:p-5"
    >
      <div className="mb-3 flex min-h-8 items-center justify-between gap-3">
        <h2 className="flex min-w-0 items-center gap-2 text-[14px] font-semibold text-ink">
          <Icon className="h-4 w-4 shrink-0 text-[var(--ws-accent)]" />
          <span className="truncate">{title}</span>
        </h2>
        {action}
      </div>
      {children}
    </motion.section>
  );
}

/** First letter on a color of its own, so no site has to be asked for its icon. */
export function LinkTile({ title, className = "h-10 w-10 rounded-xl text-[16px]" }: { title: string; className?: string }) {
  return (
    <span
      aria-hidden
      className={`flex shrink-0 items-center justify-center font-semibold text-white ${className}`}
      style={{ backgroundColor: tileColor(title) }}
    >
      {[...title.trim()][0]?.toUpperCase()}
    </span>
  );
}
