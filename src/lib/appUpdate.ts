const CHECK_EVERY_MS = 15 * 60_000;
const REST_MS = 60_000;

const worker = () =>
  typeof navigator !== "undefined" && "serviceWorker" in navigator
    ? navigator.serviceWorker
    : undefined;

export function registerServiceWorker(): void {
  if (!import.meta.env.PROD) return;
  const base = import.meta.env.BASE_URL;
  window.addEventListener("load", () => {
    worker()
      ?.register(`${base}sw.js`, { scope: base })
      .catch((err) => console.warn("[app] No offline support:", err));
  });
}

const RELOADED_KEY = "ws_reloaded_at";

/**
 * A section that wasn't opened before an update can no longer be loaded by the
 * old page. Reloading gets the new version, but never twice in a row.
 */
export function reloadWhenOutdated(): void {
  window.addEventListener("vite:preloadError", (event) => {
    if (!navigator.onLine) return;
    const last = Number(sessionStorage.getItem(RELOADED_KEY));
    if (Date.now() - last < REST_MS) return;
    sessionStorage.setItem(RELOADED_KEY, String(Date.now()));
    event.preventDefault();
    window.location.reload();
  });
}

/**
 * Calls back once a newer version has been downloaded and has taken over; the
 * page itself still runs the old one until it's reloaded.
 */
export function watchForUpdates(onReady: () => void): () => void {
  const sw = worker();
  if (!sw) return () => {};
  // The very first visit also gets a worker, which isn't an update
  let hadWorker = Boolean(sw.controller);
  let checkedAt = Date.now();
  const onChange = () => {
    if (hadWorker) onReady();
    hadWorker = true;
  };
  const check = () => {
    if (document.visibilityState !== "visible" || Date.now() - checkedAt < REST_MS) return;
    checkedAt = Date.now();
    void checkForUpdate();
  };
  sw.addEventListener("controllerchange", onChange);
  // An installed app is resumed rather than opened again, so ask on return
  document.addEventListener("visibilitychange", check);
  window.addEventListener("online", check);
  const timer = window.setInterval(check, CHECK_EVERY_MS);
  return () => {
    sw.removeEventListener("controllerchange", onChange);
    document.removeEventListener("visibilitychange", check);
    window.removeEventListener("online", check);
    window.clearInterval(timer);
  };
}

export async function checkForUpdate(): Promise<"latest" | "downloading" | "unavailable"> {
  try {
    const registration = await worker()?.getRegistration();
    if (!registration) return "unavailable";
    await registration.update();
    return registration.installing || registration.waiting ? "downloading" : "latest";
  } catch {
    return "unavailable";
  }
}
