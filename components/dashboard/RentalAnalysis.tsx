"use client";

/**
 * components/dashboard/RentalAnalysis.tsx
 *
 * Rental Analysis section. Sourced market information (RentCast's rent
 * estimate for this address, its rental comparables and the recorded rent
 * history, with the advertised rents drawn as a distribution) is kept visibly
 * separate from modeled figures (the user's own rent assumption, the yield
 * and the short-let comparison). With no property connected
 * the sourced half shows labelled sample data, which can never be copied into
 * the user's model.
 */

import type { MarketIntelligence, RentalComparable } from "../../lib/api/client";
import { explainComparable } from "../../lib/comparableRelevance";
import { DEMO_SUBJECT } from "../../lib/demo/demoSubject";
import { figureKindOf } from "../../lib/figureKinds";
import { summarizeRentalComps } from "../../lib/rentalAnalytics";
import { rentToCheckAgainst } from "../../lib/rentEstimate";
import { formatMoment } from "../../lib/sourceMeta";
import { formatPercent } from "../../lib/chartScale";
import { WORKSPACE_ANCHORS } from "../../lib/workspaceNav";
import { useAssumptions } from "./AssumptionsContext";
import { Card, ChangingFigure, Notice, StatGrid, StatTile } from "./cards";
import FigureMark from "./FigureMark";
import { useInputProvenance } from "./Lever";
import LookupLine from "./LookupLine";
import { RentalTrendPanel } from "./MarketIntelligence";
import RentalStrategyComparison from "./RentalStrategyComparison";
import Fold from "./Fold";
import RentDistribution from "./RentDistribution";
import SourcedContent from "./SourcedContent";
import { DataTag } from "./states";
import { useDebouncedValue } from "./useDebouncedValue";
import { useInvestmentMetricsSource, useMarketIntelligenceSource, useRelevanceContext } from "./usePropertyData";
import { COLORS, SPACE, TYPE } from "./theme";
import { DataTable, PrimaryButton, SectionHeader, SourceNote, TextAction, formatCurrency, type DataTableColumn } from "./ui";
import { useValuationEvidence } from "./useValuationEvidence";
import { useWorkspaceMetrics } from "./useWorkspaceMetrics";
import { useIsSampleHome } from "./workspace/useOpenProperty";
import YieldLadder from "./YieldLadder";
import type { PanelProps } from "./PremiumDashboard";

function formatDate(value: string | null): string {
  return formatMoment(value) ?? (value || "unknown date");
}

const NONE = "—";
/** Keeps the address readable while a phone still shows the rent beside it, before any scrolling sideways. */
const COMPS_TABLE_MIN_WIDTH_PX = 640;
const COMPS_ADDRESS_MIN_WIDTH_PX = 180;
const COMPS_FIGURE_MIN_WIDTH_PX = 100;

function similarityOf({ correlation }: RentalComparable): string {
  if (correlation === null) return NONE;
  return `${Math.round(correlation <= 1 ? correlation * 100 : correlation)}%`;
}

function rentPerSqftOf({ listing_rent: rent, square_footage: size }: RentalComparable): string {
  return rent !== null && size ? `$${(rent / size).toFixed(2)}` : NONE;
}

function compColumns(subjectBeds: number | null, summaryOf: (comp: RentalComparable) => string): DataTableColumn<RentalComparable>[] {
  const matchesBeds = (comp: RentalComparable) => subjectBeds !== null && comp.bedrooms === subjectBeds;
  return [
    {
      key: "address",
      label: "Address",
      isRowHeader: true,
      minWidth: COMPS_ADDRESS_MIN_WIDTH_PX,
      cell: (comp) => (
        <>
          {comp.formatted_address}
          <span className="block mt-0.5" style={{ ...TYPE.source, color: COLORS.inkMuted }}>{summaryOf(comp)}</span>
        </>
      ),
    },
    { key: "rent", label: "Rent", isNumeric: true, color: COLORS.ink, cell: (comp) => (comp.listing_rent !== null ? formatCurrency(comp.listing_rent) : NONE) },
    { key: "perSqft", label: "$/sq ft/mo", isNumeric: true, minWidth: COMPS_FIGURE_MIN_WIDTH_PX, cell: rentPerSqftOf },
    {
      key: "rooms",
      label: "Beds · baths",
      isNumeric: true,
      minWidth: COMPS_FIGURE_MIN_WIDTH_PX,
      cell: (comp) => (
        <span style={matchesBeds(comp) ? { color: COLORS.moss, fontWeight: 600 } : undefined}>
          {comp.bedrooms ?? NONE} · {comp.bathrooms ?? NONE}
        </span>
      ),
    },
    { key: "size", label: "Size", isNumeric: true, cell: (comp) => (comp.square_footage ? `${comp.square_footage.toLocaleString("en-US")} sq ft` : NONE) },
    { key: "distance", label: "Distance", isNumeric: true, cell: (comp) => (comp.distance_miles !== null ? `${comp.distance_miles.toFixed(1)} mi` : NONE) },
    { key: "similarity", label: "Similarity", isNumeric: true, cell: similarityOf },
  ];
}

