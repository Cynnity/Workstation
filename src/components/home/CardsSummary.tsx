import { Target, TrendingDown, TrendingUp } from "lucide-react";
import { AnimatedNumber } from "@/components/AnimatedNumber";
import { CardImage } from "@/components/cards/CardImage";
import type { CardCollection } from "@/hooks/useCardCollection";
import { useTodayKey } from "@/hooks/useNow";
import { formatCurrency } from "@/lib/budget";
import { getMovers, reachedTarget, summarize, unitPrice } from "@/lib/cards";

/** Value, wishlist cards at their target, and the week's biggest price moves. */
export function CardsSummary({
  collection,
  limit,
}: {
  collection: Pick<CardCollection, "cards" | "book">;
  limit: number;
}) {
  const today = useTodayKey();
  const { cards, book } = collection;
  const { value, count } = summarize(cards, book);
  const wanted = cards
    .filter((c) => c.wish && reachedTarget(c, unitPrice(c, book)))
    .slice(0, limit);
  const movers = getMovers(cards, book, today, limit).slice(0, limit - wanted.length);

  return (
    <>
      <div className="flex items-baseline gap-2">
        <span className="text-2xl font-semibold tracking-tight text-ink">
          <AnimatedNumber value={value} format={(n) => formatCurrency(n, true)} />
        </span>
        <span className="text-[12px] text-ink-soft">
          {count} {count === 1 ? "card" : "cards"}
        </span>
      </div>
      {wanted.length + movers.length > 0 && (
        <ul className="mt-2.5 space-y-1.5">
          {wanted.map((item) => (
            <li key={item.id} className="flex items-center gap-2.5 text-[12px]">
              <CardImage card={item} className="!w-6 shrink-0" />
              <span className="min-w-0 flex-1 truncate text-ink">{item.name}</span>
              <span className="flex shrink-0 items-center gap-1 font-medium text-good">
                <Target className="h-3 w-3" />
                {formatCurrency(unitPrice(item, book) ?? 0, true)}
              </span>
            </li>
          ))}
          {movers.map(({ item, from, to }) => {
            const Icon = to >= from ? TrendingUp : TrendingDown;
            return (
              <li key={item.id} className="flex items-center gap-2.5 text-[12px]">
                <CardImage card={item} className="!w-6 shrink-0" />
                <span className="min-w-0 flex-1 truncate text-ink">{item.name}</span>
                <span
                  className={`flex shrink-0 items-center gap-1 ${to >= from ? "text-good" : "text-danger"}`}
                >
                  <Icon className="h-3 w-3" />
                  {to >= from ? "+" : ""}
                  {formatCurrency(to - from, true)}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
