"use client";

/**
 * components/dashboard/listings/SellerAdvice.tsx
 *
 * The questions a seller asks before signing, each opening its tool for this
 * listing's property: renovate or sell as-is, sell or rent out, and what work
 * before listing costs. The tools work from the figures saved for the
 * property, not from the listing's list price, and the card says so.
 */

import type { PropertyRecord } from "../../../lib/propertyRecords";
import { ANALYZABLE_SAMPLE_ID, isSampleId } from "../../../lib/sampleAgency";
import type { SellerChoice } from "../../../lib/viewUrl";
import { useAgency } from "../agency/AgencyProvider";
import { Card, SecondaryButton } from "../cards";
import type { PanelProps, TabKey } from "../PremiumDashboard";
import { COLORS, TYPE } from "../theme";
import { useWorkspace } from "../workspace/WorkspaceProvider";

interface AdviceTool {
  view: TabKey;
  decision?: SellerChoice;
  label: string;
}

const TOOLS: readonly AdviceTool[] = [
  { view: "capital_decision", decision: "renovate_vs_sell", label: "Renovate or sell as-is" },
  { view: "capital_decision", decision: "sell_vs_rent", label: "Sell or rent out" },
  { view: "renovation", label: "Cost of work before listing" },
];

interface SellerAdviceProps extends Pick<PanelProps, "onNavigate"> {
  listingId: string;
  propertyId: string;
  record: PropertyRecord | null;
}

export default function SellerAdvice({ listingId, propertyId, record, onNavigate }: SellerAdviceProps) {
  const { setChosenListingId } = useAgency();
  const { openRecord } = useWorkspace();
  if (record === null) return null;
  const isSample = isSampleId(propertyId);
  const canOpen = !isSample || propertyId === ANALYZABLE_SAMPLE_ID;
  const open = ({ view, decision }: AdviceTool) => {
    if (isSample) openRecord(null);
    else if (!record.isActive) openRecord(propertyId);
    setChosenListingId(listingId);
    onNavigate(view, decision);
  };
  return (
    <Card title="Seller advice" titleId="seller-advice-title" description="Go through your client's options with them. These use the figures saved for the property, not the list price above.">
      {canOpen ? (
        <div className="no-print flex flex-wrap gap-3">
          {TOOLS.map((tool) => <SecondaryButton key={tool.label} size="md" onClick={() => open(tool)}>{tool.label}</SecondaryButton>)}
        </div>
      ) : (
        <p style={{ ...TYPE.caption, color: COLORS.inkMuted }}>This sample property has no figures to work from. The one at 18 Sample Lane does.</p>
      )}
    </Card>
  );
}
