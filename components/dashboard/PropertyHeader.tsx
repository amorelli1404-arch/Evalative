"use client";

/**
 * components/dashboard/PropertyHeader.tsx
 *
 * The compact block every analysis opens with: which property this is and
 * where its data comes from, the verdict with its score and the biggest
 * reason for it, what it is worth, what it costs and the one thing to do next, with a photograph or map beside it.
 *
 * The visual is the user's own photograph when they have added one (kept in
 * this browser). A synced property with coordinates also has a real,
 * interactive map of its location and comparables, and a switch between the
 * two. With neither, an architectural photograph stands in, captioned as
 * illustrative: the backend stores no listing photos and no building
 * geometry, so nothing here pretends to be the property itself.
 */

import dynamic from "next/dynamic";
import { useRef, useState } from "react";
import { propertySyncState } from "../../lib/api/client";
import { prefersReducedMotion, scrollBehaviorFor } from "../../lib/motion";
import { DEMO_SUBJECT } from "../../lib/demo/demoSubject";
import { DEFAULT_ASSUMPTIONS } from "../../lib/premiumTypes";
import { formatMoment } from "../../lib/sourceMeta";
import { VERDICT_SCOPE, VERDICT_SCOPE_NOTE, startingRentSentence, verdictCapSentence } from "../../lib/verdictCopy";
import { askingPriceProvenance, describeFacts, livingAreaProvenance, mergeFacts, type FigureProvenance } from "../../lib/propertyFacts";
import { roundEstimate, type AssessmentReason, type InvestmentAssessment } from "../../lib/workspaceAnalytics";
import AnimatedNumber from "./AnimatedNumber";
import { useAssumptions } from "./AssumptionsContext";
import AddedHome from "./addhome/AddedHome";
import ConnectPropertyCard, { focusAddressForm } from "./ConnectPropertyCard";
import { RATING_COPY, RELIABILITY_COPY } from "./InvestmentAssessmentPanel";
import ProvenanceTag from "./ProvenanceTag";
import { handleRadioKeys, radioTabIndex } from "./radioKeys";
import { StatusDot } from "./states";
import { EXAMPLE_PHOTO } from "./examplePhoto";
import { COLORS, TINT, TYPE, alpha } from "./theme";
import { FitFigure, Notice, SecondaryButton } from "./cards";
import { Collapse } from "./motion";
import { PrimaryButton, TextAction, formatCompactCurrency, formatCurrency } from "./ui";
import { usePropertyFacts } from "./usePropertyFacts";
import { noEstimateStep, useValuationEvidence, type AnalysisStatus, type ValuationEvidence } from "./useValuationEvidence";
import type { TabKey } from "./PremiumDashboard";
import PhotoButton from "./workspace/PhotoButton";
import { useOpenProperty } from "./workspace/useOpenProperty";
import { useWorkspace } from "./workspace/WorkspaceProvider";
import { usePropertyPhoto } from "./workspace/usePropertyPhoto";

const ComparableSalesMap = dynamic(() => import("./ComparableSalesMap"), {
  ssr: false,
  loading: () => <div className="w-full h-full" style={{ backgroundColor: COLORS.paper }} />,
});

export const ASSESSMENT_ANCHOR = "view-assessment";

/** A property typed in by hand: its price, rent and loan are the user's, and nothing has been looked up. */
const OWN_STATUS = { label: "Your figures", color: COLORS.accent };
const REFRESH_FAILED_STATUS = { label: "The latest refresh did not work", color: COLORS.ochre };
const STATUS_COPY: Record<AnalysisStatus, { label: string; color: string }> = {
  sample: { label: "Sample property · sample data", color: COLORS.ochre },
  syncing: { label: "Loading live data…", color: COLORS.ochre },
  failed: { label: "Live update failed · using your figures", color: COLORS.clay },
  synced: { label: "Live data · RentCast", color: COLORS.moss },
};

export function formatDate(iso: string | null): string {
  return formatMoment(iso) ?? "date not recorded";
}

interface Characteristic {
  text: string;
  /** Where the fact came from. Left out for the sample property, whose facts are all illustrative. */
  provenance?: FigureProvenance | null;
}

