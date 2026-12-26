import type { ReactNode } from "react";
import { TrendingDown, TrendingUp } from "lucide-react";
import { CardImage } from "@/components/cards/CardImage";
import { ValueChart } from "@/components/cards/ValueChart";
import { getTodayDateKey } from "@/config/widgets";
import type { CardCollection } from "@/hooks/useCardCollection";
import { formatCurrency } from "@/lib/budget";
import { CARD_GAMES, finishLabel, getMovers, sortCards, summarize, unitPrice } from "@/lib/cards";
import { formatDay } from "@/lib/when";
import type { CardItem } from "@/types/cards";

interface ValuePanelProps {
  collection: CardCollection;
  onOpen: (item: CardItem) => void;
}

function Panel({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section
      className="min-w-0 rounded-2xl border border-line/[0.08] p-5"
      style={{ backgroundColor: "var(--bg-card)" }}
    >
      <h2 className="text-[14px] font-semibold tracking-tight text-ink">{title}</h2>
      {hint && <p className="mb-3 text-[11px] text-ink-soft">{hint}</p>}
      {children}
    </section>
  );
}

function Row({ item, detail, onOpen, children }: {
  item: CardItem;
  detail: string;
  onOpen: (item: CardItem) => void;
  children: ReactNode;
}) {
  return (
    <li>
      <button
        type="button"
        onClick={() => onOpen(item)}
        className="flex w-full items-center gap-3 rounded-lg px-1.5 py-1.5 text-left hover:bg-line/[0.05]"
      >
        <CardImage card={item} className="!w-8 shrink-0" />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[13px] font-medium text-ink">{item.name}</span>
          <span className="block truncate text-[11px] text-ink-soft">{detail}</span>
        </span>
        <span className="shrink-0 text-right text-[13px] tabular-nums text-ink">{children}</span>
      </button>
    </li>
  );
}

export function ValuePanel({ collection, onOpen }: ValuePanelProps) {
  const { cards, book, history } = collection;
  const owned = cards.filter((c) => !c.wish);
  const movers = getMovers(owned, book, getTodayDateKey());
  const top = sortCards(owned, book, "value").filter((c) => unitPrice(c, book)).slice(0, 5);
  const total = summarize(owned, book).value;
  const games = CARD_GAMES.map((game) => ({
    ...game,
    ...summarize(owned.filter((c) => c.game === game.id), book),
  })).filter((g) => g.count > 0);

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <div className="min-w-0 lg:col-span-2">
        <Panel title="Value over time">
          {history.length >= 2 ? (
            <ValueChart history={history} />
          ) : (
            <p className="mt-2 text-[12.5px] leading-relaxed text-ink-soft">
              Your first total is saved. The chart appears tomorrow and gains a
              point each day you open Workstation.
            </p>
          )}
        </Panel>
      </div>

      <Panel title="Biggest moves" hint="Market price per card over about a week.">
        {movers.length > 0 ? (
          <ul>
            {movers.map(({ item, from, to, since }) => {
              const up = to > from;
              const Icon = up ? TrendingUp : TrendingDown;
              return (
                <Row
                  key={item.id}
                  item={item}
                  detail={`${formatCurrency(from, true)} → ${formatCurrency(to, true)} since ${formatDay(since)}`}
                  onOpen={onOpen}
                >
                  <span className={`inline-flex items-center gap-1 ${up ? "text-good" : "text-danger"}`}>
                    <Icon aria-hidden className="h-3.5 w-3.5" />
                    {up ? "+" : "−"}
                    {formatCurrency(Math.abs(to - from), true)}
                  </span>
                </Row>
              );
            })}
          </ul>
        ) : (
          <p className="text-[12.5px] leading-relaxed text-ink-soft">
            Nothing to compare yet. Moves show up once this device has prices
            from more than one day.
          </p>
        )}
      </Panel>

      <Panel title="Most valuable" hint="Price per card.">
        {top.length > 0 ? (
          <ul>
            {top.map((item) => (
              <Row
                key={item.id}
                item={item}
                detail={`${item.setName} · ${finishLabel(item.finish)}`}
                onOpen={onOpen}
              >
                {formatCurrency(unitPrice(item, book) ?? 0, true)}
              </Row>
            ))}
          </ul>
        ) : (
          <p className="text-[12.5px] text-ink-soft">No prices yet.</p>
        )}
      </Panel>

      {games.length > 1 && (
        <div className="min-w-0 lg:col-span-2">
          <Panel title="By game">
            <ul className="mt-3 grid gap-3">
              {games.map((game) => (
                <li key={game.id}>
                  <div className="mb-1 flex justify-between gap-3 text-[12.5px]">
                    <span className="text-ink">
                      {game.label}{" "}
                      <span className="text-ink-soft">
                        · {game.count} {game.count === 1 ? "card" : "cards"}
                      </span>
                    </span>
                    <span className="tabular-nums text-ink">{formatCurrency(game.value, true)}</span>
                  </div>
                  <div aria-hidden className="h-2 rounded-full bg-line/[0.07]">
                    <div
                      className="h-2 rounded-full"
                      style={{
                        width: `${total > 0 ? (game.value / total) * 100 : 0}%`,
                        backgroundColor: "var(--ws-accent)",
                      }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          </Panel>
        </div>
      )}
    </div>
  );
}
