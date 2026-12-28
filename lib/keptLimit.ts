/**
 * How much of a stored list is read. It is only a guard against a damaged
 * value: an agency's shared list can be longer than one person may add to,
 * and a record that is stored must never be left out of the screens. The
 * account service holds as many records for one agency.
 */
export const MAX_KEPT = 10_000;
