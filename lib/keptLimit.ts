/**
 * How long a list can get, both when it is read and when something is added.
 * An agency's lists are shared by everybody in it, so this is for the whole
 * agency, and a record that is stored must never be left out of the screens.
 * The account service holds as many records for one agency.
 */
export const MAX_KEPT = 10_000;
