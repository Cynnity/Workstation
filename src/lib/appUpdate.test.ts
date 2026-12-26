import { afterEach, expect, it, vi } from "vitest";
import { watchForUpdates } from "./appUpdate";

afterEach(() => vi.unstubAllGlobals());

function setUp(controller: object | null) {
  const sw = Object.assign(new EventTarget(), {
    controller,
    getRegistration: vi.fn(async () => ({ update: vi.fn(async () => {}) })),
  });
  vi.stubGlobal("navigator", { serviceWorker: sw });
  vi.stubGlobal("document", Object.assign(new EventTarget(), { visibilityState: "visible" }));
  vi.stubGlobal("window", Object.assign(new EventTarget(), { setInterval: () => 1, clearInterval: () => {} }));
  return sw;
}

it("reports a new version, but not the first install", () => {
  const ready = vi.fn();
  const first = setUp(null);
  const stop = watchForUpdates(ready);
  first.dispatchEvent(new Event("controllerchange"));
  expect(ready).not.toHaveBeenCalled();
  first.dispatchEvent(new Event("controllerchange"));
  expect(ready).toHaveBeenCalledTimes(1);
  stop();
  first.dispatchEvent(new Event("controllerchange"));
  expect(ready).toHaveBeenCalledTimes(1);
});

it("asks for updates when the app comes back, at most once a minute", () => {
  const sw = setUp({});
  vi.useFakeTimers();
  watchForUpdates(() => {});
  document.dispatchEvent(new Event("visibilitychange"));
  expect(sw.getRegistration).not.toHaveBeenCalled();
  vi.advanceTimersByTime(61_000);
  document.dispatchEvent(new Event("visibilitychange"));
  document.dispatchEvent(new Event("visibilitychange"));
  expect(sw.getRegistration).toHaveBeenCalledTimes(1);
  vi.useRealTimers();
});
