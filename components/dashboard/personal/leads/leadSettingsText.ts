/**
 * components/dashboard/personal/leads/leadSettingsText.ts
 *
 * The words and codes of the lead settings, worked out without a screen: the
 * code for the agency's website, the reply as a person would get it, and
 * office hours and answer times in plain words.
 */

import type { AfterHours, LeadRule, LeadSettings, OfficeDay } from "../../../../lib/api/leads";
import type { SelectOption } from "../fields";

export const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"] as const;
const SHORT_DAY_LENGTH = 3;

export interface Choice<T extends string> {
  value: T;
  label: string;
  detail: string;
}
export const RULES: readonly Choice<LeadRule>[] = [
  { value: "rotation", label: "Take turns", detail: "Whoever has waited longest for a lead gets the next one." },
  { value: "area", label: "By area", detail: "It goes to somebody with the home's ZIP code on their list. If nobody has it, everyone takes turns." },
  { value: "listing_agent", label: "The listing's agent", detail: "It goes to the agent named on your listing for that address. If there is none, everyone takes turns." },
];
export const RULE_PROMISE = "Evalative never uses a person's name, language, photo or anything else about them to decide who gets a lead.";

export const AFTER_HOURS: readonly Choice<AfterHours>[] = [
  { value: "wait", label: "Give it to an agent, and start the time when the office opens", detail: "Hours when the office is closed do not count." },
  { value: "run", label: "Give it to an agent, and start the time right away", detail: "Every hour counts, day and night." },
  { value: "owner", label: "Leave it with the owners", detail: "Owners are told, and anyone on the team can take it." },
];

/** `current` stays on offer when it is none of the usual ones. */
function withCurrent(options: readonly SelectOption[], current: SelectOption): readonly SelectOption[] {
  return options.some(({ value }) => value === current.value) ? options : [...options, current];
}

const MINUTES_IN_HOUR = 60;
const ANSWER_MINUTES = [5, 10, 15, 30, 60, 120, 240, 480] as const;
export function minutesText(minutes: number): string {
  if (minutes < MINUTES_IN_HOUR || minutes % MINUTES_IN_HOUR !== 0) return `${minutes} minutes`;
  const hours = minutes / MINUTES_IN_HOUR;
  return `${hours} ${hours === 1 ? "hour" : "hours"}`;
}
const answerOption = (minutes: number): SelectOption => ({ value: String(minutes), label: minutesText(minutes) });
export const answerOptions = (current: number): readonly SelectOption[] => withCurrent(ANSWER_MINUTES.map(answerOption), answerOption(current));

const TIME_ZONES: readonly SelectOption[] = [
  { value: "America/New_York", label: "Eastern" },
  { value: "America/Chicago", label: "Central" },
  { value: "America/Denver", label: "Mountain" },
  { value: "America/Phoenix", label: "Arizona" },
  { value: "America/Los_Angeles", label: "Pacific" },
  { value: "America/Anchorage", label: "Alaska" },
  { value: "Pacific/Honolulu", label: "Hawaii" },
];
const zoneOption = (zone: string): SelectOption => ({ value: zone, label: zone.replace(/_/g, " ") });
export const timeZoneOptions = (current: string): readonly SelectOption[] => withCurrent(TIME_ZONES, zoneOption(current));

export const zoneLabel = (zone: string): string => TIME_ZONES.find(({ value }) => value === zone)?.label ?? zoneOption(zone).label;

/** Whether two time zones show a different time, now or in the other half of the year. Names alone say nothing: Detroit is on Eastern time. */
export function hasOtherClock(zone: string, other: string, now = new Date()): boolean {
  const halfAYearOn = new Date(now.getTime() + 182 * 24 * 60 * 60 * 1000);
  const clock = (at: Date, timeZone: string) => at.toLocaleString("en-US", { timeZone });
  try {
    return [now, halfAYearOn].some((at) => clock(at, zone) !== clock(at, other));
  } catch {
    return false; // a zone this browser does not know
  }
}

/** "09:00" as "9:00 AM". */
function clockText(time: string): string {
  const [hours, minutes] = time.split(":");
  const hour = Number(hours);
  return `${hour % 12 === 0 ? 12 : hour % 12}:${minutes} ${hour < 12 ? "AM" : "PM"}`;
}
const dayText = (day: OfficeDay): string => (day === null ? "" : `${clockText(day.opens)} to ${clockText(day.closes)}`);