function Characteristics({ place, items }: { place: string; items: Characteristic[] }) {
  // When every fact has the same source, say so once at the end instead of after each fact.
  const first = items[0]?.provenance;
  const isShared = items.every((item) => item.provenance?.kind === first?.kind && item.provenance?.label === first?.label);
  return (
    // Each fact carries the rule on its left. The list is shifted by one rule and clipped, so a wrapped line never starts with one.
    <div className="overflow-hidden">
    <ul className="-ml-[11px] flex flex-wrap items-center gap-y-1" style={{ ...TYPE.body, lineHeight: 1.45, color: COLORS.inkMuted }}>
      <li className="pl-[11px] pr-2.5">{place}</li>
      {items.map((item) => (
        <li key={item.text} className="relative flex items-center pl-[11px] pr-2.5">
          <span aria-hidden="true" className="absolute left-0" style={{ width: 1, height: 12, backgroundColor: COLORS.lineStrong }} />
          {item.text}
          {!isShared && item.provenance && <ProvenanceTag kind={item.provenance.kind} label={item.provenance.label} className="ml-2" />}
        </li>
      ))}
      {isShared && first && (
        <li className="flex items-center pl-[11px]">
          <ProvenanceTag kind={first.kind} label={first.label} />
        </li>
      )}
    </ul>
    </div>
  );
}

const PLATE_LABEL = { ...TYPE.fieldLabel, fontWeight: 500, color: COLORS.ink, backgroundColor: TINT.canvasScrim, borderRadius: 6 };
const VISUAL_VIEWS = { photo: "Photo", map: "Map" } as const;
type VisualView = keyof typeof VISUAL_VIEWS;

function VisualSwitch({ view, onChange }: { view: VisualView; onChange: (view: VisualView) => void }) {
  return (
    <div role="radiogroup" aria-label="Show the photo or the map" onKeyDown={handleRadioKeys} className="no-print flex p-0.5" style={{ backgroundColor: TINT.canvasScrim, border: `1px solid ${COLORS.lineStrong}`, borderRadius: "var(--ws-radius)" }}>
      {(Object.keys(VISUAL_VIEWS) as VisualView[]).map((key, index) => (
        <button
          key={key}
          type="button"
          role="radio"
          aria-checked={view === key}
          tabIndex={radioTabIndex(view === key, index, true)}
          onClick={() => onChange(key)}
          className="ws-chip px-3 h-11"
          style={{ ...TYPE.caption, borderRadius: "var(--ws-radius)", color: view === key ? COLORS.ink : COLORS.inkMuted, backgroundColor: view === key ? COLORS.raised : "transparent" }}
        >
          {VISUAL_VIEWS[key]}
        </button>
      ))}
    </div>
  );
}

function IllustrativePhoto() {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- remote licensed photo, same pattern as components/marketing
    <img
      {...EXAMPLE_PHOTO}
      loading="eager"
      fetchPriority="high"
      className="ws-hero-photo w-full h-full object-cover"
      style={{ filter: "saturate(0.78) brightness(0.9)" }}
    />
  );
}

/**
 * Fills the stage: the user's photo first, then the real map when there is a
 * location, then the captioned photograph. Each is laid over the frame, so
 * switching never changes its size. Key it by property: the choice of view
 * belongs to one property.
 */
