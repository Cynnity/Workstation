import { useCallback, useState, useSyncExternalStore } from "react";
import { useToast } from "@/components/ToastProvider";
import { usePersistedState } from "@/hooks/usePersistedState";
import { spotifyConnection, startPlaying } from "@/lib/spotify";
import type { MusicState, PinnedMusic } from "@/types/music";

/** Pinned playlists (synced) and what the in-app player is showing. */
export function useMusic() {
  const { state, settled, update } = usePersistedState<MusicState>({
    fileName: "music.json",
    createInitial: () => ({ version: 1, updatedAt: 0, pins: [] }),
    isValid: (s) => s.version === 1 && Array.isArray(s.pins),
  });
  const { show: toast } = useToast();
  const connected = useSyncExternalStore(
    spotifyConnection.subscribe,
    spotifyConnection.get,
  );
  const [docked, setDocked] = useState<PinnedMusic | null>(null);

  const play = useCallback(
    async (music: PinnedMusic) => {
      if (connected) {
        try {
          if (await startPlaying(music.id)) {
            setDocked(null);
            return;
          }
        } catch (err) {
          toast({
            key: "spotify",
            message: "Playing it here instead",
            detail: err instanceof Error ? err.message : undefined,
            durationMs: 6_000,
          });
        }
      }
      setDocked(music);
    },
    [connected, toast],
  );

  const pin = useCallback(
    (music: PinnedMusic) =>
      update((prev) =>
        prev.pins.some((p) => p.id === music.id)
          ? prev
          : { ...prev, pins: [...prev.pins, music] },
      ),
    [update],
  );
  const unpin = useCallback(
    (id: string) =>
      update((prev) => ({ ...prev, pins: prev.pins.filter((p) => p.id !== id) })),
    [update],
  );
  const setClientId = useCallback(
    (clientId: string) => update((prev) => ({ ...prev, clientId })),
    [update],
  );

  return {
    pins: state.pins,
    clientId: state.clientId ?? "",
    settled,
    connected,
    docked,
    closeDock: () => setDocked(null),
    play,
    pin,
    unpin,
    setClientId,
  };
}

export type Music = ReturnType<typeof useMusic>;
