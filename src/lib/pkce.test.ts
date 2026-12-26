import { afterEach, expect, it, vi } from "vitest";
import { getRedirectUri } from "./pkce";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

it("returns to the registered address from any page", () => {
  vi.stubEnv("BASE_URL", "/Workstation/");
  vi.stubGlobal("window", {
    location: { origin: "https://cynnity.github.io", pathname: "/Workstation/tokens" },
  });
  expect(getRedirectUri()).toBe("https://cynnity.github.io/Workstation/");
});