function RentalComps({ comps, subjectBeds, asOf, isDemo }: { comps: RentalComparable[]; subjectBeds: number | null; asOf: string | null; isDemo: boolean }) {
  const relevance = useRelevanceContext();
  if (comps.length === 0) {
    return (
      <p style={{ ...TYPE.body, color: COLORS.inkMuted }}>
        {asOf === null ? "No rent lookup has come back for this address yet, so there are no comparable rentals to show." : "RentCast returned no comparable rentals for this address."}
      </p>
    );
  }
  return (
    <>
      <DataTable
        caption="Comparable rentals"
        columns={compColumns(subjectBeds, (comp) => explainComparable(comp, relevance.subject, relevance.today, relevance.options).summary)}
        rows={comps}
        rowKey={(comp, index) => `${comp.formatted_address}-${index}`}
        minWidth={COMPS_TABLE_MIN_WIDTH_PX}
      />
      <LookupLine
        className="mt-3"
        source="RentCast rental listings"
        asOf={asOf}
        limitation="These are advertised rents, not signed leases. Bedroom counts in green match this property"
        isDemo={isDemo}
      />
    </>
  );
}

interface RentFiguresProps {
  marketIntelligence: MarketIntelligence;
  isDemo: boolean;
  rentEstimate: number | null;
  /** When the estimate is from and how sure it is, or why there is none. */
  estimateNote: string;
}

function RentFigures({ marketIntelligence, isDemo, rentEstimate, estimateNote }: RentFiguresProps) {
  const { assumptions } = useAssumptions();
  const { isStartingArea } = useValuationEvidence();
  const summary = summarizeRentalComps(marketIntelligence.rental_comparables, assumptions.livingAreaSqft);
  const impliedRent = isStartingArea ? null : summary?.impliedRent ?? null;
  return (
    <StatGrid label="What supports this rent" minWidth={210}>
      <StatTile label={isDemo ? "Rent estimate" : "RentCast rent estimate"} detail={estimateNote}>
        {rentEstimate !== null ? `${formatCurrency(rentEstimate)}/mo` : "Not yet"}
      </StatTile>
      <StatTile
        label="Rents of comparable rentals"
        detail={summary ? `Typical ${formatCurrency(summary.medianRent)} across ${summary.count} listing${summary.count === 1 ? "" : "s"}.` : "No rental listings returned."}
      >
        {summary ? `${formatCurrency(summary.lowRent)}–${formatCurrency(summary.highRent)}` : "None"}
      </StatTile>
      <StatTile label="Rent per sq ft" detail="Middle value of listings that report their size.">
        {summary?.medianRentPerSqft != null ? `$${summary.medianRentPerSqft.toFixed(2)}/mo` : NONE}
      </StatTile>
      <StatTile label="Implied rent for this property" detail={isStartingArea ? "Needs this property's living area, which is not known yet." : `Typical rent per sq ft × ${assumptions.livingAreaSqft.toLocaleString("en-US")} sq ft.`}>
        {impliedRent !== null ? `${formatCurrency(impliedRent)}/mo` : NONE}
      </StatTile>
    </StatGrid>
  );
}

/** Offers the sourced estimate when the model uses another rent. */
function EstimateOffer({ rentEstimate }: { rentEstimate: number }) {
  const { assumptions, setAssumption } = useAssumptions();
  if (Math.round(rentEstimate) === Math.round(assumptions.monthlyRent)) return null;
  return (
    <Notice
      title={
        <span>
          The rent used here is {formatCurrency(assumptions.monthlyRent)}/mo, {assumptions.monthlyRent > rentEstimate ? "above" : "below"} RentCast&apos;s estimate by{" "}
          {formatCurrency(Math.abs(assumptions.monthlyRent - rentEstimate))}.
        </span>
      }
      actions={<PrimaryButton size="sm" onClick={() => setAssumption("monthlyRent", Math.round(rentEstimate))}>Use {formatCurrency(rentEstimate)} in the figures</PrimaryButton>}
    />
  );
}

