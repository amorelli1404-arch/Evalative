import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

const fetchMock = vi.fn();

function failure(message: string, name = "TypeError"): Error {
  const error = new Error(message);
  error.name = name;
  error.stack = `${name}: ${message}\n    at render (https://www.evalative.com/_next/static/chunks/123-abc.js?dpl=dpl_9:1:4567)`;
  return error;
}

/** A page of its own for each test, so nothing counts as sent already. */
async function openPage() {
  vi.resetModules();
  return (await import("./reportError")).reportError;
}

beforeEach(() => {
  fetchMock.mockReset().mockResolvedValue({ ok: true });
  vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "https://api.example.com");
  vi.stubGlobal("fetch", fetchMock);
  vi.stubGlobal("window", {
    location: { pathname: "/dashboard/42-main-street", search: "?view=clients&client=c1", hash: "#ann" },
    navigator: { onLine: true },
    Clerk: { session: { getToken: () => Promise.resolve("session-token") } },
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("reportError", () => {
  test("sends the kind, the page and the place, and nothing the error says or the address holds", async () => {
    const reportError = await openPage();

    reportError(failure("Bad value ann@example.com at https://x.test/_next/static/ann@example.com:1:1"), "section", "clients");
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://api.example.com/error-reports");
    expect(JSON.parse(init.body)).toEqual({ kind: "TypeError", page: "/dashboard", part: "clients", caught_by: "section", place: "chunks/123-abc.js:1:4567" });
    expect(init.body).not.toMatch(/ann|view=|main-street|session-token/);
  });

  test("sends one error once, and leaves out expected failures and other people's scripts", async () => {
    const reportError = await openPage();

    reportError(failure("Not found", "ApiError"), "promise");
    reportError(new Error("Script error."), "window");
    reportError(failure("Broken"), "window");
    reportError(failure("Broken"), "window");
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalled());

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