function Visual({ status, propertyId, title }: { status: AnalysisStatus; propertyId: string | null; title: string }) {
  const { marketData } = useAssumptions().connectedProperty;
  const photo = usePropertyPhoto(propertyId);
  const [choice, setChoice] = useState<VisualView>("photo");
  const latitude = marketData?.subject_latitude ?? null;
  const longitude = marketData?.subject_longitude ?? null;
  const hasMap = status === "synced" && marketData && latitude !== null && longitude !== null;
  const showsMap = hasMap && (photo.url === null || choice === "map");

  return (
    <>
      <div className="absolute inset-0">
        {showsMap ? (
          <ComparableSalesMap subjectLatitude={latitude} subjectLongitude={longitude} saleComparables={marketData.comparables} rentalComparables={[]} height="100%" />
        ) : photo.url ? (
          // eslint-disable-next-line @next/next/no-img-element -- an object URL for a file in this browser
          <img src={photo.url} alt={`Photo of ${title}`} width={1400} height={933} className="ws-hero-photo w-full h-full object-cover" />
        ) : (
          <IllustrativePhoto />
        )}
      </div>
      {/* Top right, clear of the map's zoom buttons (top left) and its credit (bottom right). */}
      <div className="absolute right-3 top-3 z-[1000] flex flex-col items-end gap-2" style={{ maxWidth: showsMap ? "calc(100% - 4.5rem)" : "calc(100% - 1.5rem)" }}>
        {hasMap && photo.url && <VisualSwitch view={choice} onChange={setChoice} />}
        {showsMap && (
          <span className="px-2 py-1" style={PLATE_LABEL}>
            Location · {marketData.comparables.length} comparables
          </span>
        )}
        {!showsMap && !photo.url && (
          <span className="px-2 py-1 text-right" style={PLATE_LABEL}>Example photograph, not this property</span>
        )}
      </div>
      {/* Replace and Remove act on the photo, so they are offered while it is the thing on screen. */}
      {propertyId !== null && !(showsMap && photo.url) && (
        <div className={`absolute left-3 z-[1000] ${showsMap ? "bottom-7 lg:max-xl:bottom-11" : "bottom-3"}`}><PhotoButton photo={photo} title={title} /></div>
      )}
    </>
  );
}

interface HeadlineFigureProps {
  label: string;
  children: React.ReactNode;
  note: React.ReactNode;
  /** Where the figure came from; null when there is no figure to tag. */
  provenance: FigureProvenance | null;
  /** The verdict's own color, which sets its cell apart from the two prices. */
  tint?: string;
}

function HeadlineFigure({ label, children, note, provenance, tint }: HeadlineFigureProps) {
  return (
    <div className="ws-hero-figure min-w-0" style={tint ? { backgroundColor: alpha(tint, 0.1), borderColor: alpha(tint, 0.4) } : undefined}>
      <dt className="flex flex-wrap items-center gap-x-2 gap-y-1" style={{ ...TYPE.fieldLabel, color: COLORS.inkMuted }}>
        <span>{label}</span>
        {provenance && <ProvenanceTag kind={provenance.kind} label={provenance.label} className={provenance.kind === "estimate" && !provenance.label ? "ws-hero-tag-spare" : undefined} />}
      </dt>
      <dd className="mt-1 tabular-nums" style={{ ...TYPE.heroFigure, fontSize: "clamp(1.625rem, 1.2rem + 0.95vw, 2.125rem)", color: COLORS.ink }}>{children}</dd>
      <dd className="mt-1" style={{ ...TYPE.caption, lineHeight: 1.4, color: COLORS.inkMuted }}>{note}</dd>
    </div>
  );
}

function valueNote(evidence: ValuationEvidence, canConnect: boolean, isOwn: boolean): string {
  if (isOwn) return noEstimateStep(canConnect);
  if (evidence.estimatedValue === null) {
    return evidence.isSampleData ? `Include a comparable${canConnect ? ", or connect a property," : ""} to get an estimate.` : "No estimate for this address yet.";
  }
  if (evidence.usingRealAvm) {
    const range = evidence.rangeLow !== null && evidence.rangeHigh !== null ? `${formatCompactCurrency(evidence.rangeLow)} to ${formatCompactCurrency(evidence.rangeHigh)}` : null;
    const confidence = evidence.confidencePercent !== null ? `${evidence.confidencePercent}% confidence` : null;
    return ["Computer estimate", range, confidence].filter(Boolean).join(" · ");
  }
  const source = evidence.isSampleData ? "Worked out from sample comparables" : "Worked out from the asking prices of comparable listings";
  // The comparables are scaled by the living area, so one nobody has entered is named.
  if (evidence.isStartingArea) return `${source}, scaled to a starting size`;
  return evidence.isSampleData ? `${source}, not a real valuation` : source;
}

/** The strongest reason that points the way the verdict does; in the middle band, simply the strongest one. */
function biggestReason({ rating }: InvestmentAssessment, ranked: readonly AssessmentReason[]): AssessmentReason | null {
  const direction = rating === "buy" ? "for" : rating === "avoid" ? "against" : null;
  return ranked.find((reason) => direction === null || reason.direction === direction) ?? ranked[0] ?? null;
}

