/**
 * How long a list can get, both when it is read and when something is added.
 * An agency's lists are shared by everybody in it, so this is for the whole
 * agency, and a record that is stored must never be left out of the screens.
 * One agency can be given room for as many records at the account service
 * (schema/036_agency_more_room.sql there), which is what says how many it has.
 */
export const MAX_KEPT = 60_000;
