export interface FileChange {
  path: string;
  previous: string | null;
  next: string | null;
}

type Listener = (change: FileChange) => void;

const listeners = new Set<Listener>();
const channel =
  typeof BroadcastChannel === "undefined"
    ? null
    : new BroadcastChannel("workstation-files");

if (channel) {
  channel.onmessage = (e: MessageEvent<FileChange>) => {
    for (const listener of listeners) listener(e.data);
  };
}

/** Hears about files changed by a sync or by another open window. */
export function onFileChange(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** A screen saved this file itself, so only other windows need to know. */
export function announceSave(change: FileChange): void {
  channel?.postMessage(change);
}

/** The file changed underneath every screen, this window's included. */
export function announceExternalChange(change: FileChange): void {
  for (const listener of listeners) listener(change);
  channel?.postMessage(change);
}
