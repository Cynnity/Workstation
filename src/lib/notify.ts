import { isTauriRuntime } from "@/lib/storage";

/** Must be called from a click: browsers ignore the request otherwise. */
export async function requestNotifications(): Promise<boolean> {
  try {
    if (isTauriRuntime()) {
      const plugin = await import("@tauri-apps/plugin-notification");
      return (
        (await plugin.isPermissionGranted()) ||
        (await plugin.requestPermission()) === "granted"
      );
    }
    if (!("Notification" in window)) return false;
    return (await Notification.requestPermission()) === "granted";
  } catch (err) {
    console.warn("[reminders] Notifications are unavailable:", err);
    return false;
  }
}

/** Best effort: the in-app message is shown either way. */
export async function notify(title: string, body: string): Promise<void> {
  try {
    if (isTauriRuntime()) {
      const plugin = await import("@tauri-apps/plugin-notification");
      if (await plugin.isPermissionGranted()) {
        plugin.sendNotification({ title, body });
      }
      return;
    }
    if (!("Notification" in window) || Notification.permission !== "granted") {
      return;
    }
    // Phones only allow notifications through the service worker
    const worker = await navigator.serviceWorker?.getRegistration();
    if (worker) await worker.showNotification(title, { body });
    else new Notification(title, { body });
  } catch (err) {
    console.warn("[reminders] Notification failed:", err);
  }
}
