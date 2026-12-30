/**
 * components/dashboard/today/homeOpportunities.ts
 *
 * The first opportunities as the Dashboard shows them: one row to a listing,
 * naming every reason it has. Leads have a place of their own on the Dashboard. Opportunities (OpportunitiesView.tsx) keeps a
 * row for each reason.
 */

import { OPPORTUNITY_RULES, type DecidedOpportunity, type OpportunityKind } from "../../../lib/agencyOpportunities";
import { theirsFirst } from "../../../lib/opportunityDecisions";

const SHOWN = 5;
/** Their id is the rule and then the listing (lib/agencyOpportunities.ts). */
const LISTING_KINDS: readonly OpportunityKind[] = ["offer", "price", "sales", "near", "marketing", "update", "valuation", "refresh"];

export interface OpportunityRow {
  /** The first reason: its figures are shown, and a press opens what it is about. */
  item: DecidedOpportunity;
  /** Every reason. */
  label: string;
}

export interface HomeOpportunities {
  rows: OpportunityRow[];
  /** How many there are on Opportunities, without the leads: the Dashboard has those above. */
  total: number;
  /** The valuations the rows are about, which are then not listed again under Valuations. */
  valuationIds: string[];
}

const aboutOf = ({ id, kind }: DecidedOpportunity): string => (LISTING_KINDS.includes(kind) ? `listing${id.slice(kind.length)}` : id);

export function homeOpportunities(all: readonly DecidedOpportunity[], myId: string | null): HomeOpportunities {
  const items = theirsFirst(all.filter(({ kind, isDismissed, isDone }) => !isDismissed && !isDone && kind !== "lead"), myId);
  const shown = Array.from(new Set(items.map(aboutOf))).slice(0, SHOWN).map((about) => items.filter((item) => aboutOf(item) === about));
  return {
    rows: shown.map((reasons) => ({ item: reasons[0], label: reasons.map(({ kind }) => OPPORTUNITY_RULES[kind].label).join(" \u00b7 ") })),
    total: items.length,
    valuationIds: shown.flat().flatMap(({ target, reminder }) => (reminder === undefined && target.kind === "valuation" ? [target.id] : [])),
  };
}
