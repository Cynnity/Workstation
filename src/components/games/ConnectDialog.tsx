import { useState } from "react";
import { Loader2, Search } from "lucide-react";
import { ACCENT_BUTTON } from "@/components/hub/parts";
import { FIELD } from "@/components/trip/formStyles";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DeadlockError, findPlayers, type FoundPlayer } from "@/lib/deadlock";
import type { DeadlockPlayer } from "@/types/games";

export function ConnectDialog({
  player,
  onConnect,
  onClose,
}: {
  player: DeadlockPlayer | null;
  onConnect: (player: DeadlockPlayer | null) => void;
  onClose: () => void;
}) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [found, setFound] = useState<FoundPlayer[] | null>(null);
  const [error, setError] = useState("");

  async function search(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim() || busy) return;
    setBusy(true);
    setError("");
    try {
      setFound(await findPlayers(text));
    } catch (err) {
      setFound(null);
      setError(err instanceof DeadlockError ? err.message : "Couldn’t reach the stats service. Check your connection.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="grid-cols-1 border-line/[0.1] bg-sidebar text-ink sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-lg">Connect Deadlock</DialogTitle>
          <DialogDescription className="text-ink-soft">
            Enter your Steam name, or paste your Statlocker or Steam profile link. No password needed.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={(e) => void search(e)} className="flex gap-2">
          <input
            type="search"
            value={text}
            onChange={(e) => setText(e.target.value)}
            aria-label="Steam name or profile link"
            placeholder="Steam name or link"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            className={FIELD}
          />
          <Button type="submit" size="lg" disabled={!text.trim() || busy} className={ACCENT_BUTTON}>
            {busy ? <Loader2 className="animate-spin" /> : <Search />} Find
          </Button>
        </form>
        {error && <p role="alert" className="text-[12.5px] text-warn">{error}</p>}
        {found && (
          found.length === 0 ? (
            <p role="status" className="text-[13px] text-ink-soft">
              No player with that name. Your Statlocker profile link always works.
            </p>
          ) : (
            <ul className="max-h-80 space-y-1 overflow-y-auto">
              {found.map((p) => (
                <li key={p.id}>
                  <button
                    type="button"
                    onClick={() => {
                      onConnect({ id: p.id, name: p.name, avatar: p.avatar });
                      onClose();
                    }}
                    className="flex min-h-13 w-full items-center gap-3 rounded-xl px-2 py-1.5 text-left hover:bg-line/[0.06]"
                  >
                    {p.avatar ? (
                      <img src={p.avatar} alt="" className="h-10 w-10 shrink-0 rounded-lg" />
                    ) : (
                      <span className="h-10 w-10 shrink-0 rounded-lg bg-line/[0.08]" />
                    )}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13.5px] font-medium text-ink">{p.name}</span>
                      <span className="block text-[12px] text-ink-soft">
                        {p.recent > 0 ? `${p.recent} matches in the last 30 days` : "No recent matches"}
                      </span>
                    </span>
                    <span className="shrink-0 text-[12px] font-medium text-[var(--ws-accent)]">That’s me</span>
                  </button>
                </li>
              ))}
            </ul>
          )
        )}
        {player && (
          <Button type="button" variant="ghost" className="justify-self-start text-ink-soft" onClick={() => { onConnect(null); onClose(); }}>
            Disconnect {player.name}
          </Button>
        )}
      </DialogContent>
    </Dialog>
  );
}
