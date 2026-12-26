import { afterEach, expect, it, vi } from "vitest";
import { getRedirectUri } from "./dropbox";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

it("sends Dropbox the registered address from any page", () => {
  vi.stubEnv("BASE_URL", "/Workstation/");
  vi.stubGlobal("window", {
    location: { origin: "https://cynnity.github.io", pathname: "/Workstation/tokens" },
  });
  expect(getRedirectUri()).toBe("https://cynnity.github.io/Workstation/");
});
