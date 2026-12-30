"use client";

/** components/dashboard/valuations/ListingCosts.tsx: the costs entered on the home's listing, brought into its valuation on a press (lib/listingCosts.ts). */

import { useRef, useState } from "react";
import { costsFromListing, listingOfValuation, withListedCosts } from "../../../lib/listingCosts";
import type { Valuation } from "../../../lib/valuations";
import { useAgency } from "../agency/AgencyProvider";
import { Card, SecondaryButton } from "../cards";
import { COLORS, TYPE } from "../theme";
import { formatCurrency } from "../ui";
import type { PatchValuation } from "./useValuationDesk";

const BODY = { ...TYPE.body, color: COLORS.ink } as const;

export default function ListingCosts({ valuation, onPatch }: { valuation: Valuation; onPatch: PatchValuation }) {
  const { listings } = useAgency();
  const [isDone, setIsDone] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const doneRef = useRef<HTMLParagraphElement>(null);
  const listing = listingOfValuation(listings, valuation);
  const costs = listing === null ? [] : costsFromListing(listing.costs, valuation.costs);
  const bring = () => {
    const wrong = onPatch((current) => ({ costs: withListedCosts(current.costs, costs) }), "Costs brought in from the listing.");
    setProblem(wrong);
    if (wrong !== null) return;
    setIsDone(true);
    // The button that was pressed is gone.
    window.requestAnimationFrame(() => doneRef.current?.focus());
  };
  if (costs.length === 0) return isDone ? <p ref={doneRef} role="status" tabIndex={-1} style={{ ...BODY, outline: "none" }}>The costs from the listing are in the valuation. Check them, and enter the commission yourself.</p> : null;
  return (
    <Card title="Costs on this property's listing" titleId="listing-costs-title" action={<SecondaryButton size="md" onClick={bring}>Use the costs from the listing</SecondaryButton>}>
      <ul className="flex flex-col gap-1" style={BODY}>
        {costs.map(({ key, label, amount, before }) => <li key={key}>{label}: {formatCurrency(amount)}{before !== null && `, in place of the ${formatCurrency(before)} entered here`}</li>)}
      </ul>
      <p className="mt-2" style={{ ...TYPE.body, color: COLORS.inkMuted }}>The commission is not brought in. Enter it below.</p>
      {problem && <p role="alert" className="mt-2" style={{ ...TYPE.body, color: COLORS.clay }}>{problem}</p>}
    </Card>
  );
}
