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
import { useSyncStatus } from "@/hooks/useSyncStatus";
import { PREF_KEYS, getSetting } from "@/lib/db";
import {
  exportFullBackupJson,
  getDropboxConfig,
  importFullBackupJson,
  saveDropboxConfig,
  startDropboxPkceAuth,
} from "@/lib/dropbox";
import {
  getSavedWeatherCity,
  searchCityCoords,
  setSavedWeatherCity,
} from "@/lib/liveApis";
import { getTodayDateKey } from "@/config/widgets";
import { downloadTextFile } from "@/lib/download";
import { isTauriRuntime } from "@/lib/storage";
import { connectFolder, syncNow } from "@/lib/sync";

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
  const [appKey, setAppKey] = useState("");
  const [connected, setConnected] = useState(false);
  const [dropboxFolder, setDropboxFolder] = useState("");
  const [cityInput, setCityInput] = useState("");
  const [currentCity, setCurrentCity] = useState("Tokyo");
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const importRef = useRef<HTMLInputElement | null>(null);

  const confirm = useConfirm();
  const sync = useSyncStatus();
  const isDesktop = isTauriRuntime();

  useEffect(() => {
    if (!open) return;
    setStatusMsg(null);
    void (async () => {
      const [cfg, folder, loc] = await Promise.all([
        getDropboxConfig(),
        getSetting<string>(PREF_KEYS.dropboxFolder, ""),
        getSavedWeatherCity(),
      ]);
      setAppKey(cfg.appKey);
      setConnected(Boolean(cfg.accessToken));
      setDropboxFolder(folder);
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
      const result = await connectFolder(folder);
      setStatusMsg(
        folder ? `Folder connected. ${result.message}` : "Folder disconnected.",
      );
    } catch (err) {
      setStatusMsg(describeError(err, "That folder can't be used."));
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

  async function handleSyncNow() {
    setStatusMsg(null);
    await syncNow();
  }

  async function handleDisconnectDropbox() {
    await saveDropboxConfig({ appKey });
    setConnected(false);
    await syncNow();
    setStatusMsg("Dropbox disconnected. Your data stays on this device.");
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
            {sync.message}
            {sync.lastSyncAt &&
              ` Last synced ${new Date(sync.lastSyncAt).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}.`}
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
                  disabled={sync.phase === "syncing"}
                  onClick={() => void handleSyncNow()}
                  className="gap-1.5 border-transparent text-[#141414]"
                  style={{ backgroundColor: "var(--ws-accent)" }}
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${sync.phase === "syncing" ? "animate-spin" : ""}`}
                  />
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
                <span className="text-[10px] text-ink-muted">
                  Syncs automatically while the app is open
                </span>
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
                    disabled={sync.phase === "off" || sync.phase === "syncing"}
                    onClick={() => void handleSyncNow()}
                    className="border-white/[0.12] bg-white/[0.04]"
                  >
                    Sync now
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
