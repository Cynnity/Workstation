import { useEffect, useRef, useState } from "react";
import { ChevronDown, Download, History, Save, Upload } from "lucide-react";
import { useConfirm } from "@/components/ConfirmDialog";
import { Button } from "@/components/ui/button";
import { useBackupStatus } from "@/hooks/useBackupNotices";
import { backUpNow, downloadBackup, listBackups, localCopy, readBackup, restoreBackup } from "@/lib/backupActions";
import { describeName, parseBackup, summarize, type BackupEntry } from "@/lib/backups";
import { readBackupState, updateBackupState } from "@/lib/sync/autoBackup";
import { dateAndTime } from "@/lib/when";

const messageOf = (err: unknown) =>
  typeof err === "string" ? err : err instanceof Error && err.message ? err.message : "That didn’t work. Try again.";

/** Saving, listing and restoring backups, inside Sync and backup. */
export function BackupSettings({
  connected,
  onMessage,
}: {
  /** To Dropbox, or to a folder on this computer */
  connected: boolean;
  onMessage: (message: string | null) => void;
}) {
  const { lastAt, problem } = useBackupStatus();
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  const [entries, setEntries] = useState<BackupEntry[] | null>(null);
  const [shrunk, setShrunk] = useState<string[]>([]);
  const [local, setLocal] = useState<{ at: number; contents: string } | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const confirm = useConfirm();

  useEffect(() => {
    // Fills in the date of the last backup
    void readBackupState().then((state) => {
      setShrunk(state.shrunk ?? []);
      return updateBackupState(state);
    });
    void localCopy().then(setLocal);
  }, []);

  async function run(task: () => Promise<void>) {
    setBusy(true);
    try {
      await task();
    } catch (err) {
      onMessage(messageOf(err));
    } finally {
      setBusy(false);
    }
  }

  const refresh = async () =>
    setEntries((await listBackups()).sort((a, b) => describeName(b.name).at - describeName(a.name).at));

  const toggleList = () => {
    setOpen(!open);
    if (!open && connected) void run(refresh);
  };

  /** Shows what the backup is, then restores it once that's confirmed */
  const restore = (read: () => Promise<string>, settings: boolean) =>
    run(async () => {
      onMessage(null);
      const raw = await read();
      const backup = parseBackup(raw);
      const ok = await confirm({
        title: "Restore this backup?",
        description: `${backup.exportedAt ? `From ${dateAndTime(backup.exportedAt)}. ` : ""}It holds ${summarize(backup)}. This replaces what you have now${connected ? " on all your devices" : ""}. Your current data is saved first, so you can go back.`,
        confirmLabel: "Restore",
      });
      if (!ok) return;
      onMessage("Restoring. Keep the app open…");
      await restoreBackup(raw, { settings });
      onMessage("Restored. Reloading…");
      window.setTimeout(() => window.location.reload(), 900);
    });

  return (
    <div className="space-y-2">
      <div className="text-[11px] font-medium text-ink">Backups</div>
      <p className="text-[12px] text-ink-soft">
        {lastAt ? `Last backup: ${dateAndTime(lastAt)}. ` : "No backup yet. "}
        {connected ? "One is saved to your Dropbox every week." : "Connect Dropbox to have one saved every week."}
      </p>
      {shrunk.length > 0 && (
        <p className="text-[12px] text-ink">
          Much smaller than the week before: {shrunk.join(", ")}. If you didn’t mean to delete that, restore an earlier backup.
        </p>
      )}
      {problem && <p className="text-[12px] text-danger">Last try didn’t work: {problem}</p>}
      <div className="flex flex-wrap gap-2">
        {connected && (
          <Button
            type="button"
            variant="accent"
            size="sm"
            disabled={busy}
            onClick={() =>
              void run(async () => {
                onMessage("Backing up…");
                await backUpNow();
                onMessage("Backup saved to your Dropbox.");
                if (open) await refresh();
              })
            }
          >
            <Save className="h-3.5 w-3.5" />
            Back up now
          </Button>
        )}
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={busy}
          onClick={() =>
            void run(async () => {
              await downloadBackup();
              onMessage("Backup saved to your downloads.");
            })
          }
        >
          <Download className="h-3.5 w-3.5" />
          Save a backup
        </Button>
        <input
          ref={fileRef}
          type="file"
          accept=".json,application/json"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) void restore(() => file.text(), true);
          }}
          className="hidden"
        />
        <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => fileRef.current?.click()}>
          <Upload className="h-3.5 w-3.5" />
          Restore a file
        </Button>
      </div>
      {(connected || local) && (
        <button
          type="button"
          aria-expanded={open}
          onClick={toggleList}
          className="flex min-h-9 items-center gap-1.5 text-[12px] font-medium text-ink-soft hover:text-ink"
        >
          <History className="h-3.5 w-3.5" />
          Restore an earlier one
          <ChevronDown className={`h-3.5 w-3.5 transition-transform ${open ? "rotate-180" : ""}`} />
        </button>
      )}
      {open && (
        <ul className="divide-y divide-line/[0.06] rounded-xl border border-line/[0.08] px-3">
          {local && (
            <BackupRow
              label={`Before a restore, ${dateAndTime(local.at)}`}
              detail="Kept on this device"
              disabled={busy}
              onRestore={() => void restore(async () => local.contents, true)}
            />
          )}
          {entries?.map((entry) => (
            <BackupRow
              key={entry.name}
              label={describeName(entry.name).label}
              disabled={busy}
              onRestore={() => void restore(() => readBackup(entry), false)}
            />
          ))}
          {connected && !entries?.length && !local && (
            <li className="py-3 text-[12px] text-ink-soft">
              {entries ? "No backups yet. The first one is saved after the next sync." : busy ? "Loading…" : "Couldn’t load the list."}
            </li>
          )}
        </ul>
      )}
    </div>
  );
}

function BackupRow({
  label,
  detail,
  disabled,
  onRestore,
}: {
  label: string;
  detail?: string;
  disabled: boolean;
  onRestore: () => void;
}) {
  return (
    <li className="flex items-center justify-between gap-3 py-2">
      <span className="min-w-0 text-[12px] text-ink">
        {label}
        {detail && <span className="block text-[11px] text-ink-muted">{detail}</span>}
      </span>
      <Button type="button" variant="outline" size="sm" disabled={disabled} onClick={onRestore} aria-label={`Restore: ${label}`}>
        Restore
      </Button>
    </li>
  );
}
