import { useMemo, useState } from "react";
import { motion } from "motion/react";
import { Dices, Gamepad2, Plus, Star } from "lucide-react";
import { EmptyState } from "@/components/EmptyState";
import { Panel, QUIET_BUTTON } from "@/components/hub/parts";
import { Button } from "@/components/ui/button";
import { getTodayDateKey } from "@/config/widgets";
import type { Games } from "@/hooks/useGames";
import { discount, GAME_STATUSES, sortGames, STATUS_LABEL } from "@/lib/games";
import type { Game, GameStatus } from "@/types/games";
import { AddGameDialog } from "./AddGameDialog";
import { GameCover } from "./GameCover";
import { GameDialog } from "./GameDialog";
import { PickDialog } from "./PickDialog";
import { Segments } from "./Segments";

const EMPTY: Record<GameStatus, string> = {
  playing: "Add what you’re playing right now.",
  want: "Games you save here show when they’re on sale.",
  finished: "Games you finish land here with your rating.",
  dropped: "Not every game is for everyone.",
};

export function LibraryPanel({ games }: { games: Games }) {
  const [status, setStatus] = useState<GameStatus>("playing");
  const [dialog, setDialog] = useState<"add" | "pick" | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const list = useMemo(
    () => sortGames(games.games.filter((g) => g.status === status), games.prices),
    [games.games, games.prices, status],
  );
  const wanted = games.games.filter((g) => g.status === "want");
  const year = getTodayDateKey().slice(0, 4);
  const finished = games.games.filter((g) => g.finishedOn?.startsWith(year)).length;
  const hours = Math.round(games.games.reduce((sum, g) => sum + (g.hours ?? 0), 0));
  const open = games.games.find((g) => g.id === openId);

  return (
    <Panel
      icon={Gamepad2}
      title="My games"
      action={
        <div className="flex gap-1.5">
          {wanted.length > 0 && (
            <Button size="sm" variant="outline" className={QUIET_BUTTON} onClick={() => setDialog("pick")}>
              <Dices /> Pick one
            </Button>
          )}
          <Button size="sm" variant="outline" className={QUIET_BUTTON} onClick={() => setDialog("add")}>
            <Plus /> Add
          </Button>
        </div>
      }
    >
      <Segments
        label="Show"
        options={GAME_STATUSES.map((id) => ({ id, label: STATUS_LABEL[id], count: games.games.filter((g) => g.status === id).length }))}
        value={status}
        onChange={setStatus}
      />
      {(finished > 0 || hours > 0) && (
        <p className="mt-3 text-[12.5px] text-ink-soft">
          {[finished > 0 && `${finished} finished in ${year}`, hours > 0 && `${hours.toLocaleString()} hours played in total`].filter(Boolean).join(" · ")}
        </p>
      )}
      {list.length === 0 ? (
        <EmptyState icon={Gamepad2} title={`Nothing under ${STATUS_LABEL[status]}`} hint={EMPTY[status]} />
      ) : (
        <ul className="mt-3 grid grid-cols-3 gap-x-3 gap-y-4 sm:grid-cols-5 lg:grid-cols-6 xl:grid-cols-7">
          {list.map((g) => (
            <GameTile key={g.id} game={g} off={g.status === "want" ? discount(games.prices[g.priceId ?? ""]) : 0} price={games.prices[g.priceId ?? ""]?.price} onOpen={() => setOpenId(g.id)} />
          ))}
        </ul>
      )}
      {dialog === "add" && <AddGameDialog games={games} start={status} onClose={() => setDialog(null)} />}
      {dialog === "pick" && wanted.length > 0 && (
        <PickDialog
          choices={wanted}
          onPlay={(g) => {
            games.save({ ...g, status: "playing" });
            setStatus("playing");
            setDialog(null);
          }}
          onClose={() => setDialog(null)}
        />
      )}
      {open && <GameDialog key={open.id} games={games} game={open} onClose={() => setOpenId(null)} />}
    </Panel>
  );
}

function GameTile({ game, off, price, onOpen }: { game: Game; off: number; price?: number; onOpen: () => void }) {
  const detail = [
    game.status === "want" && price !== undefined && `$${price.toFixed(2)}`,
    game.hours !== undefined && `${game.hours} h`,
  ].filter(Boolean).join(" · ");
  return (
    <motion.li layout initial={{ opacity: 0, scale: 0.94 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.25 }}>
      <button type="button" onClick={onOpen} className="group block w-full text-left">
        <span className="relative block transition-transform duration-200 group-hover:-translate-y-1 group-active:scale-95">
          <GameCover game={game} className="w-full" />
          {off > 0 && (
            <span className="absolute top-1.5 left-1.5 rounded-md bg-[var(--ws-accent)] px-1.5 py-0.5 text-[11px] font-bold text-on-accent">−{off}%</span>
          )}
        </span>
        <span className="mt-1.5 line-clamp-2 text-[12.5px] leading-tight font-medium text-ink">{game.title}</span>
        {game.rating && (
          <span className="mt-0.5 flex items-center gap-1 text-[12px] text-ink-soft">
            <Star aria-hidden className="h-3 w-3 fill-current text-[var(--ws-accent)]" /> {game.rating}<span className="sr-only"> of 5</span>
          </span>
        )}
        {detail && <span className="mt-0.5 block text-[12px] text-ink-soft tabular-nums">{detail}</span>}
      </button>
    </motion.li>
  );
}
