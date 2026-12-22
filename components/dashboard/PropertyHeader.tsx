"use client";

/**
 * components/dashboard/PropertyHeader.tsx
 *
 * The workspace's opening stage: the property, what it is worth, what it
 * costs and the verdict, over a full-width visual.
 *
 * The visual is the user's own photograph when they have added one (kept in
 * this browser). A synced property with coordinates also has a real,
 * interactive map of its location and comparables, and a switch between the
 * two. With neither, an architectural photograph stands in, captioned as
 * illustrative: the backend stores no listing photos and no building
 * geometry, so nothing here pretends to be the property itself.
 */

import dynamic from "next/dynamic";
import { useState } from "react";
import { prefersReducedMotion, scrollBehaviorFor } from "../../lib/motion";
import { DEMO_SUBJECT } from "../../lib/demo/demoSubject";
import { DEFAULT_ASSUMPTIONS } from "../../lib/premiumTypes";
import { verdictCapSentence } from "../../lib/verdictCopy";
import { askingPriceProvenance, describeFacts, livingAreaProvenance, mergeFacts, type FigureProvenance } from "../../lib/propertyFacts";
import { roundEstimate, type InvestmentAssessment } from "../../lib/workspaceAnalytics";
import AnimatedNumber from "./AnimatedNumber";
import { useAssumptions } from "./AssumptionsContext";
import ConnectPropertyCard from "./ConnectPropertyCard";
import { RATING_COPY, RELIABILITY_COPY } from "./InvestmentAssessmentPanel";
import ProvenanceTag from "./ProvenanceTag";
import { handleRadioKeys, radioTabIndex } from "./radioKeys";
import { COLORS, FONT_FAMILY, TINT, TYPE } from "./theme";
import { Eyebrow, PrimaryButton, TextAction, formatCurrency, formatEstimate } from "./ui";
import { usePropertyFacts } from "./usePropertyFacts";
import { useValuationEvidence, type AnalysisStatus, type ValuationEvidence } from "./useValuationEvidence";
import type { TabKey } from "./PremiumDashboard";
import PhotoButton from "./workspace/PhotoButton";
import { useOpenProperty } from "./workspace/useOpenProperty";
import { usePropertyPhoto } from "./workspace/usePropertyPhoto";

const ComparableSalesMap = dynamic(() => import("./ComparableSalesMap"), {
  ssr: false,
  loading: () => <div className="w-full h-full" style={{ backgroundColor: COLORS.paper }} />,
});

// Photo credit: Bailey Anselme (@pbanselme) on Unsplash -- Unsplash License.
// Same licensed photograph the marketing site already uses.
const photoUrl = (width: number) => `https://images.unsplash.com/photo-1558036117-15d82a90b9b1?auto=format&fit=crop&w=${width}&q=72`;
const ILLUSTRATIVE_PHOTO = {
  url: photoUrl(1800),
  srcSet: [640, 1080, 1800].map((width) => `${photoUrl(width)} ${width}w`).join(", "),
  // Cropped to a 260px-high box on phones, where the height decides the width needed: 260 x 1.6.
  sizes: "(min-width: 1024px) 1240px, max(100vw, 416px)",
  alt: "Illustrative photograph of a family home at golden hour",
};

export const ASSESSMENT_ANCHOR = "view-assessment";

/** A property kept in this browser: its price, rent and loan are the user's, the comparables around it are not. */
const OWN_STATUS = { label: "Your figures · sample comparables", color: COLORS.accent };
const STATUS_COPY: Record<AnalysisStatus, { label: string; color: string }> = {
  sample: { label: "Sample property · illustrative figures", color: COLORS.ochre },
  syncing: { label: "Syncing live data…", color: COLORS.ochre },
  failed: { label: "Live sync failed · using your numbers", color: COLORS.clay },
  synced: { label: "Live data · RentCast", color: COLORS.moss },
};

export function formatDate(iso: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "—" : d.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });
}

interface Characteristic {
  text: string;
  /** Where the fact came from. Left out for the sample property, whose facts are all illustrative. */
  provenance?: FigureProvenance | null;
}

