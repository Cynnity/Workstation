import { db, getSetting, setSetting } from "./db";

const DROPBOX_KEY = "sync.dropboxConfig";
const DROPBOX_VERIFIER_KEY = "sync.dropboxPkceVerifier";

export interface DropboxConfig {
  appKey: string;
  accessToken?: string;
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

/** Starts OAuth 2.0 PKCE redirect flow to Dropbox */
export async function startDropboxPkceAuth(appKey: string): Promise<void> {
  const { verifier, challenge } = await generatePkcePair();
  await setSetting(DROPBOX_VERIFIER_KEY, verifier);
  await saveDropboxConfig({ appKey: appKey.trim() });

  const redirectUri = `${window.location.origin}${window.location.pathname}`;
  const url =
    `https://www.dropbox.com/oauth2/authorize?response_type=code` +
    `&client_id=${encodeURIComponent(appKey.trim())}` +
    `&redirect_uri=${encodeURIComponent(redirectUri)}` +
    `&code_challenge=${encodeURIComponent(challenge)}` +
    `&code_challenge_method=S256` +
    `&token_access_type=offline`;

  window.location.assign(url);
}

/** Completes OAuth 2.0 PKCE exchange if `?code=` is present in URL */
export async function completeDropboxPkceIfPresent(): Promise<boolean> {
  if (typeof window === "undefined") return false;
  const params = new URLSearchParams(window.location.search);
  const code = params.get("code");
  if (!code) return false;

  const cfg = await getDropboxConfig();
  const verifier = await getSetting<string | null>(DROPBOX_VERIFIER_KEY, null);
  if (!cfg.appKey || !verifier) return false;

  const redirectUri = `${window.location.origin}${window.location.pathname}`;
  const body = new URLSearchParams({
    code,
    grant_type: "authorization_code",
    client_id: cfg.appKey,
    redirect_uri: redirectUri,
    code_verifier: verifier,
  });

  const res = await fetch("https://api.dropboxapi.com/oauth2/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: body.toString(),
  });
  if (!res.ok) return false;

  const tokenData = (await res.json()) as { access_token?: string };
  if (!tokenData.access_token) return false;

  await saveDropboxConfig({
    ...cfg,
    accessToken: tokenData.access_token,
    connectedAt: Date.now(),
  });

  // Clean URL query param cleanly
  window.history.replaceState({}, document.title, window.location.pathname);
  return true;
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
      settings,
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
    settings?: Parameters<typeof db.settings.bulkPut>[0];
    focusModes?: Parameters<typeof db.focusModes.bulkPut>[0];
    pages?: Parameters<typeof db.pages.bulkPut>[0];
    records?: Parameters<typeof db.records.bulkPut>[0];
    activityLog?: Parameters<typeof db.activityLog.bulkPut>[0];
  };
  if (parsed.schema !== "my-workstation-backup") {
    throw new Error("Invalid Workstation backup file.");
  }
  await db.transaction(
    "rw",
    [db.settings, db.focusModes, db.pages, db.records, db.activityLog],
    async () => {
      if (parsed.settings?.length) await db.settings.bulkPut(parsed.settings);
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
  const cfg = await getDropboxConfig();
  if (!cfg.accessToken) {
    return {
      uploaded: 0,
      message: "Connect Dropbox with your App Key first to sync online.",
    };
  }

  const [pages, records] = await Promise.all([
    db.pages.toArray(),
    db.records.toArray(),
  ]);

  let uploaded = 0;
  for (const page of pages) {
    await uploadDropboxFile(`pages/${page.id}.md`, page.markdown, cfg.accessToken);
    uploaded += 1;
  }
  for (const rec of records) {
    const fileName = rec.id.startsWith("json:") ? rec.id.slice(5) : `${rec.id}.json`;
    await uploadDropboxFile(
      `data/${fileName}`,
      JSON.stringify(rec.payload, null, 2),
      cfg.accessToken,
    );
    uploaded += 1;
  }

  await db.syncQueue.clear();
  await saveDropboxConfig({ ...cfg, lastSyncAt: Date.now() });
  return {
    uploaded,
    message: `Synced ${uploaded} files to Dropbox.`,
  };
}
