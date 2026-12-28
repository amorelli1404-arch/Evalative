"use client";

/**
 * components/dashboard/RentDistribution.tsx
 *
 * The rental comparables' advertised rents along one axis: one dot per
 * listing, with this home's rent marked -- the reader's own assumption, the
 * sourced estimate when there is one, and the listings' median. Every dot
 * is a listing from the table below; nothing is binned or smoothed.
 *
 * With too few advertised rents it says so instead of drawing a spread.
 * The arithmetic is in lib/rentDistribution.ts.
 */

import type { ReactNode } from "react";
import type { RentalComparable } from "../../lib/api/client";
import { MIN_RENTS_FOR_DISTRIBUTION, hasEnoughRents, rentDistributionDots, rentPosition } from "../../lib/rentDistribution";
import DistributionChart, { type DistributionMarker } from "./charts/DistributionChart";
import LookupLine from "./LookupLine";
import { StatusDot, UnavailableState } from "./states";
import { COLORS, METRIC_COLOR, TYPE } from "./theme";
import { formatCurrency, formatPercent } from "./ui";

interface RentDistributionProps {
  comps: RentalComparable[];
  /** The rent the reader's model uses, $ per month. */
  rentAssumption: number;
  /** The sourced rent estimate for this property, when one has synced. */
  rentEstimate: number | null;
  /** The day the listings were looked up; null when no rent lookup has come back. */
  asOf: string | null;
  isDemo: boolean;
}

const DOT_SWATCH_PX = 10;
const LINE_SWATCH_HEIGHT_PX = 14;

function LineSwatch({ color, isDashed }: { color: string; isDashed: boolean }) {
  return <span aria-hidden="true" className="inline-block flex-none" style={{ height: LINE_SWATCH_HEIGHT_PX, borderLeft: `2px ${isDashed ? "dashed" : "solid"} ${color}` }} />;
}

function LegendItem({ swatch, children }: { swatch: ReactNode; children: ReactNode }) {
  return (
    <li className="inline-flex items-center gap-2">
      {swatch}
      <span>{children}</span>
    </li>
  );
}

export default function RentDistribution({ comps, rentAssumption, rentEstimate, asOf, isDemo }: RentDistributionProps) {
  const dots = rentDistributionDots(comps);
  const rents = dots.map((dot) => dot.value);
  const position = rentPosition(rents, rentAssumption);
  const estimateLabel = isDemo ? "Rent estimate" : "RentCast estimate";

  if (hasEnoughRents(dots.length) && position === null) {
    return (
      <UnavailableState what="Spread of advertised rents">
        {dots.length} rental listings came back, but this property's rent cannot be placed among them until a monthly rent above $0 is entered in the figures.
      </UnavailableState>
    );
  }

  if (comps.length === 0 && asOf === null && !isDemo) {
    return <UnavailableState what="Spread of advertised rents">No rent lookup has come back for this address yet, so there are no advertised rents to show.</UnavailableState>;
  }

  if (!hasEnoughRents(dots.length) || position === null) {
    return (
      <UnavailableState what="Spread of advertised rents">
        {dots.length === 0 ? "No rental listing with an advertised rent" : `Only ${dots.length} rental listing${dots.length === 1 ? "" : "s"} with an advertised rent`} came back
        for this address; at least {MIN_RENTS_FOR_DISTRIBUTION} are needed to show a spread. No rents are assumed to fill the gap.
      </UnavailableState>
    );
  }

  // Solid for this property's own figures, dashed for a statistic of the listings: told apart by line style and by the label on each line.
  const markers: DistributionMarker[] = [
    { key: "assumption", label: "Rent used here", value: rentAssumption, color: COLORS.accent },
    ...(rentEstimate !== null && rentEstimate > 0 ? [{ key: "estimate", label: estimateLabel, value: rentEstimate, color: COLORS.ink }] : []),
    { key: "median", label: "Middle value of listings", value: position.medianRent, color: COLORS.slate, dashed: true },
  ];
  const versusMedian = Math.round(position.percentVsMedian * 10) === 0
    ? "level with their median"
    : `${formatPercent(Math.abs(position.percentVsMedian))} ${position.percentVsMedian > 0 ? "above" : "below"} their median`;
  const withoutRent = comps.length - dots.length;

  return (
    <div>
      <p className="mb-4 max-w-2xl" style={{ ...TYPE.body, color: COLORS.ink }}>
        The rent used here, {formatCurrency(rentAssumption)}/mo, is higher than {position.belowCount} and lower than {position.aboveCount} of the{" "}
        {position.total} advertised rents, and {versusMedian} of {formatCurrency(position.medianRent)}.
      </p>
      <DistributionChart
        dots={dots}
        markers={markers}
        metric="Advertised monthly rent"
        formatValue={formatCurrency}
        formatTick={formatCurrency}
        axisCaption="Advertised rent, $ per month"
        dotColor={METRIC_COLOR.rent}
        isDemo={isDemo}
      />
      <ul aria-label="Chart key" className="mt-3 flex flex-wrap gap-x-6 gap-y-1.5" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>
        <LegendItem swatch={<StatusDot color={METRIC_COLOR.rent} size={DOT_SWATCH_PX} />}>Dot: one rental listing. Point at, tap or Tab to a dot for its address.</LegendItem>
        <LegendItem swatch={<LineSwatch color={COLORS.accent} isDashed={false} />}>Solid line: this property ({rentEstimate !== null && rentEstimate > 0 ? `the rent used here and the ${isDemo ? "rent estimate" : "RentCast estimate"}` : "the rent used here"})</LegendItem>
        <LegendItem swatch={<LineSwatch color={COLORS.slate} isDashed />}>Dashed line: middle value of the listings</LegendItem>
      </ul>
      <div className="mt-3">
        <LookupLine
          source="RentCast rental listings"
          asOf={asOf}
          limitation={`These are advertised rents, not signed leases${withoutRent > 0 ? `; ${withoutRent} listing${withoutRent === 1 ? "" : "s"} with no advertised rent ${withoutRent === 1 ? "is" : "are"} left out` : ""}`}
          isDemo={isDemo}
        />
      </div>
    </div>
  );
}
