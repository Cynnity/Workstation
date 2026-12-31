import {
  PREF_KEYS,
  db,
  getDeviceId,
  getSetting,
  setSetting,
  type PageRecord,
  type SettingRecord,
  type StructuredRecord,
} from "./db";
import type { ActivityEntry, FocusModeConfig } from "@/types/workstation";
import { announceExternalChange, type FileChange } from "./sync/fileEvents";
import { serializeJson } from "./sync/merge";
import { generatePkcePair, getRedirectUri } from "./pkce";
import { SPOTIFY_AUTH_KEY, SPOTIFY_PENDING_KEY } from "./spotify";
import { activityFromLegacy, layoutsFromLegacy } from "./workspaceFiles";

const DROPBOX_KEY = "sync.dropboxConfig";
const DROPBOX_VERIFIER_KEY = "sync.dropboxPkceVerifier";
const TOKEN_URL = "https://api.dropboxapi.com/oauth2/token";

/** Credentials and per-machine paths never belong in a portable backup. */
const DEVICE_ONLY_SETTINGS: ReadonlySet<string> = new Set([
  DROPBOX_KEY,
  DROPBOX_VERIFIER_KEY,
  SPOTIFY_AUTH_KEY,
  SPOTIFY_PENDING_KEY,
  PREF_KEYS.dropboxFolder,
  PREF_KEYS.syncRemoteId,
  PREF_KEYS.lastSyncAt,
  PREF_KEYS.deviceId,
  PREF_KEYS.backupState,
  PREF_KEYS.beforeRestore,
]);

export interface DropboxConfig {
  appKey: string;
  accessToken?: string;
  refreshToken?: string;
  /** Epoch ms when `accessToken` stops working (Dropbox issues ~4h tokens) */
  expiresAt?: number;
  /** Tells one Dropbox account from another */
  accountId?: string;
  connectedAt?: number;
}

export async function getDropboxConfig(): Promise<DropboxConfig> {
  return getSetting<DropboxConfig>(DROPBOX_KEY, { appKey: "" });
}

export async function saveDropboxConfig(cfg: DropboxConfig): Promise<void> {
  await setSetting(DROPBOX_KEY, cfg);
}

interface PendingAuth {
  verifier: string;
  state: string;
}

interface TokenResponse {
  access_token?: string;
  refresh_token?: string;
  expires_in?: number;
  account_id?: string;
}

async function requestToken(
  params: Record<string, string>,
): Promise<TokenResponse | null> {
  const res = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams(params).toString(),
  });
  if (!res.ok) return null;
  return (await res.json()) as TokenResponse;
}

function expiryFrom(token: TokenResponse): number | undefined {
  return token.expires_in ? Date.now() + token.expires_in * 1000 : undefined;
}

/** Starts OAuth 2.0 PKCE redirect flow to Dropbox */
export async function startDropboxPkceAuth(appKey: string): Promise<void> {
  const { verifier, challenge } = await generatePkcePair();
  const pending: PendingAuth = { verifier, state: crypto.randomUUID() };
  await setSetting(DROPBOX_VERIFIER_KEY, pending);
  await saveDropboxConfig({ appKey: appKey.trim() });

  const params = new URLSearchParams({
    response_type: "code",
    client_id: appKey.trim(),
    redirect_uri: getRedirectUri(),
    code_challenge: challenge,
    code_challenge_method: "S256",
    token_access_type: "offline",
    state: pending.state,
  });
  window.location.assign(
    `https://www.dropbox.com/oauth2/authorize?${params.toString()}`,
  );
}

/** Completes OAuth 2.0 PKCE exchange if Dropbox redirected back with `?code=` */
export async function completeDropboxPkceIfPresent(): Promise<boolean> {
  const params = new URLSearchParams(window.location.search);
  const code = params.get("code");
  const state = params.get("state");
  if (!state || (!code && !params.has("error"))) return false;

  // Codes are single-use, so clear the URL before anything can fail or re-run
  window.history.replaceState({}, document.title, import.meta.env.BASE_URL);

  const cfg = await getDropboxConfig();
  const pending = await getSetting<PendingAuth | null>(
    DROPBOX_VERIFIER_KEY,
    null,
  );
  await db.settings.delete(DROPBOX_VERIFIER_KEY);
  if (!code) throw new Error("Dropbox sign-in was cancelled.");
  if (!cfg.appKey || !pending || pending.state !== state) {
    throw new Error("That sign-in was started somewhere else. Try Connect again here.");
  }

  const token = await requestToken({
    code,
    grant_type: "authorization_code",
    client_id: cfg.appKey,
    redirect_uri: getRedirectUri(),
    code_verifier: pending.verifier,
  });
  if (!token?.access_token) {
    throw new Error("Dropbox didn’t accept the sign-in. Check the App key and try again.");
  }

  await saveDropboxConfig({
    ...cfg,
    accessToken: token.access_token,
    refreshToken: token.refresh_token,
    expiresAt: expiryFrom(token),
    accountId: token.account_id,
    connectedAt: Date.now(),
  });
  return true;
}

