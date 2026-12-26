import { useSyncExternalStore } from "react";
import { syncStatusStore, type SyncStatus } from "@/lib/sync";

export function useSyncStatus(): SyncStatus {
  return useSyncExternalStore(syncStatusStore.subscribe, syncStatusStore.get);
}
