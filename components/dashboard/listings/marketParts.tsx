"use client";

/**
 * components/dashboard/listings/marketParts.tsx
 *
 * What the cards that compare a listing with the agency's own files say when
 * they cannot: no files yet, or too little known about the home.
 */

import { valuationToOpen } from "../../../lib/presentedValuation";
import type { Listing } from "../../../lib/listings";
import { useAgency } from "../agency/AgencyProvider";
import { SecondaryButton } from "../cards";
import type { PanelProps } from "../PremiumDashboard";
import { EmptyState } from "../states";
import { COLORS, TYPE } from "../theme";
import { useWorkspace } from "../workspace/WorkspaceProvider";

export const BODY = { ...TYPE.body, color: COLORS.ink } as const;
export const MUTED = { ...TYPE.body, color: COLORS.inkMuted } as const;

export function PropertyMissing() {
  const { isLoading } = useWorkspace();
  return <p role={isLoading ? "status" : undefined} style={MUTED}>{isLoading ? "Loading the property." : "The property of this listing is not on hand, so there is nothing to compare it with."}</p>;
}

type Navigate = Pick<PanelProps, "onNavigate">;

export function NoMarketRecords({ children, onNavigate }: { children: string } & Navigate) {
  return <EmptyState title="No market records yet" action={<SecondaryButton size="md" onClick={() => onNavigate("market_records")}>Go to market records</SecondaryButton>}>{children}</EmptyState>;
}

/** The valuation holds the size and rooms the comparisons read first, so that is where they are entered. */
export function MissingFacts({ missing, purpose, listing, onNavigate }: { missing: readonly string[]; purpose: string; listing: Pick<Listing, "propertyId" | "clientId"> } & Navigate) {
  const { valuations, setChosenValuationId, requestValuation } = useAgency();
  const valuation = valuationToOpen(valuations, listing);
  const open = () => {
    if (valuation === null) requestValuation({ clientId: listing.clientId, propertyId: listing.propertyId });
    else setChosenValuationId(valuation.id);
    onNavigate("valuations");
  };
  const isOne = missing.length === 1 && missing[0] !== "bedrooms";
  return (
    <div className="flex flex-col items-start gap-3">
      <p className="max-w-3xl" style={BODY}>The {missing.join(" and ")} of this home {isOne ? "is" : "are"} not known. Enter {isOne ? "it" : "them"} under &quot;Property&quot; in the valuation {purpose}.</p>
      <span className="no-print"><SecondaryButton size="md" onClick={open}>{valuation === null ? "Start a valuation" : "Open the valuation"}</SecondaryButton></span>
    </div>
  );
}
