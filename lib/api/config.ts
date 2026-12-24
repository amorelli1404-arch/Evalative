/**
 * lib/api/config.ts
 *
 * The one switch for real property data: whether the site was built with an
 * address for the account service (NEXT_PUBLIC_API_BASE_URL). What /dashboard
 * opens and what the public pages say about addresses both read it, so the
 * words and the feature change together. Kept apart from client.ts, so a
 * public page can ask without loading the client.
 */

export const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL;

export function isApiConfigured(): boolean {
  return Boolean(API_BASE_URL);
}

/** The words that are true once real property data can be looked up, or the ones that are true until then. */
export function whenServiceIsOn<T>(on: T, off: T): T {
  return isApiConfigured() ? on : off;
}