function RentEvidence({ marketIntelligence, isDemo }: { marketIntelligence: MarketIntelligence; isDemo: boolean }) {
  const { assumptions, connectedProperty } = useAssumptions();
  const rentMetrics = useInvestmentMetricsSource(useDebouncedValue(assumptions.downPaymentPercent));
  const metrics = rentMetrics.data;
  const comps = marketIntelligence.rental_comparables;
  const estimate = rentToCheckAgainst(metrics, connectedProperty.rentEstimate);
  const rentEstimate = estimate?.value ?? null;
  // The listings are saved with the estimate, never without it.
  const lookedUpOn = estimate?.asOf ?? null;
  const confidence = estimate?.confidence ?? null;
  const missingNote = rentMetrics.error ? "No rent estimate has loaded for this address yet." : rentMetrics.isLoading ? "Loading…" : "Not available with no cash invested.";
  const estimateNote = rentEstimate === null
    ? missingNote
    : `${isDemo ? "As of" : "Looked up"} ${formatDate(lookedUpOn)}${confidence !== null ? ` · ${Math.round(confidence * 100)}% confidence` : ""}.`;

  return (
    <div className={SPACE.stack}>
      <RentFigures marketIntelligence={marketIntelligence} isDemo={isDemo} rentEstimate={rentEstimate} estimateNote={estimateNote} />
      {!isDemo && rentEstimate !== null && <EstimateOffer rentEstimate={rentEstimate} />}

      <Card titleId="rent-spread-title" title="Where this property&apos;s rent sits among the listings">
        <RentDistribution comps={comps} rentAssumption={assumptions.monthlyRent} rentEstimate={rentEstimate} asOf={lookedUpOn} isDemo={isDemo} />
      </Card>

      <div className={SPACE.folds}>
        <Fold id={WORKSPACE_ANCHORS.rentalComparables} headingLevel={3} title={`Comparable rentals (${comps.length})`} detail="The listings behind these figures, with their rent, size and distance">
          <Card>
            <RentalComps comps={comps} subjectBeds={isDemo ? DEMO_SUBJECT.bedrooms : connectedProperty.property?.bedrooms ?? null} asOf={lookedUpOn} isDemo={isDemo} />
          </Card>
        </Fold>
        <Fold id={WORKSPACE_ANCHORS.rentTrend} headingLevel={3} title="Rent over time" detail="How this property’s rent estimate has moved, and what is not known about seasons">
          <Card>
            <RentalTrendPanel trend={marketIntelligence.rental_trend} isDemo={isDemo} />
            <div className="mt-3">
              <SourceNote>Seasons and empty nights are not shown: Evalative has no booking data, so it doesn&apos;t estimate them. Empty months is a figure you set.</SourceNote>
            </div>
          </Card>
        </Fold>
      </div>
    </div>
  );
}

function YieldSummary({ onNavigate }: PanelProps) {
  const { yields } = useWorkspaceMetrics();
  const { assumptions } = useAssumptions();
  const rentProvenance = useInputProvenance().monthlyRent;
  const isSampleHome = useIsSampleHome();
  return (
    <StatGrid label="Yield on your figures" minWidth={220}>
      <StatTile label="Rent used here" tag={<FigureMark kind={figureKindOf(rentProvenance, isSampleHome)} />} detail={<TextAction onClick={() => onNavigate("financial")}>Adjust in Investment returns</TextAction>}>
        <ChangingFigure value={assumptions.monthlyRent} format={(value) => `${formatCurrency(value)}/mo`} />
      </StatTile>
      <StatTile label="Gross yield" detail="Before any cost, on the purchase price.">
        {yields.grossYieldPercent.toFixed(1)}%
      </StatTile>
      <StatTile label="Net yield" detail="After empty months, management and running costs, on the total cost to buy.">
        {formatPercent(yields.netYieldPercent)}
      </StatTile>
    </StatGrid>
  );
}

export default function RentalAnalysis(props: PanelProps) {
  const metrics = useWorkspaceMetrics();
  const rentalEvidence = useMarketIntelligenceSource();

  return (
    <div className={SPACE.view}>
      <div>
        <SectionHeader level="view" eyebrow="Rental income" title="What could this property rent for?" />
        <YieldSummary {...props} />
      </div>

      <Card titleId="yield-ladder-title" title="From gross rent to cap rate" tag="Estimate">
        <YieldLadder metrics={metrics} />
      </Card>

      <section aria-labelledby="rent-evidence-title">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mb-4">
          <h2 id="rent-evidence-title" style={{ ...TYPE.sectionTitle, color: COLORS.ink }}>Rents nearby</h2>
          {rentalEvidence.source !== "none" && <DataTag kind={rentalEvidence.isDemo ? "Sample data" : "External data"} />}
        </div>
        <SourcedContent sourced={rentalEvidence} subject="rental evidence" onNavigate={props.onNavigate}>
          {(evidence, isDemo) => <RentEvidence marketIntelligence={evidence} isDemo={isDemo} />}
        </SourcedContent>
      </section>

      <Fold title="Yearly lease or short-term stays" detail="Compare the two on a nightly rate and occupancy you enter">
        <Card titleId="rental-strategy-title" title="Long-term or short-term renting" headingLevel={3} tag="Estimate">
          <RentalStrategyComparison metrics={metrics} />
        </Card>
      </Fold>
    </div>
  );
}
