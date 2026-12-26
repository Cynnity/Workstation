import {
  PREF_KEYS,
  db,
  getSetting,
  setSetting,
  type SettingRecord,
} from "./db";

const DROPBOX_KEY = "sync.dropboxConfig";
const DROPBOX_VERIFIER_KEY = "sync.dropboxPkceVerifier";
const TOKEN_URL = "https://api.dropboxapi.com/oauth2/token";

/** Credentials and per-machine paths never belong in a portable backup. */
const DEVICE_ONLY_SETTINGS: ReadonlySet<string> = new Set([
  DROPBOX_KEY,
  DROPBOX_VERIFIER_KEY,
  PREF_KEYS.dropboxFolder,
]);

export interface DropboxConfig {
  appKey: string;
  accessToken?: string;
  refreshToken?: string;
  /** Epoch ms when `accessToken` stops working (Dropbox issues ~4h tokens) */
  expiresAt?: number;
  connectedAt?: number;
  lastSyncAt?: number;
}

function base64UrlEncode(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function generatePkcePair(): Promise<{
  verifier: string;
  challenge: string;
}> {
  const random = new Uint8Array(32);
  crypto.getRandomValues(random);
  const verifier = base64UrlEncode(random.buffer);
  const data = new TextEncoder().encode(verifier);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return { verifier, challenge: base64UrlEncode(digest) };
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
}

function getRedirectUri(): string {
  return `${window.location.origin}${window.location.pathname}`;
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
  window.history.replaceState({}, document.title, window.location.pathname);

  const cfg = await getDropboxConfig();
  const pending = await getSetting<PendingAuth | null>(
    DROPBOX_VERIFIER_KEY,
    null,
  );
  await db.settings.delete(DROPBOX_VERIFIER_KEY);
  if (!code || !cfg.appKey || !pending || pending.state !== state) return false;

  const token = await requestToken({
    code,
    grant_type: "authorization_code",
    client_id: cfg.appKey,
    redirect_uri: getRedirectUri(),
    code_verifier: pending.verifier,
  });
  if (!token?.access_token) return false;

  await saveDropboxConfig({
    ...cfg,
    accessToken: token.access_token,
    refreshToken: token.refresh_token,
    expiresAt: expiryFrom(token),
    connectedAt: Date.now(),
  });
  return true;
}

/** Returns a working access token, refreshing it when it is about to expire. */
async function getValidAccessToken(): Promise<string | null> {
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

/** Maps a Dexie record id to its file name under `data/` */
export function recordFileName(recordId: string): string {
  return recordId.startsWith("json:") ? recordId.slice(5) : `${recordId}.json`;
}

/** Uploads a single JSON/Markdown file to Dropbox app folder */
export async function uploadDropboxFile(
  path: string,
  contents: string,
  accessToken: string,
): Promise<void> {
  const res = await fetch("https://content.dropboxapi.com/2/files/upload", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/octet-stream",
      "Dropbox-API-Arg": JSON.stringify({
        path: path.startsWith("/") ? path : `/${path}`,
        mode: "overwrite",
        autorename: false,
        mute: true,
      }),
    },
    body: contents,
  });
  if (res.status === 401) {
    throw new Error("Dropbox sign-in expired. Disconnect and connect again.");
  }
  if (!res.ok) {
    throw new Error(`Dropbox upload failed (${res.status})`);
  }
}

/** Exports the entire Dexie workstation database as a portable JSON backup */
export async function exportFullBackupJson(): Promise<string> {
  const [settings, focusModes, pages, records, activityLog] = await Promise.all([
    db.settings.toArray(),
    db.focusModes.toArray(),
    db.pages.toArray(),
    db.records.toArray(),
    db.activityLog.toArray(),
  ]);
  return JSON.stringify(
    {
      schema: "my-workstation-backup",
      version: 1,
      exportedAt: new Date().toISOString(),
      settings: settings.filter((s) => !DEVICE_ONLY_SETTINGS.has(s.key)),
      focusModes,
      pages,
      records,
      activityLog,
    },
    null,
    2,
  );
}

/** Restores a JSON backup exported by Workstation */
export async function importFullBackupJson(rawJson: string): Promise<void> {
  const parsed = JSON.parse(rawJson) as {
    schema?: string;
    settings?: SettingRecord[];
    focusModes?: Parameters<typeof db.focusModes.bulkPut>[0];
    pages?: Parameters<typeof db.pages.bulkPut>[0];
    records?: Parameters<typeof db.records.bulkPut>[0];
    activityLog?: Parameters<typeof db.activityLog.bulkPut>[0];
  };
  if (parsed.schema !== "my-workstation-backup") {
    throw new Error("Invalid Workstation backup file.");
  }
  // Backups made by older versions may still contain these
  const settings = (parsed.settings ?? []).filter(
    (s) => !DEVICE_ONLY_SETTINGS.has(s.key),
  );
  await db.transaction(
    "rw",
    [db.settings, db.focusModes, db.pages, db.records, db.activityLog],
    async () => {
      if (settings.length) await db.settings.bulkPut(settings);
      if (parsed.focusModes?.length) await db.focusModes.bulkPut(parsed.focusModes);
      if (parsed.pages?.length) await db.pages.bulkPut(parsed.pages);
      if (parsed.records?.length) await db.records.bulkPut(parsed.records);
      if (parsed.activityLog?.length) await db.activityLog.bulkPut(parsed.activityLog);
    },
  );
}

/** Syncs all local records & Markdown pages straight to Dropbox when connected */
export async function syncAllToDropbox(): Promise<{
  uploaded: number;
  message: string;
}> {
  const accessToken = await getValidAccessToken();
  if (!accessToken) {
    return {
      uploaded: 0,
      message: "Connect Dropbox with your App Key first to sync online.",
    };
  }

  const startedAt = Date.now();
  const [pages, records] = await Promise.all([
    db.pages.toArray(),
    db.records.toArray(),
  ]);

  let uploaded = 0;
  for (const page of pages) {
    await uploadDropboxFile(`pages/${page.id}.md`, page.markdown, accessToken);
    uploaded += 1;
  }
  for (const rec of records) {
    await uploadDropboxFile(
      `data/${recordFileName(rec.id)}`,
      JSON.stringify(rec.payload, null, 2),
      accessToken,
    );
    uploaded += 1;
  }

  // Keep anything edited while the upload was running queued for next time
  await db.syncQueue.where("createdAt").below(startedAt).delete();
  await saveDropboxConfig({
    ...(await getDropboxConfig()),
    lastSyncAt: Date.now(),
  });
  return {
    uploaded,
    message: `Synced ${uploaded} files to Dropbox.`,
  };
}
