import { useEffect, useSyncExternalStore } from "react";
import { useToast } from "@/components/ToastProvider";
import { downloadBackup } from "@/lib/backupActions";
import { reminderDue } from "@/lib/backups";
import { backupStatusStore, readBackupState, updateBackupState } from "@/lib/sync/autoBackup";
import { findRemote } from "@/lib/sync/remote";

export const useBackupStatus = () =>
  useSyncExternalStore(backupStatusStore.subscribe, backupStatusStore.get);

const TWO_WEEKS = 14 * 86_400_000;

/** Speaks up when a backup looks wrong, keeps failing, or has to be made by hand. */
export function useBackupNotices(ready: boolean, onOpenBackups: () => void): void {
  const { show } = useToast();
  const { shrunk, problem } = useBackupStatus();
  const lost = shrunk.join(", ");

  useEffect(() => {
    if (!lost) return;
    show({
      key: "backup",
      message: "Much smaller than last week",
      detail: `${lost}. No old backups were removed. If you didn’t mean to delete that, restore an older one.`,
      action: { label: "See backups", run: onOpenBackups },
    });
  }, [lost, show, onOpenBackups]);

  useEffect(() => {
    if (!problem) return;
    void readBackupState().then(({ savedAt }) => {
      if (savedAt && Date.now() - savedAt < TWO_WEEKS) return;
      show({
        key: "backup",
        message: "Your weekly backup isn’t working",
        detail: problem,
        action: { label: "See backups", run: onOpenBackups },
      });
    });
  }, [problem, show, onOpenBackups]);

  useEffect(() => {
    if (!ready) return;
    void (async () => {
      // Without Dropbox nothing is backed up by itself
      if (await findRemote()) return;
      const { since, savedAt, remindedAt } = await readBackupState();
      const now = Date.now();
      if (!since) return updateBackupState({ since: now });
      if (!reminderDue({ since, savedAt, remindedAt }, now)) return;
      await updateBackupState({ remindedAt: now });
      show({
        key: "backup",
        message: "Time to save a backup",
        detail: "It’s been a month. A copy keeps your data safe if something happens to this device.",
        action: { label: "Save one", run: () => void downloadBackup() },
      });
    })();
  }, [ready, show]);
}
