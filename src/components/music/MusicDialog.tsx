import { useEffect, useState } from "react";
import { Check, Music2, Plus, X } from "lucide-react";
import { FIELD, LABEL } from "@/components/trip/formStyles";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { Music } from "@/hooks/useMusic";
import { getRedirectUri } from "@/lib/pkce";
import {
  describeLink,
  disconnectSpotify,
  getMyPlaylists,
  parseSpotifyLink,
  startSpotifySignIn,
} from "@/lib/spotify";
import { isTauriRuntime } from "@/lib/storage";
import type { PinnedMusic } from "@/types/music";

const messageOf = (err: unknown) =>
  err instanceof TypeError
    ? "Couldn’t reach Spotify. Check your connection."
    : err instanceof Error
      ? err.message
      : "Something went wrong.";

function Cover({ image }: { image?: string }) {
  return image ? (
    <img src={image} alt="" loading="lazy" className="h-10 w-10 shrink-0 rounded-md object-cover" />
  ) : (
    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-line/[0.06]">
      <Music2 className="h-4 w-4 text-ink-muted" />
    </span>
  );
}

export function MusicDialog({ music, onClose }: { music: Music; onClose: () => void }) {
  const { pins, connected, clientId } = music;
  const [link, setLink] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [idDraft, setIdDraft] = useState(clientId);
  const [playlists, setPlaylists] = useState<PinnedMusic[] | null>(null);

  useEffect(() => {
    if (!connected) return;
    let closed = false;
    getMyPlaylists().then(
      (list) => !closed && setPlaylists(list),
      (err) => !closed && setMessage(messageOf(err)),
    );
    return () => {
      closed = true;
    };
  }, [connected]);

  async function addLink(e: React.FormEvent) {
    e.preventDefault();
    const uri = parseSpotifyLink(link);
    if (!uri) {
      setMessage("That isn’t a Spotify link. In Spotify, use Share, then Copy link.");
      return;
    }
    setBusy(true);
    setMessage(null);
    try {
      music.pin(await describeLink(uri));
      setLink("");
    } catch (err) {
      setMessage(messageOf(err));
    } finally {
      setBusy(false);
    }
  }

  async function connect(e: React.FormEvent) {
    e.preventDefault();
    const id = idDraft.trim();
    if (!/^[0-9a-f]{32}$/i.test(id)) {
      setMessage("A Client ID is 32 letters and numbers. Copy it from your Spotify app’s settings.");
      return;
    }
    music.setClientId(id);
    try {
      await startSpotifySignIn(id);
    } catch (err) {
      setMessage(messageOf(err));
    }
  }

  const more = (playlists ?? []).filter((p) => !pins.some((x) => x.id === p.id));

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="grid-cols-1 border-line/[0.1] bg-sidebar text-ink sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-lg">Spotify</DialogTitle>
          <DialogDescription className="text-ink-soft">
            Pinned music shows on Home on all your devices.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={(e) => void addLink(e)}>
          <label htmlFor="spotify-link" className={LABEL}>
            Add with a link
          </label>
          <div className="flex gap-2">
            <input
              id="spotify-link"
              value={link}
              onChange={(e) => setLink(e.target.value)}
              placeholder="https://open.spotify.com/playlist/…"
              autoCapitalize="none"
              autoCorrect="off"
              className={FIELD}
            />
            <Button
              type="submit"
              disabled={busy || !link.trim()}
              className="shrink-0 border-transparent bg-[var(--ws-accent)] text-on-accent hover:bg-[var(--ws-accent)] hover:opacity-90"
            >
              Add
            </Button>
          </div>
        </form>

        {message && (
          <p role="status" className="text-[12px] text-ink-soft">
            {message}
          </p>
        )}

        {pins.length > 0 && (
          <ul className="space-y-1">
            {pins.map((item) => (
              <li key={item.id} className="flex items-center gap-3">
                <Cover image={item.image} />
                <span className="min-w-0 flex-1 truncate text-[13px] text-ink">
                  {item.title}
                </span>
                <button
                  type="button"
                  onClick={() => music.unpin(item.id)}
                  aria-label={`Remove ${item.title}`}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-ink-soft hover:bg-line/[0.06] hover:text-ink"
                >
                  <X className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        )}

        {connected ? (
          <section className="space-y-2 border-t border-line/[0.08] pt-4">
            <div className="flex items-center justify-between gap-3">
              <p className="flex items-center gap-1.5 text-[13px] font-medium text-ink">
                <Check className="h-4 w-4 text-good" />
                Connected on this device
              </p>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  setPlaylists(null);
                  void disconnectSpotify();
                }}
                className="text-ink-soft"
              >
                Disconnect
              </Button>
            </div>
            {more.length > 0 && (
              <>
                <p className={LABEL}>Your playlists</p>
                <ul className="max-h-56 space-y-1 overflow-y-auto">
                  {more.map((item) => (
                    <li key={item.id} className="flex items-center gap-3">
                      <Cover image={item.image} />
                      <span className="min-w-0 flex-1 truncate text-[13px] text-ink">
                        {item.title}
                      </span>
                      <button
                        type="button"
                        onClick={() => music.pin(item)}
                        aria-label={`Pin ${item.title}`}
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-ink-soft hover:bg-line/[0.06] hover:text-ink"
                      >
                        <Plus className="h-4 w-4" />
                      </button>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>
        ) : isTauriRuntime() ? (
          <p className="border-t border-line/[0.08] pt-4 text-[12px] text-ink-soft">
            Showing what’s playing works in the browser version of Workstation.
          </p>
        ) : (
          <form
            onSubmit={(e) => void connect(e)}
            className="space-y-2 border-t border-line/[0.08] pt-4"
          >
            <p className="text-[13px] font-medium text-ink">
              See and control what’s playing
            </p>
            <p className="text-[12px] leading-relaxed text-ink-soft">
              Needs Spotify Premium and a free Spotify app of your own.
            </p>
            <details
              open={!clientId}
              className="text-[12px] leading-relaxed text-ink-soft"
            >
              <summary className="cursor-pointer py-0.5 hover:text-ink">
                How to get a Client ID
              </summary>
              <ol className="mt-1 list-decimal space-y-1 pl-4">
                <li>
                  Sign in at{" "}
                  <a
                    href="https://developer.spotify.com/dashboard"
                    target="_blank"
                    rel="noreferrer"
                    className="font-medium text-[var(--ws-accent)] hover:underline"
                  >
                    developer.spotify.com/dashboard
                  </a>{" "}
                  and choose Create app. Any name and description work.
                </li>
                <li>
                  Add this Redirect URI:{" "}
                  <code className="break-all text-ink select-all">
                    {getRedirectUri()}
                  </code>
                </li>
                <li>Tick Web API and save.</li>
                <li>Copy the Client ID here. The client secret isn’t needed.</li>
              </ol>
            </details>
            <div className="flex gap-2">
              <input
                value={idDraft}
                onChange={(e) => setIdDraft(e.target.value)}
                placeholder="Client ID"
                aria-label="Spotify Client ID"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                className={`${FIELD} font-mono`}
              />
              <Button
                type="submit"
                variant="outline"
                disabled={!idDraft.trim()}
                className="shrink-0 border-line/[0.12] bg-line/[0.04]"
              >
                Connect
              </Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
