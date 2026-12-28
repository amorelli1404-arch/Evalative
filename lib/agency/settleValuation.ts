/**
 * lib/agency/settleValuation.ts
 *
 * What is left to put right after two people's changes to one valuation were
 * put together (merge.ts). One set rates while the other added a sale: the
 * rates have to reach that sale too. Both approved it: both versions stay in
 * its history. A valuation with neither comes back as it is.
 */

import { withRates } from "../adjustmentRates";
import { isSameContent, keptVersions, parseValuation, type Approval, type Valuation } from "../valuations";
import { canonical, type RecordData } from "./merge";

const versionsOf = (valuation: Valuation | null): Approval[] => (valuation === null || valuation.approval === null ? [] : [valuation.approval, ...(valuation.earlierApprovals ?? [])]);

function historyOf(merged: Valuation, sides: readonly (Valuation | null)[]): Approval[] {
  const seen = new Set([canonical(merged.approval)]);
  const others = [merged, ...sides].flatMap(versionsOf).filter((version) => !seen.has(canonical(version)) && Boolean(seen.add(canonical(version))));
  return keptVersions(others.sort((a, b) => b.on.localeCompare(a.on)));
}

export function settleValuation(data: RecordData, mine: RecordData, theirs: RecordData): RecordData {
  const merged = parseValuation(data);
  if (merged === null) return data;
  const comparables = merged.rates === undefined ? merged.comparables : withRates(merged.comparables, merged.property, merged.rates);
  const isRerated = canonical(comparables) !== canonical(merged.comparables);
  const history = merged.approval === null ? [] : historyOf(merged, [parseValuation(mine), parseValuation(theirs)]);
  const isLonger = canonical(history) !== canonical(merged.earlierApprovals ?? []);
  if (!isRerated && !isLonger) return data;
  const holds = !isRerated || (merged.approval !== null && isSameContent({ ...merged, comparables }, merged.approval.content));
  return { ...data, ...(isRerated && { comparables }), ...(!holds && { approvedOn: null }), ...(history.length > 0 && { earlierApprovals: history }) };
}