function Characteristics({ items }: { items: Characteristic[] }) {
  if (items.length === 0) return null;
  // When every fact has the same source, say so once at the end instead of after each fact.
  const first = items[0].provenance;
  const isShared = items.every((item) => item.provenance?.kind === first?.kind && item.provenance?.label === first?.label);
  return (
    <ul className="flex flex-wrap items-center gap-y-2 text-sm" style={{ fontFamily: FONT_FAMILY.mono, color: COLORS.inkMuted }}>
      {items.map((item, i) => (
        <li key={item.text} className="flex items-center">
          {i > 0 && <span aria-hidden="true" className="mx-3 inline-block" style={{ width: 1, height: 12, backgroundColor: COLORS.lineStrong }} />}
          {item.text}
          {!isShared && item.provenance && <ProvenanceTag kind={item.provenance.kind} label={item.provenance.label} className="ml-2" />}
        </li>
      ))}
      {isShared && first && (
        <li className="flex items-center ml-3">
          <ProvenanceTag kind={first.kind} label={first.label} />
        </li>
      )}
    </ul>
  );
}

const PLATE_LABEL = { color: COLORS.ink, fontFamily: FONT_FAMILY.body, letterSpacing: "0.08em" };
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
          className="ws-chip px-3 h-8"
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
      src={ILLUSTRATIVE_PHOTO.url}
      srcSet={ILLUSTRATIVE_PHOTO.srcSet}
      sizes={ILLUSTRATIVE_PHOTO.sizes}
      alt={ILLUSTRATIVE_PHOTO.alt}
      width={1800}
      height={1125}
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
 * belongs to one home.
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
          <img src={photo.url} alt={`Your photo of ${title}`} width={1400} height={933} className="ws-hero-photo w-full h-full object-cover" />
        ) : (
          <IllustrativePhoto />
        )}
      </div>
      {/* Top right, clear of the map's zoom buttons (top left) and its credit (bottom right). */}
      <div className="absolute right-3 top-3 z-[1000] flex flex-col items-end gap-2 max-w-[calc(100%-4.5rem)]">
        {hasMap && photo.url && <VisualSwitch view={choice} onChange={setChoice} />}
        {showsMap && (
          <span className="text-[11px] uppercase px-2 py-1" style={{ ...PLATE_LABEL, backgroundColor: TINT.canvasScrim }}>
            Location · {marketData.comparables.length} comparables
          </span>
        )}
        {!showsMap && !photo.url && (
          <span className="text-[11px] uppercase px-2 py-1 text-right" style={{ ...PLATE_LABEL, backgroundColor: TINT.canvasScrim }}>Illustrative photograph, not this property</span>
        )}
      </div>
      {/* Replace and Remove act on the photo, so they are offered while it is the thing on screen. */}
      {propertyId !== null && !(showsMap && photo.url) && (
        <div className="absolute left-3 bottom-3 z-[1000]"><PhotoButton photo={photo} title={title} /></div>
      )}
    </>
  );
}

interface HeadlineFigureProps {
  label: string;
  children: React.ReactNode;
  note: React.ReactNode;
  delay: number;
  /** Where the figure came from; null when there is no figure to tag. */
  provenance: FigureProvenance | null;
}

function HeadlineFigure({ label, children, note, delay, provenance }: HeadlineFigureProps) {
  return (
    <div className="ws-enter py-4 sm:py-0 sm:px-6 first:sm:pl-0" style={{ animationDelay: `${delay}ms` }}>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mb-2">
        <Eyebrow className="">{label}</Eyebrow>
        {provenance && <ProvenanceTag kind={provenance.kind} label={provenance.label} />}
      </div>
      <span
        className="block tabular-nums"
        style={{ ...TYPE.pageTitle, fontSize: "clamp(1.5rem, 1.05rem + 1.05vw, 2.125rem)", color: COLORS.ink }}
      >
        {children}
      </span>
      <span className="block mt-2 text-xs leading-snug" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>{note}</span>
    </div>
  );
}

