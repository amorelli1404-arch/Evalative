import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const getToken = vi.fn(async () => "a-session-token");
vi.mock("@clerk/nextjs", () => ({ useAuth: () => ({ getToken, isLoaded: true, isSignedIn: true, userId: "user_1" }) }));

/** What a hook answers on the very first render, which is also what the server sends. */
async function firstRender<T>(isServiceOn: boolean, read: (hooks: typeof import("./hooks")) => T): Promise<T> {
  const [hooks, { AccountServiceContext }] = await Promise.all([import("./hooks"), import("./accountService")]);
  let seen: T | undefined;
  const Probe = () => {
    seen = read(hooks);
    return null;
  };
  renderToString(createElement(AccountServiceContext.Provider, { value: isServiceOn }, createElement(Probe)));
  return seen as T;
}

const NOT_SWITCHED_ON = "Live property data is not switched on yet.";

describe("requests to the account service", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "https://api.example.test");
    getToken.mockClear();
  });
  afterEach(() => vi.unstubAllEnvs());

  it("waits for an answer where the service is used", async () => {
    const { properties, error, isLoading } = await firstRender(true, (hooks) => hooks.useProperties());
    expect({ properties, error, isLoading }).toEqual({ properties: undefined, error: undefined, isLoading: true });
  });

  it("says at once that the service is not switched on for a page that does not use it, signed in or not", async () => {
    const lists = await firstRender(false, (hooks) => [hooks.useProperties(), hooks.usePortfolio(), hooks.useAlerts(), hooks.useNotifications()]);
    for (const { error, isLoading } of lists) {
      expect((error as Error).message).toBe(NOT_SWITCHED_ON);
      expect(isLoading).toBe(false);
    }
  });

  it("says the same without an address for the service", async () => {
    vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "");
    const { error, isLoading } = await firstRender(true, (hooks) => hooks.useProperties());
    expect((error as Error).message).toBe(NOT_SWITCHED_ON);
    expect(isLoading).toBe(false);
  });

  it("has nothing to say about a property nobody asked for", async () => {
    const { error, isLoading } = await firstRender(false, (hooks) => hooks.useProperty(undefined));
    expect({ error, isLoading }).toEqual({ error: undefined, isLoading: false });
  });

  it("never hands out a token to a page that does not use the service", async () => {
    const { useAccountService } = await import("./accountService");
    const service = await firstRender(false, () => useAccountService());
    await expect(service.getToken()).rejects.toThrow(NOT_SWITCHED_ON);
    expect(getToken).not.toHaveBeenCalled();
  });
});
