import { afterEach, describe, expect, it, vi } from "vitest";

describe("polyfill grid-lanes", () => {
  afterEach(() => {
    vi.resetModules();
    vi.restoreAllMocks();
  });

  it("ne charge pas le polyfill si le navigateur gère display: grid-lanes", async () => {
    const { chargerPolyfillGridLanes, supportsNativeGridLanes } = await import("./grid-lanes");
    vi.stubGlobal("CSS", { supports: () => true });
    expect(supportsNativeGridLanes()).toBe(true);
    await expect(chargerPolyfillGridLanes()).resolves.toBeUndefined();
    vi.unstubAllGlobals();
  });

  it("charge et initialise le polyfill (une seule fois) sinon", async () => {
    const init = vi.fn();
    vi.doMock("grid-lanes-polyfill", () => ({ init }));
    vi.stubGlobal("CSS", { supports: () => false });
    const { chargerPolyfillGridLanes } = await import("./grid-lanes");
    await chargerPolyfillGridLanes();
    await chargerPolyfillGridLanes();
    expect(init).toHaveBeenCalledTimes(1);
    expect(init).toHaveBeenCalledWith({ force: true });
    vi.unstubAllGlobals();
  });
});