interface PropertyHeaderProps {
  assessment: InvestmentAssessment;
  /** What the score rests on, strongest first. */
  rankedReasons: readonly AssessmentReason[];
  onNavigate: (tab: TabKey) => void;
  /** Opens the part of the page holding the assessment and scrolls to it; without it the header scrolls itself. */
  onShowAssessment?: () => void;
}

export default function PropertyHeader({ assessment, rankedReasons, onNavigate, onShowAssessment }: PropertyHeaderProps) {
  const { assumptions, connectedProperty } = useAssumptions();
  const evidence = useValuationEvidence();
  const { property, propertyId, disconnect, marketData } = connectedProperty;
  const { id: openId, ownRecord } = useOpenProperty();
  const { facts: enteredFacts } = usePropertyFacts(openId);
  const isRefreshFailed = property !== undefined && propertySyncState(property) === "synced_refresh_failed";
  const status = ownRecord ? OWN_STATUS : isRefreshFailed ? REFRESH_FAILED_STATUS : STATUS_COPY[evidence.status];
  const figuresFrom = evidence.status === "synced" ? formatMoment(property?.last_synced_at) : null;
  const valuedOn = evidence.asOf === null ? null : formatDate(evidence.asOf);
  const rating = RATING_COPY[assessment.rating];
  const capSentence = evidence.isStartingPrice ? null : verdictCapSentence(assessment, ownRecord !== null);
  const reliability = RELIABILITY_COPY[assessment.reliability];
  const reason = evidence.isStartingPrice ? null : biggestReason(assessment, rankedReasons);

  const title = property ? property.address_line1 : ownRecord ? ownRecord.title : evidence.isSampleData ? "Sample property" : "Connected property";
  const subtitle = property
    ? `${property.city}, ${property.state} ${property.zip_code}`
    : ownRecord
      ? ownRecord.locality || "Calculated from your figures"
    : evidence.isSampleData
      ? "An example property"
      : "Its details have not loaded yet.";

  // A property kept in this browser has only what the user entered; the sample property's details must not appear as its own.
  // The sample property shows DEMO_SUBJECT as it is, untagged; a real one shows what the sync
  // gave, then what the user recorded for it in this browser, each marked with where it came from.
  const isSampleHome = evidence.isSampleData && !ownRecord;
  const specs = ownRecord ? {} : evidence.isSampleData
    ? DEMO_SUBJECT
    : { propertyType: property?.property_type, bedrooms: property?.bedrooms, bathrooms: property?.bathrooms, yearBuilt: property?.year_built };
  const factLines = describeFacts(mergeFacts(specs, isSampleHome ? {} : enteredFacts)).map((line): Characteristic & { key: string } => ({
    key: line.key,
    text: line.text,
    provenance: isSampleHome ? null : { kind: line.provenance },
  }));
  const livingArea: Characteristic = {
    text: evidence.isStartingArea ? "Size not known yet" : `${assumptions.livingAreaSqft.toLocaleString("en-US")} sq ft`,
    provenance: ownRecord ? (evidence.isStartingArea ? null : { kind: "entered" }) : livingAreaProvenance({ isSampleData: evidence.isSampleData, isStartingArea: evidence.isStartingArea, syncedSqft: property?.living_area_sqft, usedSqft: assumptions.livingAreaSqft }),
  };
  // Living area keeps its place: after type, bedrooms and bathrooms, before the year built.
  const isBeforeArea = (line: { key: string }) => line.key !== "yearBuilt" && line.key !== "lotSizeSqft";
  const characteristics: Characteristic[] = [...factLines.filter(isBeforeArea), livingArea, ...factLines.filter((line) => !isBeforeArea(line))];

  // The note under the figure says the rest; a longer tag would push the figure out of line with the two beside it.
  const askingProvenance = askingPriceProvenance({ ...evidence, isSampleData: evidence.isSampleData && ownRecord === null });
  const perSqFt = assumptions.livingAreaSqft > 0 && !evidence.isStartingPrice && !evidence.isStartingArea ? `${formatCurrency(Math.round(assumptions.homeValue / assumptions.livingAreaSqft))} per sq ft · ` : "";
  const askingNote = `${perSqFt}${evidence.isPriceFromValuation ? "filled in from the valuation, not the real list price" : evidence.isStartingPrice ? "Starting figure, not entered yet" : isSampleHome && assumptions.homeValue === DEFAULT_ASSUMPTIONS.homeValue ? "sample price" : perSqFt ? "your input" : "Your input"}`;
  const liveRate = marketData?.mortgage_rate.current_rate_percent === assumptions.interestRatePercent ? " · live" : propertyId === null ? "" : assumptions.interestRatePercent === DEFAULT_ASSUMPTIONS.interestRatePercent ? " · starting figure" : " · your input";

  // The assessment may sit in a tab that is not open; the page opens it first when it can.
  const scrollToAssessment = () => {
    if (onShowAssessment) {
      onShowAssessment();
      return;
    }
    document.getElementById(ASSESSMENT_ANCHOR)?.scrollIntoView({ behavior: scrollBehaviorFor(prefersReducedMotion()), block: "start" });
  };

  // One thing to do next, for the state this property is in. Everything else is a second choice.
  const [isFormOpen, setIsFormOpen] = useState(false);
  const isSample = propertyId === null && ownRecord === null;
  const { canConnect } = useWorkspace();
  const [addedNotice, setAddedNotice] = useState("");
  const addedNoticeRef = useRef<HTMLParagraphElement>(null);
  const closeAdded = (message: string) => {
    setIsFormOpen(false);
    setAddedNotice(message);
    window.requestAnimationFrame(() => addedNoticeRef.current?.focus());
  };
  const openForm = () => {
    setIsFormOpen(true);
    focusAddressForm();
  };
  const lookUp = () => {
    onNavigate("properties");
    focusAddressForm();
  };
  const primary = isSample
    ? canConnect
      ? { label: "Analyze a property", run: openForm }
      : { label: "Enter a property's figures", run: () => onNavigate("properties") }
    : evidence.isStartingPrice
      ? { label: "Enter the list price", run: () => onNavigate("financial") }
      : ownRecord !== null
        ? canConnect
          ? { label: "Look up the address", run: lookUp }
          : { label: "Start a valuation", run: () => onNavigate("valuations") }
        : { label: "See what drives the verdict", run: scrollToAssessment };

  return (
    <section aria-labelledby="property-title">
      {/* Text and visual side by side on wide screens, visual first on narrow ones: the map is never under the type. */}
      <div className="ws-hero ws-panel relative overflow-hidden">
        <div className="ws-hero-visual isolate relative overflow-hidden lg:order-2">
          <Visual key={openId ?? "sample"} status={evidence.status} propertyId={openId} title={title} />
        </div>

        <div className="ws-hero-text relative min-w-0 p-4 md:px-5 lg:order-1">
          <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1">
            <p className="flex flex-wrap items-center gap-x-2" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>
              <StatusDot color={status.color} size={8} />
              <span style={{ fontWeight: 600, color: COLORS.ink }}>{status.label}</span>
              {figuresFrom !== null && <span>Figures from {figuresFrom}</span>}
              {valuedOn !== null && valuedOn !== figuresFrom && <span>Valued {valuedOn}</span>}
              <span>Mortgage rate {assumptions.interestRatePercent.toFixed(2)}%{liveRate}</span>
            </p>
            <div className="no-print flex items-center gap-4">
              {/* On a phone the property chooser sits right above this, so the second way to it is left out. */}
              <span className="hidden sm:inline"><TextAction onClick={() => onNavigate("properties")}>Switch property</TextAction></span>
              {propertyId && <TextAction onClick={disconnect}>Disconnect</TextAction>}
            </div>
          </div>

          <h1 id="property-title" className="mt-1 break-words" style={{ ...TYPE.pageTitle, color: COLORS.ink }}>{title}</h1>
          <div className="mt-1"><Characteristics place={subtitle} items={characteristics} /></div>

          <dl className="ws-hero-figures mt-3">
            <HeadlineFigure
              label="Investment verdict"
              tint={evidence.isStartingPrice ? COLORS.slate : rating.color}
              provenance={evidence.isStartingPrice ? null : { kind: "estimate" }}
              note={evidence.isStartingPrice ? "A verdict on the starting figure would not be about this property." : <>Reliability of the value: <span style={{ color: reliability.color }}>{reliability.label.toLowerCase()}</span></>}
            >
              {evidence.isStartingPrice ? <span style={{ color: COLORS.inkMuted }}>Not yet</span> : (
                <span className="flex flex-wrap items-baseline gap-x-3">
                  <span style={{ color: rating.color }}>{rating.label} <span style={TYPE.subTitle}>{VERDICT_SCOPE}</span></span>
                  <span style={TYPE.stat}><span className="sr-only">Score </span>{assessment.score}<span style={{ ...TYPE.body, color: COLORS.inkMuted }}>/100</span></span>
                </span>
              )}
            </HeadlineFigure>
            <HeadlineFigure label="Estimated value" note={valueNote(evidence, canConnect, ownRecord !== null)} provenance={evidence.estimatedValue === null ? null : { kind: "estimate", label: evidence.isSampleData ? "Sample data" : undefined }}>
              {evidence.estimatedValue === null ? <span style={{ ...TYPE.subTitle, color: COLORS.inkMuted }}>No estimate yet</span> : <FitFigure text={formatCurrency(roundEstimate(evidence.estimatedValue))}><AnimatedNumber value={roundEstimate(evidence.estimatedValue)} format={formatCurrency} /></FitFigure>}
            </HeadlineFigure>
            <HeadlineFigure label="List price" note={askingNote} provenance={evidence.isPriceFromValuation && askingProvenance ? { kind: askingProvenance.kind } : askingProvenance}>
              <FitFigure text={formatCurrency(assumptions.homeValue)}><AnimatedNumber value={assumptions.homeValue} format={formatCurrency} /></FitFigure>
            </HeadlineFigure>
          </dl>

          <p className="mt-2.5 max-w-3xl" style={{ ...TYPE.body, lineHeight: 1.5, color: COLORS.ink }}>
            {reason !== null && <><span style={{ fontWeight: 600 }}>Biggest reason: {reason.text}</span>{" "}</>}
            {evidence.isStartingPrice ? "Enter the list price to get a verdict on this property." : `${rating.line} ${VERDICT_SCOPE_NOTE}`}
            {capSentence !== null && ` ${capSentence}`}
            {evidence.isStartingRent && !evidence.isStartingPrice && ` ${startingRentSentence(assumptions.monthlyRent)}`}
            {/* The reason for a cap already says that the value is not known. */}
            {capSentence === null && ownRecord !== null && " These are your figures. The price has not been compared with other homes."}
          </p>

          <div className="no-print mt-3 flex flex-wrap items-center gap-2">
            <PrimaryButton onClick={primary.run}>{primary.label}</PrimaryButton>
            {primary.run !== scrollToAssessment && <SecondaryButton size="md" onClick={scrollToAssessment}>What drives the verdict</SecondaryButton>}
            <SecondaryButton size="md" onClick={() => onNavigate("financial")}>Adjust figures</SecondaryButton>
            <SecondaryButton size="md" onClick={() => onNavigate("export")}>Reports</SecondaryButton>
          </div>
        </div>
      </div>

      {isSample && canConnect && (
        <Collapse isOpen={isFormOpen}>
          <div className="ws-panel mt-3 p-4 md:p-5"><ConnectPropertyCard connectedProperty={connectedProperty} /></div>
        </Collapse>
      )}

      {connectedProperty.addedId !== null && <div className="mt-3"><AddedHome onClosed={closeAdded} /></div>}
      <p ref={addedNoticeRef} role="status" tabIndex={-1} className={addedNotice === "" ? "sr-only" : "no-print mt-3 px-1"} style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{addedNotice}</p>

      {evidence.status === "syncing" && connectedProperty.addedId === null && !connectedProperty.loadError && !connectedProperty.isSyncStalled && (
        <Notice role="status" tone="accent" title="Loading live data for this address" className="mt-3">
          The estimated value, rent, size and comparables can take a minute. The figures update on their own when they arrive.
        </Notice>
      )}
    </section>
  );
}
