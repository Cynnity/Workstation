import { useEffect, useRef, useState } from "react";
import {
  Cloud,
  Database,
  Download,
  FolderSync,
  MapPin,
  RefreshCw,
  Upload,
} from "lucide-react";
import { useConfirm } from "@/components/ConfirmDialog";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Separator } from "@/components/ui/separator";
import { PREF_KEYS, db, getSetting, setSetting } from "@/lib/db";
import {
  exportFullBackupJson,
  getDropboxConfig,
  importFullBackupJson,
  saveDropboxConfig,
  startDropboxPkceAuth,
  syncAllToDropbox,
} from "@/lib/dropbox";
import {
  getSavedWeatherCity,
  searchCityCoords,
  setSavedWeatherCity,
} from "@/lib/liveApis";
import { getTodayDateKey } from "@/config/widgets";
import { downloadTextFile } from "@/lib/download";
import { adoptDesktopFolder, storage } from "@/lib/storage";

interface SyncSettingsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onWeatherCityChanged?: () => void;
}

/** Rust commands reject with a plain string rather than an Error */
function describeError(err: unknown, fallback: string): string {
  if (typeof err === "string" && err) return err;
  return err instanceof Error && err.message ? err.message : fallback;
}

export function SyncSettingsDialog({
  open,
  onOpenChange,
  onWeatherCityChanged,
}: SyncSettingsDialogProps) {
  const [queueCount, setQueueCount] = useState(0);
  const [appKey, setAppKey] = useState("");
  const [connected, setConnected] = useState(false);
  const [lastSyncAt, setLastSyncAt] = useState<number | null>(null);
  const [dropboxFolder, setDropboxFolder] = useState("");
  const [cityInput, setCityInput] = useState("");
  const [currentCity, setCurrentCity] = useState("Tokyo");
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const importRef = useRef<HTMLInputElement | null>(null);

  const confirm = useConfirm();
  const envStatus = storage.getStatus();
  const isDesktop = envStatus.environment === "tauri";

  useEffect(() => {
    if (!open) return;
    setStatusMsg(null);
    void (async () => {
      const [cfg, folder, qCount, loc] = await Promise.all([
        getDropboxConfig(),
        getSetting<string>(PREF_KEYS.dropboxFolder, ""),
        db.syncQueue.count(),
        getSavedWeatherCity(),
      ]);
      setAppKey(cfg.appKey);
      setConnected(Boolean(cfg.accessToken));
      setLastSyncAt(cfg.lastSyncAt ?? null);
      setDropboxFolder(folder);
      setQueueCount(qCount);
      setCurrentCity(loc.city);
    })();
  }, [open]);

  async function handleExport() {
    try {
      downloadTextFile(
        `workstation-backup-${getTodayDateKey()}.json`,
        await exportFullBackupJson(),
        "application/json",
      );
      setStatusMsg("Backup JSON downloaded.");
    } catch (err) {
      setStatusMsg(describeError(err, "Export failed."));
    }
  }

  function reloadSoon() {
    window.setTimeout(() => window.location.reload(), 900);
  }

  async function handleImportFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const ok = await confirm({
      title: "Restore this backup?",
      description: `“${file.name}” replaces matching data on this device. Export a backup first if you might want the current version back.`,
      confirmLabel: "Restore",
    });
    if (!ok) return;

    setBusy(true);
    try {
      await importFullBackupJson(await file.text());
      // On desktop the folder is read first, so it needs the restored files too
      if (isDesktop && (await getSetting<string>(PREF_KEYS.dropboxFolder, ""))) {
        await storage.syncNow();
      }
      setStatusMsg("Backup imported! Reloading workspace…");
      reloadSoon();
    } catch (err) {
      setStatusMsg(describeError(err, "Invalid backup file."));
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveFolder() {
    const folder = dropboxFolder.trim();
    setBusy(true);
    try {
      const { added, kept } = folder
        ? await adoptDesktopFolder(folder)
        : { added: 0, kept: 0 };
      await setSetting(PREF_KEYS.dropboxFolder, folder);
      setStatusMsg(
        folder
          ? `Folder connected: ${added} files copied in, ${kept} existing files kept. Reloading…`
          : "Folder disconnected. Reloading…",
      );
      reloadSoon();
    } catch (err) {
      setStatusMsg(describeError(err, "That folder can't be used."));
    } finally {
      setBusy(false);
    }
  }

  async function handleMirrorNow() {
    setBusy(true);
    try {
      setStatusMsg((await storage.syncNow()).message);
      setQueueCount(await db.syncQueue.count());
    } catch (err) {
      setStatusMsg(describeError(err, "Mirroring failed."));
    } finally {
      setBusy(false);
    }
  }

  async function handleDropboxConnect() {
    if (!appKey.trim()) {
      setStatusMsg("Enter your Dropbox App Key first.");
      return;
    }
    try {
      await startDropboxPkceAuth(appKey.trim());
    } catch (err) {
      setStatusMsg(describeError(err, "Couldn't start the Dropbox sign-in."));
    }
  }

  async function handleDropboxSync() {
    setBusy(true);
    try {
      const res = await syncAllToDropbox();
      setStatusMsg(res.message);
      setQueueCount(await db.syncQueue.count());
      if (res.uploaded > 0) setLastSyncAt(Date.now());
    } catch (err) {
      setStatusMsg(describeError(err, "Sync failed."));
    } finally {
      setBusy(false);
    }
  }

  async function handleDisconnectDropbox() {
    await saveDropboxConfig({ appKey });
    setConnected(false);
    setStatusMsg("Disconnected Dropbox token.");
  }

  async function handleSetCity(e: React.FormEvent) {
    e.preventDefault();
    if (!cityInput.trim()) return;
    setBusy(true);
    try {
      const found = await searchCityCoords(cityInput);
      if (!found) {
        setStatusMsg(`Couldn't find "${cityInput}".`);
      } else {
        await setSavedWeatherCity(found);
        setCurrentCity(found.city);
        setCityInput("");
        setStatusMsg(`Weather location set to ${found.city}.`);
        onWeatherCityChanged?.();
      }
    } catch {
      setStatusMsg("Weather search unavailable offline.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="border-white/[0.1] bg-sidebar text-[#ececea] sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-lg">
            <Database
              className="h-4 w-4"
              style={{ color: "var(--ws-accent)" }}
            />
            Sync, APIs &amp; Data Hub
          </DialogTitle>
          <DialogDescription className="text-[#a1a19e]">
            {envStatus.adapterName} · {queueCount} queued local{" "}
            {queueCount === 1 ? "change" : "changes"}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 text-[12px]">
          {/* Weather City */}
          <form onSubmit={(e) => void handleSetCity(e)} className="space-y-1.5">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#ececea]">
              <MapPin
                className="h-3.5 w-3.5"
                style={{ color: "var(--ws-accent)" }}
              />
              Live Weather City (Open-Meteo):{" "}
              <span className="text-[#a1a19e]">{currentCity}</span>
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={cityInput}
                onChange={(e) => setCityInput(e.target.value)}
                placeholder="Search city (e.g. New York, Kyoto, London)…"
                aria-label="Weather city"
                className="min-w-0 flex-1 rounded-lg border border-white/[0.1] bg-canvas px-2.5 py-1.5 text-[12px] text-[#ececea] outline-none"
              />
              <Button
                type="submit"
                size="sm"
                variant="outline"
                disabled={busy}
                className="border-white/[0.12] bg-white/[0.04]"
              >
                Set
              </Button>
            </div>
          </form>

          <Separator className="bg-white/[0.08]" />

          {/* Portable Backup Export / Import */}
          <div className="space-y-2">
            <div className="text-[11px] font-medium text-[#ececea]">
              Portable Local Backup
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void handleExport()}
                className="gap-1.5 border-white/[0.12] bg-white/[0.04]"
              >
                <Download className="h-3.5 w-3.5" />
                Export Backup (.json)
              </Button>
              <input
                ref={importRef}
                type="file"
                accept=".json,application/json"
                onChange={(e) => void handleImportFile(e)}
                className="hidden"
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={busy}
                onClick={() => importRef.current?.click()}
                className="gap-1.5 border-white/[0.12] bg-white/[0.04]"
              >
                <Upload className="h-3.5 w-3.5" />
                Restore Backup
              </Button>
            </div>
          </div>

          <Separator className="bg-white/[0.08]" />

          {/* Dropbox OAuth 2.0 PKCE */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#ececea]">
                <Cloud className="h-3.5 w-3.5 text-[#5fa8c9]" />
                Dropbox API (OAuth 2.0 PKCE)
              </div>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] ${
                  connected
                    ? "bg-emerald-500/15 text-emerald-400"
                    : "bg-white/[0.06] text-[#a1a19e]"
                }`}
              >
                {connected ? "Connected" : "Optional"}
              </span>
            </div>

            {!connected ? (
              <div className="flex gap-2">
                <input
                  type="text"
                  value={appKey}
                  onChange={(e) => setAppKey(e.target.value)}
                  placeholder="Dropbox App Key"
                  aria-label="Dropbox App Key"
                  className="min-w-0 flex-1 rounded-lg border border-white/[0.1] bg-canvas px-2.5 py-1.5 font-mono text-[11px] text-[#ececea] outline-none"
                />
                <Button
                  type="button"
                  size="sm"
                  onClick={() => void handleDropboxConnect()}
                  className="border-transparent text-[#141414]"
                  style={{ backgroundColor: "var(--ws-accent)" }}
                >
                  Connect
                </Button>
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  disabled={busy}
                  onClick={() => void handleDropboxSync()}
                  className="gap-1.5 border-transparent text-[#141414]"
                  style={{ backgroundColor: "var(--ws-accent)" }}
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${busy ? "animate-spin" : ""}`} />
                  Sync Now
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => void handleDisconnectDropbox()}
                  className="text-[#a1a19e]"
                >
                  Disconnect
                </Button>
                {lastSyncAt && (
                  <span className="text-[10px] text-ink-muted">
                    Last: {new Date(lastSyncAt).toLocaleTimeString()}
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Tauri Local Dropbox Folder */}
          {isDesktop && (
            <>
              <Separator className="bg-white/[0.08]" />
              <div className="space-y-1.5">
                <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#ececea]">
                  <FolderSync className="h-3.5 w-3.5 text-[#a1a19e]" />
                  Local Dropbox Folder (Tauri Rust FS)
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={dropboxFolder}
                    onChange={(e) => setDropboxFolder(e.target.value)}
                    placeholder="C:\Users\you\Dropbox\Workstation"
                    aria-label="Local Dropbox folder path"
                    className="min-w-0 flex-1 rounded-lg border border-white/[0.1] bg-canvas px-2.5 py-1.5 font-mono text-[11px] text-[#ececea] outline-none"
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={busy}
                    onClick={() => void handleSaveFolder()}
                    className="border-white/[0.12] bg-white/[0.04]"
                  >
                    Save
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={busy}
                    onClick={() => void handleMirrorNow()}
                    className="border-white/[0.12] bg-white/[0.04]"
                  >
                    Mirror now
                  </Button>
                </div>
              </div>
            </>
          )}

          {statusMsg && (
            <div
              role="status"
              className="rounded-lg border border-white/[0.09] bg-canvas px-3 py-2 text-[11px] text-[#ececea]"
            >
              {statusMsg}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
