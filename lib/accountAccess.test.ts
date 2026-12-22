import { describe, expect, test } from "vitest";
import { accountMessage, accountStatus, isNotSwitchedOn, type AccountStatus } from "./accountAccess";
import { API_NOT_CONFIGURED_MESSAGE, ApiError } from "./api/client";

const NOTHING = { propertiesError: undefined, propertyCount: null, portfolioError: undefined, hasPortfolio: false };
const NOT_CONFIGURED = new Error(API_NOT_CONFIGURED_MESSAGE);
const UNREACHABLE = new TypeError("Failed to fetch");
const NO_SESSION = new ApiError(401, "Your session has ended. Sign in again.");

describe("accountStatus", () => {
  test("says nothing while loading and once everything has loaded", () => {
    expect(accountStatus(NOTHING)).toBe("ready");
    expect(accountStatus({ ...NOTHING, propertyCount: 2, hasPortfolio: true })).toBe("ready");
  });

  test("tells a service that is not switched on from a request that failed", () => {
    expect(accountStatus({ ...NOTHING, propertiesError: NOT_CONFIGURED, portfolioError: NOT_CONFIGURED })).toBe("notSwitchedOn");
    expect(accountStatus({ ...NOTHING, propertiesError: UNREACHABLE })).toBe("failed");
    expect(accountStatus({ ...NOTHING, propertiesError: new ApiError(500, "The property service had a problem.") })).toBe("failed");
  });

  test("tells an ended session from both", () => {
    expect(accountStatus({ ...NOTHING, propertiesError: NO_SESSION })).toBe("signedOut");
    expect(accountStatus({ ...NOTHING, propertiesError: new ApiError(403, "Your session could not be confirmed.") })).toBe("signedOut");
  });

  test("keeps earlier data and marks it old when a refresh fails", () => {
    expect(accountStatus({ ...NOTHING, propertyCount: 2, propertiesError: UNREACHABLE })).toBe("outdated");
    expect(accountStatus({ ...NOTHING, propertyCount: 2, hasPortfolio: true, portfolioError: UNREACHABLE })).toBe("outdated");
  });

  test("says when only the values are missing, but not for an account with no properties", () => {
    expect(accountStatus({ ...NOTHING, propertyCount: 2, portfolioError: UNREACHABLE })).toBe("partial");
    expect(accountStatus({ ...NOTHING, propertyCount: 0, portfolioError: UNREACHABLE })).toBe("ready");
  });
});

describe("accountMessage", () => {
  test("offers no retry, and no word of failure, when the service is not switched on", () => {
    const message = accountMessage("notSwitchedOn", NOT_CONFIGURED);
    expect(message?.canRetry).toBe(false);
    expect(`${message?.title} ${message?.detail}`).not.toMatch(/could not|failed|try again|error/i);
    expect(message?.detail).toContain("this browser");
    expect(message?.detail).toContain("sample analysis");
  });

  test("a real failure says why, what still works, and can be tried again", () => {
    const message = accountMessage("failed", UNREACHABLE);
    expect(message?.canRetry).toBe(true);
    expect(message?.detail).toContain("could not be reached");
    expect(message?.detail).toContain("still work");
  });

  test("an ended session asks the user to sign in again", () => {
    expect(accountMessage("signedOut", NO_SESSION)?.detail).toContain("Sign in again.");
  });

  test("never shows a raw error message", () => {
    const statuses: AccountStatus[] = ["outdated", "partial", "signedOut", "failed"];
    for (const status of statuses) expect(accountMessage(status, new Error("ECONNREFUSED 10.0.0.1"))?.detail).not.toContain("ECONNREFUSED");
    expect(accountMessage("ready", undefined)).toBeNull();
  });
});

test("isNotSwitchedOn only recognizes the missing service address", () => {
  expect(isNotSwitchedOn(NOT_CONFIGURED)).toBe(true);
  expect(isNotSwitchedOn(UNREACHABLE)).toBe(false);
  expect(isNotSwitchedOn(undefined)).toBe(false);
});
