"use client";

/**
 * components/dashboard/addhome/HomeFound.tsx
 *
 * What a lookup by address brought in, shown at once: the estimated value and
 * rent, and the property's own facts. Anything the record leaves out says so; no
 * typical figure takes its place.
 */

import { useEffect, useRef, type ReactNode } from "react";
import type { Property } from "../../../lib/api/client";
import { useMarketIntelligence } from "../../../lib/api/hooks";
import { formatAsOf } from "../../../lib/sourceMeta";
import { roundEstimate } from "../../../lib/workspaceAnalytics";
import { useConnectedProperty } from "../AssumptionsContext";
import { SecondaryButton, StatGrid, StatTile } from "../cards";
import LookupLine from "../LookupLine";
import { COLORS, TYPE } from "../theme";
import { formatCurrency } from "../ui";

const Missing = ({ children }: { children: ReactNode }) => <span style={{ ...TYPE.body, color: COLORS.inkMuted }}>{children}</span>;

/** The last property whose arrival took the focus, so coming back to the page does not take it again. */
let announcedId: string | null = null;

export default function HomeFound({ property }: { property: Property }) {
  const { marketData, marketDataError, rentEstimate, addedId, retryLoad } = useConnectedProperty();
  const rent = useMarketIntelligence(property.id, true);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const isNew = addedId === property.id;

  useEffect(() => {
    if (!isNew || announcedId === property.id) return;
    announcedId = property.id;
    titleRef.current?.focus();
  }, [isNew, property.id]);

  const value = marketData?.current_avm_value ?? null;
  const low = marketData?.current_avm_value_low ?? null;
  const high = marketData?.current_avm_value_high ?? null;
  const asOf = marketData?.current_avm_as_of ?? null;
  const facts = [
    { label: "Bedrooms", value: property.bedrooms?.toLocaleString("en-US") },
    { label: "Bathrooms", value: property.bathrooms?.toLocaleString("en-US") },
    { label: "Living area", value: property.living_area_sqft && `${property.living_area_sqft.toLocaleString("en-US")} sq ft` },
    { label: "Year built", value: property.year_built?.toString() },
    { label: "Type", value: property.property_type },
  ];
  const valueText = value !== null ? formatCurrency(roundEstimate(value)) : <Missing>{marketData ? "No estimate found" : marketDataError ? "Not loaded" : "Loading"}</Missing>;
  const rentText = rentEstimate !== null ? `${formatCurrency(rentEstimate.value)}/mo` : <Missing>{rent.isLoading ? "Loading" : rent.error ? "Not loaded" : "None came back"}</Missing>;
  const hasNoRent = rentEstimate === null && !rent.isLoading && !rent.error;
  // A rent that was not renewed keeps its own, earlier day.
  const rentDate = formatAsOf(rentEstimate?.asOf);

  return (
    <div>
      <h3 ref={titleRef} tabIndex={-1} style={{ ...TYPE.subTitle, color: COLORS.ink, outline: "none" }}>What we found for {property.address_line1}</h3>
      <div className="mt-4 flex flex-col gap-3">
        <StatGrid label="Estimates" minWidth={220}>
          <StatTile label="Estimated value" isMain detail={low !== null && high !== null ? `Likely between ${formatCurrency(roundEstimate(low))} and ${formatCurrency(roundEstimate(high))}` : undefined}>{valueText}</StatTile>
          <StatTile label="Estimated rent" isMain detail={rentDate !== null && rentDate !== formatAsOf(asOf) ? `Looked up ${rentDate}` : undefined}>{rentText}</StatTile>
        </StatGrid>
        <StatGrid label="The property" minWidth={130}>
          {facts.map((fact) => <StatTile key={fact.label} label={fact.label}>{fact.value || <Missing>Not on record</Missing>}</StatTile>)}
        </StatGrid>
      </div>
      {hasNoRent && <p className="mt-3" style={{ ...TYPE.body, color: COLORS.ink }}>No rent estimate came back. There may be none for this address, or the rent lookup may not have finished. You can enter the rent yourself.</p>}
      <LookupLine className="mt-3" source="RentCast estimates and public records" asOf={asOf} limitation="Computer estimates, not an appraisal" />
      {(marketDataError || rent.error) && (
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <p role="alert" style={{ ...TYPE.caption, color: COLORS.clay }}>{marketDataError ?? "The rent estimate could not be loaded."}</p>
          <SecondaryButton onClick={retryLoad}>Try again</SecondaryButton>
        </div>
      )}
    </div>
  );
}
