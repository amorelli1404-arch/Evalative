/**
 * lib/accountTurn.ts
 *
 * Tells a change of account from the first time the account is learned, and
 * whose remembered property this is.
 */

export interface AccountTurn {
  /** Undefined until it is known; null when signed out. */
  accountId: string | null | undefined;
  /** Goes up by one each time a different account takes over. */
  turn: number;
}

/** The same object back when nothing changed. While the account is unknown, the last known one stands. */
export function nextAccountTurn(seen: AccountTurn, accountId: string | null | undefined): AccountTurn {
  if (accountId === undefined || accountId === seen.accountId) return seen;
  return { accountId, turn: seen.accountId === undefined ? seen.turn : seen.turn + 1 };
}

/** A property remembered before owners were noted, or on a page without sign-in, has none and may be reopened. */
export function mayReopen(ownerId: string | null, accountId: string | null): boolean {
  return ownerId === null || ownerId === accountId;
}
