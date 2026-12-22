/**
 * lib/sunrise.ts
 *
 * Today's sunrise in Los Angeles, for the small corner detail on the homepage
 * cover. Computed with the standard sunrise equation (solar declination and
 * hour angle, with -0.833 degrees for refraction and the sun's radius), so
 * nothing is fetched and nothing is typed in. Good to about two minutes.
 */

/** Los Angeles, the city in the cover photo. */
export const LOS_ANGELES = { lat: 34.05, lng: -118.24, timeZone: "America/Los_Angeles" } as const;

const RAD = Math.PI / 180;
const sin = (deg: number) => Math.sin(deg * RAD);
const cos = (deg: number) => Math.cos(deg * RAD);
const mod360 = (deg: number) => ((deg % 360) + 360) % 360;

const J2000 = 2451545;
const UNIX_EPOCH_JD = 2440587.5;
const DAY_MS = 86_400_000;

/** The moment of sunrise on the calendar day that `now` falls on in the place's own time zone. */
export function sunrise(now: Date, place: { lat: number; lng: number; timeZone: string } = LOS_ANGELES): Date {
  // By parts, never by splitting a formatted date: the order and the signs differ between browser versions.
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: place.timeZone, year: "numeric", month: "numeric", day: "numeric" }).formatToParts(now);
  const part = (type: "year" | "month" | "day") => Number(parts.find((p) => p.type === type)?.value);
  const noon = Date.UTC(part("year"), part("month") - 1, part("day"), 12) / DAY_MS + UNIX_EPOCH_JD;
  const n = Math.round(noon) - J2000 + 0.0008 - place.lng / 360;
  const anomaly = mod360(357.5291 + 0.98560028 * n);
  const centre = 1.9148 * sin(anomaly) + 0.02 * sin(2 * anomaly) + 0.0003 * sin(3 * anomaly);
  const longitude = mod360(anomaly + centre + 180 + 102.9372);
  const transit = J2000 + n + 0.0053 * sin(anomaly) - 0.0069 * sin(2 * longitude);
  const sinDeclination = sin(longitude) * sin(23.4397);
  const cosDeclination = Math.sqrt(1 - sinDeclination ** 2);
  const hourAngle = Math.acos((sin(-0.833) - sin(place.lat) * sinDeclination) / (cos(place.lat) * cosDeclination)) / RAD;
  return new Date((transit - hourAngle / 360 - UNIX_EPOCH_JD) * DAY_MS);
}

/** e.g. "6:55 AM", in Los Angeles time. */
export function sunriseLabel(now: Date): string {
  return new Intl.DateTimeFormat("en-US", { timeZone: LOS_ANGELES.timeZone, hour: "numeric", minute: "2-digit" })
    .format(sunrise(now))
    .replace(/\u202f/g, " ");
}