/** "Mon to Fri 9:00 AM to 5:00 PM". Days that follow each other with the same hours are said once. */
export function officeHoursText(days: readonly OfficeDay[]): string {
  const runs = days.reduce<{ first: number; last: number; text: string }[]>((found, day, index) => {
    const text = dayText(day);
    const before = found[found.length - 1];
    if (text === "") return found;
    if (before && before.last === index - 1 && before.text === text) return [...found.slice(0, -1), { ...before, last: index }];
    return [...found, { first: index, last: index, text }];
  }, []);
  if (runs.length === 0) return "No office hours, so every hour counts";
  const name = (index: number) => DAYS[index].slice(0, SHORT_DAY_LENGTH);
  return runs.map(({ first, last, text }) => `${first === last ? name(first) : `${name(first)} to ${name(last)}`} ${text}`).join(", ");
}

const FORM_HEIGHT_PX = 880;
const forAttribute = (text: string): string => text.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
export const formAddress = (origin: string, formId: string): string => `${origin}/inquiry/${encodeURIComponent(formId)}`;
/** What the agency pastes into its own website. */
export function iframeCode(origin: string, formId: string, agencyName: string): string {
  return `<iframe src="${formAddress(origin, formId)}" title="Contact ${forAttribute(agencyName)}" style="width:100%;height:${FORM_HEIGHT_PX}px;border:0"></iframe>`;
}

/** For whoever connects the other system. The key itself is never written into it. */
export function curlExample(apiBase: string): string {
  return [
    `curl -X POST ${apiBase}/inquiries \\`,
    `  -H "Authorization: Bearer YOUR_KEY" \\`,
    `  -H "Content-Type: application/json" \\`,
    `  -d '{"name": "Name", "email": "name@example.com", "message": "Message"}'`,
  ].join("\n");
}

const PLACEHOLDER = /\{([^{}]*)\}/g;
/** Braces the service does not fill in, which would be sent as they stand. */
export function unknownPlaceholders(text: string): string[] {
  return [...text.matchAll(PLACEHOLDER)].filter(([, name]) => name !== "agency" && name !== "agent").map(([whole]) => whole);
}
export const filledIn = (text: string, agency: string, agent: string): string => text.replace(PLACEHOLDER, (whole, name: string) => (name === "agency" ? agency : name === "agent" ? agent : whole));

const NUMBER_WORD = "(?:\\d+|an?|one|two|three|four|five|six|ten|twelve|fifteen|thirty|few|couple(?: of)?)";
const PROMISES: readonly RegExp[] = [
  // A price or a percentage.
  /[$€£]\s?\d/, /\b\d[\d,.]*\s?(?:%|percent\b|k\b|dollars?\b|usd\b)/i,
  // So much time, a time of day, or a word for one.
  new RegExp(`\\b${NUMBER_WORD}[\\s-]+(?:business |working )?(?:seconds?|minutes?|mins?|hours?|hrs?|days?|weeks?)\\b`, "i"),
  /\b\d{1,2}(?::\d{2})?\s?[ap]\.?m\b/i,
  /\b(?:today|tonight|tomorrow|soon|shortly|immediately|right away|asap|same[- ]day|next day)\b/i,
];
export const PROMISE_WARNING = "This promises a time or a price. Keep it only if your agency can hold it.";
export const hasPromise = (text: string): boolean => PROMISES.some((promise) => promise.test(text));

export const MAX_ZIPS = 100;
/** The ZIP codes in a text, each once, or what is wrong with it. */
export function readZips(text: string): { zips: string[] } | { problem: string } {
  const parts = [...new Set(text.split(/[\s,;]+/).filter(Boolean))];
  const wrong = parts.find((part) => !/^\d{5}$/.test(part));
  if (wrong !== undefined) return { problem: `"${wrong}" is not a ZIP code. Use 5 digits, like 90210.` };
  if (parts.length > MAX_ZIPS) return { problem: `Enter up to ${MAX_ZIPS} ZIP codes.` };
  return { zips: parts };
}

/** Today's date where the agency is, as "2026-12-28". A time zone this browser does not know counts as the reader's own. */
export function todayIn(timeZone: LeadSettings["time_zone"], now = new Date()): string {
  try {
    return now.toLocaleDateString("en-CA", { timeZone });
  } catch {
    return now.toLocaleDateString("en-CA");
  }
}