/** Returns a working access token, refreshing it when it is about to expire. */
export async function getValidAccessToken(): Promise<string | null> {
  const cfg = await getDropboxConfig();
  if (!cfg.accessToken) return null;
  const isFresh = cfg.expiresAt && cfg.expiresAt - Date.now() > 60_000;
  if (isFresh || !cfg.refreshToken) return cfg.accessToken;

  const token = await requestToken({
    grant_type: "refresh_token",
    refresh_token: cfg.refreshToken,
    client_id: cfg.appKey,
  });
  if (!token?.access_token) {
    throw new Error("Dropbox sign-in expired. Disconnect and connect again.");
  }
  await saveDropboxConfig({
    ...cfg,
    accessToken: token.access_token,
    expiresAt: expiryFrom(token),
  });
  return token.access_token;
}

/** Exports the entire Dexie workstation database as a portable JSON backup */
export async function exportFullBackupJson(): Promise<string> {
  const [settings, pages, records] = await Promise.all([
    db.settings.toArray(),
    db.pages.toArray(),
    db.records.toArray(),
  ]);
  return JSON.stringify(
    {
      schema: "my-workstation-backup",
      version: 1,
      exportedAt: new Date().toISOString(),
      settings: settings.filter((s) => !DEVICE_ONLY_SETTINGS.has(s.key)),
      pages,
      records,
    },
    null,
    2,
  );
}

/**
 * Restores a JSON backup exported by Workstation. Files that aren't in the
 * backup stay as they are.
 */
export async function importFullBackupJson(
  rawJson: string,
  /** `settings: false` keeps this device's theme and other preferences */
  options: { settings?: boolean } = {},
): Promise<void> {
  const parsed = JSON.parse(rawJson) as {
    schema?: string;
    settings?: SettingRecord[];
    focusModes?: FocusModeConfig[];
    pages?: PageRecord[];
    records?: StructuredRecord[];
    activityLog?: ActivityEntry[];
  };
  if (parsed.schema !== "my-workstation-backup") {
    throw new Error("Invalid Workstation backup file.");
  }
  // Backups made by older versions may still contain these
  const settings = (parsed.settings ?? []).filter(
    (s) => !DEVICE_ONLY_SETTINGS.has(s.key),
  );
  // Older backups kept layouts and activity outside the data files
  const records = [...(parsed.records ?? [])];
  const addLegacy = (name: string, payload: object) => {
    if (records.some((r) => r.id === `json:${name}`)) return;
    records.push({
      id: `json:${name}`,
      collection: "misc",
      payload: payload as Record<string, unknown>,
      updatedAt: Date.now(),
    });
  };
  if (parsed.focusModes?.length) {
    const seed = settings.find((s) => s.key === "ui.layoutSeedVersion");
    addLegacy("layouts.json", layoutsFromLegacy(parsed.focusModes, Number(seed?.value ?? 0)));
  }
  if (parsed.activityLog?.length) {
    addLegacy("activity.json", activityFromLegacy(parsed.activityLog, await getDeviceId()));
  }
  const changes: FileChange[] = [];
  await db.transaction("rw", [db.settings, db.pages, db.records], async () => {
    const pages = parsed.pages ?? [];
    const [oldPages, oldRecords] = await Promise.all([
      db.pages.bulkGet(pages.map((p) => p.id)),
      db.records.bulkGet(records.map((r) => r.id)),
    ]);
    pages.forEach((page, i) =>
      changes.push({ path: `pages/${page.id}.md`, previous: oldPages[i]?.markdown ?? null, next: page.markdown }),
    );
    records.forEach((record, i) => {
      const old = oldRecords[i];
      if (!record.id.startsWith("json:")) return;
      changes.push({
        path: `data/${record.id.slice("json:".length)}`,
        previous: old ? serializeJson(old.payload) : null,
        next: serializeJson(record.payload),
      });
    });
    if (settings.length && options.settings !== false) await db.settings.bulkPut(settings);
    if (pages.length) await db.pages.bulkPut(pages);
    if (records.length) await db.records.bulkPut(records);
  });
  // Open screens would otherwise save what they still have over the restored data
  for (const change of changes) {
    if (change.previous !== change.next) announceExternalChange(change);
  }
}
