import { describe, expect, test } from "vitest";
import { NO_SESSION, readSetupSession, setupDisplay, writeSetupSession } from "./setupSession";

describe("setupDisplay", () => {
  const base = { status: "new" as const, homeCount: 0, isOpen: false, isAccountUnavailable: false };

  test("shows the steps to someone with no home, and only offers them to someone who has one", () => {
    expect(setupDisplay(base)).toBe("steps");
    expect(setupDisplay({ ...base, status: "started" })).toBe("steps");
    expect(setupDisplay({ ...base, homeCount: 1 })).toBe("offer");
    expect(setupDisplay({ ...base, status: "started", homeCount: 1 })).toBe("offer");
  });

  test("stays up once its own home exists, or when reopened", () => {
    expect(setupDisplay({ ...base, status: "started", homeCount: 1, isOpen: true })).toBe("steps");
    // The first step adds the home, before the setup counts as started.
    expect(setupDisplay({ ...base, homeCount: 1, isOpen: true })).toBe("steps");
  });

  test("is gone when finished or dismissed, whatever the tab remembers", () => {
    expect(setupDisplay({ ...base, status: "done", isOpen: true })).toBe("none");
    expect(setupDisplay({ ...base, status: "dismissed" })).toBe("none");
  });

  test("does not take a failed account for an empty one", () => {
    expect(setupDisplay({ ...base, isAccountUnavailable: true })).toBe("offer");
  });
});

describe("the tab's session", () => {
  test("survives a reload and refuses anything but a browser-kept id", () => {
    const data = new Map<string, string>();
    const store = { getItem: (key: string) => data.get(key) ?? null, setItem: (key: string, value: string) => void data.set(key, value) };
    expect(readSetupSession(store, "user_1")).toEqual(NO_SESSION);
    writeSetupSession(store, "user_1", { isOpen: true, homeId: "local-a" });
    expect(readSetupSession(store, "user_1")).toEqual({ isOpen: true, homeId: "local-a" });
    writeSetupSession(store, "user_1", { isOpen: true, homeId: "server-id" });
    expect(readSetupSession(store, "user_1").homeId).toBeNull();
    writeSetupSession(store, "user_1", { isOpen: true, homeId: "local-a" });
    expect(readSetupSession(store, "user_2")).toEqual(NO_SESSION);
  });

  test("tolerates damaged and blocked storage", () => {
    expect(readSetupSession({ getItem: () => "{" }, null)).toEqual(NO_SESSION);
    expect(readSetupSession({ getItem: () => { throw new Error("blocked"); } }, null)).toEqual(NO_SESSION);
    expect(() => writeSetupSession({ setItem: () => { throw new Error("full"); } }, null, NO_SESSION)).not.toThrow();
  });
});
