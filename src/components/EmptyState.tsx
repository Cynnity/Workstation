import type { ComponentType, ReactNode } from "react";

interface EmptyStateProps {
  icon: ComponentType<{ className?: string }>;
  title: string;
  hint?: ReactNode;
  children?: ReactNode;
}

/** What a list shows before it has anything in it. */
export function EmptyState({ icon: Icon, title, hint, children }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-10 text-center">
      <div className="relative mb-4 h-14 w-14" aria-hidden>
        <span className="absolute inset-0 rotate-6 rounded-2xl border border-line/[0.08] bg-line/[0.03]" />
        <span className="absolute inset-0 flex items-center justify-center rounded-2xl bg-[var(--ws-accent-soft)] text-[var(--ws-accent)]">
          <Icon className="h-6 w-6" />
        </span>
      </div>
      <p className="text-[14px] font-medium text-ink">{title}</p>
      {hint && (
        <p className="mt-1 max-w-sm text-[12.5px] leading-relaxed text-ink-soft">
          {hint}
        </p>
      )}
      {children && <div className="mt-4 flex flex-wrap items-start justify-center gap-2">{children}</div>}
    </div>
  );
}