function valueNote(evidence: ValuationEvidence): string {
  if (evidence.estimatedValue === null) {
    return evidence.isSampleData ? "Include a comparable, or connect a property, to get an estimate." : "No estimate for this address yet.";
  }
  if (evidence.usingRealAvm) {
    const range = evidence.rangeLow !== null && evidence.rangeHigh !== null ? `Likely range ${formatEstimate(evidence.rangeLow)} to ${formatEstimate(evidence.rangeHigh)}` : null;
    const confidence = evidence.confidencePercent !== null ? `${evidence.confidencePercent}% confidence` : null;
    return [range, "Automated valuation", confidence].filter(Boolean).join(" · ");
  }
  return evidence.isSampleData ? "Implied by sample comparables, not a real valuation" : "Implied by real comparable listings";
}

interface PropertyHeaderProps {
  assessment: InvestmentAssessment;
  onNavigate: (tab: TabKey) => void;
  /** Opens the part of the page holding the assessment and scrolls to it; without it the header scrolls itself. */
  onShowAssessment?: () => void;
}

export default function PropertyHeader({ assessment, onNavigate, onShowAssessment }: PropertyHeaderProps) {
  const { assumptions, connectedProperty } = useAssumptions();
  const evidence = useValuationEvidence();
  const { property, propertyId, disconnect, marketData } = connectedProperty;
  const { id: openId, ownRecord } = useOpenProperty();
  const { facts: enteredFacts } = usePropertyFacts(openId);
  const status = ownRecord ? OWN_STATUS : STATUS_COPY[evidence.status];
  const rating = RATING_COPY[assessment.rating];
  const capSentence = verdictCapSentence(assessment);
  const reliability = RELIABILITY_COPY[assessment.reliability];

  const title = property ? property.address_line1 : ownRecord ? ownRecord.title : evidence.isSampleData ? "Sample property" : "Connected property";
  const subtitle = property
    ? `${property.city}, ${property.state} ${property.zip_code}`
    : ownRecord
      ? `${ownRecord.locality ? `${ownRecord.locality}. ` : ""}Calculated from your own figures.`
    : evidence.isSampleData
      ? "A demonstration home. Connect an address below to analyze a real one."
      : "Its details have not loaded yet.";

  // A property kept in this browser has only what the user entered; the sample home's details must not appear as its own.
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

  const perSqFt = assumptions.livingAreaSqft > 0 && !evidence.isStartingPrice && !evidence.isStartingArea ? `${formatCurrency(Math.round(assumptions.homeValue / assumptions.livingAreaSqft))} per sq ft · ` : "";
  const askingNote = `${perSqFt}${evidence.isPriceFromValuation ? "filled in from the automated valuation; enter the real asking price under My Properties, Investment" : evidence.isStartingPrice ? "Starting figure, not entered. Set the real price under My Properties, Investment" : "your input"}`;
  const liveRate = marketData?.mortgage_rate.current_rate_percent === assumptions.interestRatePercent ? " · live" : evidence.isSampleData ? "" : assumptions.interestRatePercent === DEFAULT_ASSUMPTIONS.interestRatePercent ? " · starting figure" : " · your input";

  // The assessment may sit in a tab that is not open; the page opens it first when it can.
  const scrollToAssessment = () => {
    if (onShowAssessment) {
      onShowAssessment();
      return;
    }
    document.getElementById(ASSESSMENT_ANCHOR)?.scrollIntoView({ behavior: scrollBehaviorFor(prefersReducedMotion()), block: "start" });
  };

  return (
    <section aria-labelledby="property-title">
      {/* Text and visual side by side on wide screens, visual first on narrow ones: the map is never under the type. */}
      <div className="ws-hero ws-panel relative overflow-hidden" style={{ backgroundColor: COLORS.paper }}>
        <div className="ws-hero-visual ws-hero-frame isolate relative overflow-hidden lg:order-2">
          <Visual key={openId ?? "sample"} status={evidence.status} propertyId={openId} title={title} />
        </div>

        <div className="relative min-w-0 flex flex-col justify-end px-5 py-7 md:px-10 md:py-10 lg:order-1">
          <div className="max-w-[760px]">
            <span className="ws-enter inline-flex items-center gap-2 text-[11px] mb-4" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted, letterSpacing: "0.04em" }}>
              <span aria-hidden="true" className="inline-block rounded-full" style={{ width: 7, height: 7, backgroundColor: status.color }} />
              {status.label}
            </span>

            <h1
              id="property-title"
              className="ws-enter"
              style={{ ...TYPE.heroFigure, color: COLORS.ink, animationDelay: "60ms" }}
            >
              {title}
            </h1>
            <p className="ws-enter mt-3 mb-4 text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted, animationDelay: "110ms" }}>{subtitle}</p>
            <div className="ws-enter" style={{ animationDelay: "150ms" }}><Characteristics items={characteristics} /></div>

            <div className="ws-hero-figures mt-8 pt-6 grid sm:grid-cols-3" style={{ borderTop: `1px solid ${COLORS.lineStrong}` }}>
              <HeadlineFigure label="Estimated value" note={valueNote(evidence)} delay={220} provenance={evidence.estimatedValue === null ? null : { kind: "estimate" }}>
                {evidence.estimatedValue === null ? "—" : <AnimatedNumber value={roundEstimate(evidence.estimatedValue)} format={formatCurrency} />}
              </HeadlineFigure>
              <HeadlineFigure label="Asking / purchase price" note={askingNote} delay={300} provenance={askingPriceProvenance({ ...evidence, isSampleData: evidence.isSampleData && ownRecord === null })}>
                <AnimatedNumber value={assumptions.homeValue} format={formatCurrency} />
              </HeadlineFigure>
              <HeadlineFigure
                label="Investment verdict"
                delay={380}
                provenance={evidence.isStartingPrice ? null : { kind: "estimate", label: "Modelled" }}
                note={evidence.isStartingPrice ? "A verdict on the starting figure would not be about this home." : <>Score {assessment.score}/100 · valuation reliability <span style={{ color: reliability.color }}>{reliability.label.toLowerCase()}</span></>}
              >
                {evidence.isStartingPrice ? <span style={{ color: COLORS.inkMuted }}>Enter a price</span> : <span style={{ color: rating.color }}>{rating.label}</span>}
              </HeadlineFigure>
            </div>

            <p className="ws-enter mt-6 text-sm leading-relaxed max-w-xl" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink, animationDelay: "460ms" }}>
              {!evidence.isStartingPrice && rating.line}
              {!evidence.isStartingPrice && capSentence !== null && ` ${capSentence}`}
              {evidence.isSampleData && (ownRecord ? " Your own figures, judged against sample comparables rather than real ones nearby." : " These are sample figures, not a real address.")}
            </p>

            <div className="ws-enter no-print mt-6 flex flex-wrap items-center gap-x-6 gap-y-3" style={{ animationDelay: "520ms" }}>
              <PrimaryButton onClick={scrollToAssessment}>See what drives the verdict</PrimaryButton>
              <TextAction onClick={() => onNavigate("valuation")}>Valuation evidence</TextAction>
              <TextAction onClick={() => onNavigate("financial")}>Adjust assumptions</TextAction>
              <TextAction onClick={() => onNavigate("export")}>Reports</TextAction>
              <TextAction onClick={() => onNavigate("properties")}>Switch property</TextAction>
              {propertyId && (
                <button type="button" onClick={disconnect} className="ws-link text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
                  Disconnect
                </button>
              )}
            </div>

            <p className="ws-enter mt-5 text-[11px]" style={{ fontFamily: FONT_FAMILY.mono, color: COLORS.inkMuted, animationDelay: "560ms" }}>
              {evidence.asOf ? `Valuation as of ${formatDate(evidence.asOf)} · mortgage rate used` : "Mortgage rate used"} {assumptions.interestRatePercent.toFixed(2)}%{liveRate}
            </p>
          </div>
        </div>
      </div>

      {evidence.status === "failed" && (
        <p role="status" className="mt-6 text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.clay }}>
          We couldn&apos;t sync live data for this address. Everything below keeps working on your own numbers; disconnect to try a
          different address.
        </p>
      )}

      {evidence.status === "syncing" && !connectedProperty.loadError && !connectedProperty.isSyncStalled && (
        <p role="status" className="mt-6 text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
          Syncing the automated valuation, square footage, comparable listings and today&apos;s mortgage rate — this can take
          a minute. Figures update automatically when it lands.
        </p>
      )}

      {!propertyId && (
        <div className="mt-8">
          <ConnectPropertyCard connectedProperty={connectedProperty} />
        </div>
      )}
    </section>
  );
}
