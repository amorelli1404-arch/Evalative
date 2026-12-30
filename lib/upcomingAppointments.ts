/**
 * lib/upcomingAppointments.ts
 *
 * The listing appointments of today and the days after it, and the ones that
 * are behind while the listing still says Appointment: nobody has said how
 * they went. A listing keeps the day of its appointment, never a time.
 */

import { shortDay } from "./daysText";
import { isBeforeSigning, type Listing } from "./listings";
import { daysBefore } from "./marketRecords";

/** How far ahead the Dashboard looks. */
export const DAYS_AHEAD = 7;

export interface UpcomingAppointments {
  today: Listing[];
  /** From tomorrow on, the soonest first. */
  next: Listing[];
  /** Behind, with the stage still at Appointment. The last one first. */
  past: Listing[];
}

const dayOf = ({ appointmentOn }: Pick<Listing, "appointmentOn">): string => appointmentOn ?? "";

/** `today` is the agent's own day, YYYY-MM-DD. A signed or closed listing is done with its appointment. */
export function upcomingAppointments(listings: readonly Listing[], today: string): UpcomingAppointments {
  const last = daysBefore(today, -DAYS_AHEAD);
  const open = listings.filter((listing) => isBeforeSigning(listing) && listing.appointmentOn !== null).sort((a, b) => dayOf(a).localeCompare(dayOf(b)));
  return {
    today: open.filter((listing) => dayOf(listing) === today),
    next: open.filter((listing) => dayOf(listing) > today && dayOf(listing) <= last),
    past: open.filter((listing) => listing.stage === "appointment" && dayOf(listing) < today).reverse(),
  };
}

const WEEKDAY = new Intl.DateTimeFormat("en-US", { weekday: "long", timeZone: "UTC" });

/** "Today", "Tomorrow, Dec 31", "Friday, Jan 2"; a day that is behind has only its date. */
export function appointmentDayText(day: string, today: string): string {
  if (day === today) return "Today";
  if (day < today) return shortDay(day);
  return `${day === daysBefore(today, -1) ? "Tomorrow" : WEEKDAY.format(new Date(`${day}T00:00:00Z`))}, ${shortDay(day)}`;
}
