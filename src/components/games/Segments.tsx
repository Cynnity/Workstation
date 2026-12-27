/** A row of choices where one is always on. */
export function Segments<T extends string | number>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly { id: T; label: string; count?: number }[];
  value: T;
  onChange: (id: T) => void;
}) {
  return (
    <div role="group" aria-label={label} className="flex w-fit max-w-full gap-0.5 overflow-x-auto rounded-xl border border-line/[0.08] bg-sidebar p-1 [scrollbar-width:none]">
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          aria-pressed={value === o.id}
          onClick={() => onChange(o.id)}
          className={`h-8 shrink-0 rounded-lg px-3 text-[12.5px] font-medium transition-colors ${
            value === o.id ? "bg-line/[0.1] text-ink" : "text-ink-soft hover:text-ink"
          }`}
        >
          {o.label}
          {o.count !== undefined && o.count > 0 && <span className="ml-1.5 text-ink-soft tabular-nums">{o.count}</span>}
        </button>
      ))}
    </div>
  );
}
