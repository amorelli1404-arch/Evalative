/**
 * lib/appointmentPrep.ts
 *
 * How far a listing appointment is prepared, worked out from the records and
 * never ticked by hand: the day, the facts of the home, the valuation and the
 * presentation. What the records cannot know, such as whether somebody looked
 * at the home's history, is not claimed.
 */

import type { Listing } from "./listings";
import { lastConfirmed, mayBeListed, type MarketRecord, type PropertyAddress } from "./marketRecords";
import { valuationForListing, valuationToOpen, type PresentedValuation } from "./presentedValuation";
import type { PropertyRecord } from "./propertyRecords";
import { hasEnded, missingFacts, type HomeSubject } from "./similarHomes";
import { formatAsOf } from "./sourceMeta";
import { approvalGaps, type ValuationGap } from "./valuationRange";
import type { Valuation } from "./valuations";

export type HomeRecord = Pick<PropertyRecord, "title" | "locality" | "livingAreaSqft" | "bedrooms" | "bathrooms" | "propertyType">;

/** What is known of the home, its year of building included. */
export interface AppointmentHome extends HomeSubject {
  yearBuilt: number | null;
}

export interface AppointmentWork {
  /** The valuation the listing is presented from: one with a value range. */
  presented: PresentedValuation | null;
  /** The one to open, also when it was only started. */
  valuation: Valuation | null;
  /** The valuation says what it said when it was approved. */
  isApproved: boolean;
  /** What is still open before the valuation can be approved. */
  gaps: ValuationGap[];
}

export function appointmentWork(valuations: readonly Valuation[], listing: Pick<Listing, "propertyId" | "clientId">): AppointmentWork {
  const presented = valuationForListing(valuations, listing);
  const valuation = valuationToOpen(valuations, listing);
  const isApproved = presented?.status.kind === "approved";
  return { presented, valuation, isApproved, gaps: valuation === null || isApproved ? [] : approvalGaps(valuation) };
}

/** The facts as the valuation has them now, also when its approved copy is older, where the agent went over them, and else as they are saved. Null when neither is on hand. */
export function appointmentHome(record: HomeRecord | null, { presented, valuation }: Pick<AppointmentWork, "presented" | "valuation">): AppointmentHome | null {
  const valued = valuation?.property ?? presented?.content.property ?? null;
  if (record === null && valued === null) return null;
  return {
    title: record?.title ?? valued?.address ?? "",
    locality: record?.locality || (valued?.locality ?? ""),
    sqft: valued?.sqft ?? record?.livingAreaSqft ?? null,
    bedrooms: valued?.bedrooms ?? record?.bedrooms ?? null,
    bathrooms: valued?.bathrooms ?? record?.bathrooms ?? null,
    propertyType: valued?.propertyType ?? record?.propertyType ?? null,
    yearBuilt: valued?.yearBuilt ?? null,
  };
}

/** The last word a file has of this home being for sale or under contract. It may be another broker's listing. Null when no file has it, or when a file also says that it sold or that the listing ended. */
export function brokerRecord(records: readonly MarketRecord[], home: PropertyAddress): MarketRecord | null {
  const own = records.filter((record) => mayBeListed(home, record));
  const over = own.filter(({ kind }) => kind === "sold" || kind === "off");
  const listed = own.filter((record) => (record.kind === "asking" || record.kind === "held") && !over.some((later) => hasEnded(record, later)));
  return [...listed].sort((a, b) => lastConfirmed(b).localeCompare(lastConfirmed(a)))[0] ?? null;
}

const dayText = (day: string): string => formatAsOf(day) ?? day;

/** "On Dec 3, 2026 your files had this home for sale (Sample MLS export)." */
export const brokerText = (record: MarketRecord): string =>
  `On ${dayText(lastConfirmed(record))} your files had what may be this home ${record.kind === "held" ? "under contract or on hold" : "for sale"} (${record.source || "source not named"}). Ask whether an agreement with another broker is running before you talk about listing it.`;

export interface PrepItem {
  key: "day" | "facts" | "valuation" | "presentation";
  label: string;
  isDone: boolean;
  /** How it stands, in a sentence. */
  detail: string;
}

/** "a, b and c" */
export const listText = (words: readonly string[]): string => (words.length < 2 ? words.join("") : `${words.slice(0, -1).join(", ")} and ${words[words.length - 1]}`);

function dayItem({ appointmentOn, stage }: Pick<Listing, "appointmentOn" | "stage">, today: string): PrepItem {
  const item = { key: "day", label: "Day of the appointment", isDone: appointmentOn !== null } as const;
  if (appointmentOn === null) return { ...item, detail: "Not set." };
  const isBehind = appointmentOn < today;
  return { ...item, detail: `${dayText(appointmentOn)}.${!isBehind ? "" : stage === "appointment" ? " That day has passed. Set the stage above to say how it went." : " That day has passed."}` };
}

function factsItem(home: AppointmentHome): PrepItem {
  const missing = missingFacts(home);
  return {
    key: "facts", label: "Size and bedrooms", isDone: missing.length === 0,
    detail: missing.length === 0 ? "On file. Confirm them at the home." : `Not on file: ${listText(missing)}. Without ${missing.length === 1 ? "it" : "them"}, similar homes for sale cannot be found.`,
  };
}

/** How the valuation stands, in a sentence, for the checklist and the brief. */
export function valuationStanding({ presented, valuation, isApproved, gaps }: AppointmentWork): string {
  if (valuation === null) return "Not started.";
  if (presented !== null && isApproved && presented.status.kind !== "draft") return `Approved ${dayText(presented.status.on)}.`;
  const open = `${gaps.length} ${gaps.length === 1 ? "thing is" : "things are"} still open before you can approve it`;
  // Said before what is open: the client's figures are still those of the earlier version.
  if (presented?.status.kind === "outdated") return `Changed after you approved it on ${dayText(presented.status.on)}. ${gaps.length === 0 ? "Approve it again." : `${open} again.`}`;
  return gaps.length > 0 ? `Started. ${open}.` : "Everything is entered. Check it and approve it.";
}

function presentationItem({ presented, isApproved }: AppointmentWork, listing: Pick<Listing, "presentation">): PrepItem {
  const item = { key: "presentation", label: "Listing presentation" } as const;
  if (presented?.status.kind === "outdated") return { ...item, isDone: false, detail: "Out of date: the valuation was changed after you approved it." };
  if (presented !== null) return { ...item, isDone: isApproved, detail: isApproved ? "Made from the approved valuation." : "A draft until the valuation is approved." };
  if (listing.presentation === "ready") return { ...item, isDone: true, detail: "Marked ready. It has no value range yet." };
  return { ...item, isDone: false, detail: listing.presentation === "draft" ? "Being prepared." : "Not started." };
}

/** The short list before an appointment. `today` is the agent's own day. */
export const prepItems = (listing: Pick<Listing, "appointmentOn" | "stage" | "presentation">, home: AppointmentHome, work: AppointmentWork, today: string): PrepItem[] => [
  dayItem(listing, today),
  factsItem(home),
  { key: "valuation", label: "Valuation", isDone: work.isApproved, detail: valuationStanding(work) },
  presentationItem(work, listing),
];
