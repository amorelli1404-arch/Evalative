/**
 * lib/accountAccess.ts
 *
 * What a page may say when the properties saved to the user's account are
 * missing. A service that is not switched on is not a failure: no request was
 * made and asking again cannot help. An ended session and a request that did
 * fail each have a way forward, and a failed refresh leaves the earlier list
 * on screen, which then has to say that it is old.
 */

import { API_NOT_CONFIGURED_MESSAGE, ApiError, describeRequestError } from "./api/client";

/**
 * "ready": nothing to say. "outdated": the earlier list is shown and the last
 * refresh failed. "partial": the properties loaded, their values did not.
 * The other three have nothing from the account to show.
 */
export type AccountStatus = "ready" | "outdated" | "partial" | "notSwitchedOn" | "signedOut" | "failed";

const SIGNED_OUT_STATUSES: readonly number[] = [401, 403];

export function isNotSwitchedOn(error: unknown): boolean {
  return error instanceof Error && error.message === API_NOT_CONFIGURED_MESSAGE;
}

interface AccountRequests {
  propertiesError: unknown;
  /** How many saved properties are on screen; null when none have ever loaded. */
  propertyCount: number | null;
  portfolioError: unknown;
  hasPortfolio: boolean;
}

export function accountStatus({ propertiesError, propertyCount, portfolioError, hasPortfolio }: AccountRequests): AccountStatus {
  if (propertyCount !== null) {
    if (propertiesError || (portfolioError && hasPortfolio)) return "outdated";
    // An empty account has no values to miss.
    return portfolioError && propertyCount > 0 ? "partial" : "ready";
  }
  if (!propertiesError) return "ready";
  if (isNotSwitchedOn(propertiesError)) return "notSwitchedOn";
  if (propertiesError instanceof ApiError && SIGNED_OUT_STATUSES.includes(propertiesError.status)) return "signedOut";
  return "failed";
}

export interface AccountMessage {
  title: string;
  detail: string;
  /** False when nothing about asking again could change the answer. */
  canRetry: boolean;
}

const STILL_WORKS = "Properties kept in this browser and the sample analysis still work.";

/** What happened, what still works, and whether to offer another try. Null when there is nothing to say. */
export function accountMessage(status: AccountStatus, error: unknown): AccountMessage | null {
  switch (status) {
    case "ready":
      return null;
    case "notSwitchedOn":
      return {
        title: "Your properties are saved in this browser",
        detail: "Add one with your own figures, or look around the sample analysis first.",
        canRetry: false,
      };
    case "outdated":
      return {
        title: "Your saved properties may be out of date",
        detail: `This is what loaded earlier. The latest refresh did not finish. ${describeRequestError(error)}`,
        canRetry: true,
      };
    case "partial":
      return {
        title: "The values of your saved properties could not be loaded",
        detail: `The properties themselves are listed, without their values and totals. ${describeRequestError(error)}`,
        canRetry: true,
      };
    case "signedOut":
    case "failed":
      return {
        title: "The properties saved to your account could not be loaded",
        detail: `${describeRequestError(error)} ${STILL_WORKS}`,
        canRetry: true,
      };
  }
}

/** The line under the greeting when there is no account service and no property kept in this browser. */
export const NO_ACCOUNT_INTRO = "Add a property with your own figures, or open the sample analysis to look around first.";
