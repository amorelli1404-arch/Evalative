"use client";

/**
 * components/dashboard/PropertyHeader.tsx
 *
 * The workspace's opening stage: the property, what it is worth, what it
 * costs and the verdict, over a full-width visual.
 *
 * The backend stores no listing photos and no building geometry, so the
 * visual is honest about that: a synced property with coordinates gets a
 * real, interactive map of its location and comparables; anything else gets
 * an architectural photograph captioned as illustrative. Nothing here
 * pretends to be the property itself, and there is no 3D model because
 * there is no real model to show.
 */

import dynamic from "next/dynamic";
import { prefersReducedMotion, scrollBehaviorFor } from "../../lib/motion";
import { DEMO_SUBJECT } from "../../lib/demo/demoSubject";
import { DEFAULT_ASSUMPTIONS } from "../../lib/premiumTypes";
import { roundEstimate, type InvestmentAssessment } from "../../lib/workspaceAnalytics";
import AnimatedNumber from "./AnimatedNumber";
import { useAssumptions } from "./AssumptionsContext";
import ConnectPropertyCard from "./ConnectPropertyCard";
import { RATING_COPY, RELIABILITY_COPY } from "./InvestmentAssessmentPanel";
import { COLORS, FONT_FAMILY, TINT } from "./theme";
import { Eyebrow, PrimaryButton, TextAction, formatCurrency } from "./ui";
import { useValuationEvidence, type AnalysisStatus, type ValuationEvidence } from "./useValuationEvidence";
import type { TabKey } from "./PremiumDashboard";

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

function Characteristics({ items }: { items: string[] }) {
  if (items.length === 0) return null;
  return (
    <ul className="flex flex-wrap items-center gap-y-1 text-sm" style={{ fontFamily: FONT_FAMILY.mono, color: COLORS.inkMuted }}>
      {items.map((item, i) => (
        <li key={item} className="flex items-center">
          {i > 0 && <span aria-hidden="true" className="mx-3 inline-block" style={{ width: 1, height: 12, backgroundColor: COLORS.lineStrong }} />}
          {item}
        </li>
      ))}
    </ul>
  );
}

/** Fills the stage: the real map when there is a location, the captioned photograph otherwise. */
function Visual({ status }: { status: AnalysisStatus }) {
  const { connectedProperty } = useAssumptions();
  const md = connectedProperty.marketData;
  const hasCoords = status === "synced" && md?.subject_latitude != null && md?.subject_longitude != null;
  const caption = "absolute right-4 bottom-3 z-[1000] text-[10px] uppercase";
  const captionStyle = { color: COLORS.ink, fontFamily: FONT_FAMILY.body, letterSpacing: "0.14em" };

  if (hasCoords && md) {
    return (
      <>
        <ComparableSalesMap
          subjectLatitude={md.subject_latitude as number}
          subjectLongitude={md.subject_longitude as number}
          saleComparables={md.comparables}
          rentalComparables={[]}
        />
        <span className={`${caption} px-2 py-1`} style={{ ...captionStyle, backgroundColor: TINT.canvasScrim }}>
          Location · {md.comparables.length} comparables
        </span>
      </>
    );
  }

  return (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element -- remote licensed photo, same pattern as components/marketing */}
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
      <span className={caption} style={{ ...captionStyle, opacity: 0.85 }}>Illustrative photograph — not this property</span>
    </>
  );
}

function HeadlineFigure({ label, children, note, delay }: { label: string; children: React.ReactNode; note: React.ReactNode; delay: number }) {
  return (
    <div className="ws-enter py-4 sm:py-0 sm:px-6 first:sm:pl-0" style={{ animationDelay: `${delay}ms` }}>
      <Eyebrow>{label}</Eyebrow>
      <span
        className="block tabular-nums"
        style={{ fontFamily: FONT_FAMILY.display, fontWeight: 500, fontSize: "clamp(1.9rem, 1.3rem + 1.7vw, 2.9rem)", lineHeight: 1.02, letterSpacing: "-0.02em", color: COLORS.ink }}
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
  if (evidence.usingRealAvm) return evidence.confidencePercent !== null ? `Automated valuation · ${evidence.confidencePercent}% confidence` : "Automated valuation";
  return evidence.isSampleData ? "Implied by sample comparables, not a real valuation" : "Implied by real comparable listings";
}

interface PropertyHeaderProps {
  assessment: InvestmentAssessment;
  onNavigate: (tab: TabKey) => void;
}

export default function PropertyHeader({ assessment, onNavigate }: PropertyHeaderProps) {
  const { assumptions, connectedProperty } = useAssumptions();
  const evidence = useValuationEvidence();
  const { property, propertyId, disconnect, marketData } = connectedProperty;
  const status = STATUS_COPY[evidence.status];
  const rating = RATING_COPY[assessment.rating];
  const reliability = RELIABILITY_COPY[assessment.reliability];

  const title = property ? property.address_line1 : evidence.isSampleData ? "Sample property" : "Connected property";
  const subtitle = property
    ? `${property.city}, ${property.state} ${property.zip_code}`
    : evidence.isSampleData
      ? "A demonstration home. Connect an address below to analyse a real one."
      : "Its details have not loaded yet.";

  const specs = evidence.isSampleData
    ? DEMO_SUBJECT
    : { propertyType: property?.property_type, bedrooms: property?.bedrooms, bathrooms: property?.bathrooms, yearBuilt: property?.year_built };
  const characteristics = [
    specs.propertyType ?? null,
    specs.bedrooms != null ? `${specs.bedrooms} bd` : null,
    specs.bathrooms != null ? `${specs.bathrooms} ba` : null,
    evidence.isStartingArea ? "Size not known yet" : `${assumptions.livingAreaSqft.toLocaleString("en-US")} sq ft`,
    specs.yearBuilt != null ? `Built ${specs.yearBuilt}` : null,
  ].filter((v): v is string => v !== null);

  const perSqFt = assumptions.livingAreaSqft > 0 && !evidence.isStartingPrice && !evidence.isStartingArea ? `${formatCurrency(Math.round(assumptions.homeValue / assumptions.livingAreaSqft))} per sq ft · ` : "";
  const askingNote = `${perSqFt}${evidence.isPriceFromValuation ? "filled in from the automated valuation; enter the real asking price under My Properties, Investment" : evidence.isStartingPrice ? "Starting figure, not entered. Set the real price under My Properties, Investment" : "your input"}`;
  const liveRate = marketData?.mortgage_rate.current_rate_percent === assumptions.interestRatePercent ? " · live" : evidence.isSampleData ? "" : assumptions.interestRatePercent === DEFAULT_ASSUMPTIONS.interestRatePercent ? " · starting figure" : " · your input";

  const scrollToAssessment = () => document.getElementById(ASSESSMENT_ANCHOR)?.scrollIntoView({ behavior: scrollBehaviorFor(prefersReducedMotion()), block: "start" });

  return (
    <section aria-labelledby="property-title">
      <div className="ws-hero relative overflow-hidden" style={{ backgroundColor: COLORS.paper }}>
        <div className="ws-hero-visual relative lg:absolute lg:inset-0">
          <Visual status={evidence.status} />
        </div>
        {/* Scrims keep the type readable; they ignore the pointer so the map underneath stays usable. */}
        <div className="ws-hero-scrim hidden lg:block absolute inset-0 pointer-events-none z-[900]" aria-hidden="true" />

        <div className="relative z-[1000] pointer-events-none lg:min-h-[inherit] flex flex-col justify-end px-5 py-7 md:px-10 md:py-10">
          <div className="pointer-events-auto max-w-[760px]">
            <span className="ws-enter inline-flex items-center gap-2 text-[11px] mb-4" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted, letterSpacing: "0.04em" }}>
              <span aria-hidden="true" className="inline-block rounded-full" style={{ width: 7, height: 7, backgroundColor: status.color }} />
              {status.label}
            </span>

            <h1
              id="property-title"
              className="ws-enter"
              style={{ fontFamily: FONT_FAMILY.display, fontWeight: 500, fontSize: "clamp(2.2rem, 1.4rem + 2.6vw, 3.9rem)", lineHeight: 1.0, letterSpacing: "-0.02em", color: COLORS.ink, animationDelay: "60ms" }}
            >
              {title}
            </h1>
            <p className="ws-enter mt-3 mb-4 text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted, animationDelay: "110ms" }}>{subtitle}</p>
            <div className="ws-enter" style={{ animationDelay: "150ms" }}><Characteristics items={characteristics} /></div>

            <div className="ws-hero-figures mt-8 pt-6 grid sm:grid-cols-3" style={{ borderTop: `1px solid ${COLORS.lineStrong}` }}>
              <HeadlineFigure label="Estimated value" note={valueNote(evidence)} delay={220}>
                {evidence.estimatedValue === null ? "—" : <AnimatedNumber value={roundEstimate(evidence.estimatedValue)} format={formatCurrency} />}
              </HeadlineFigure>
              <HeadlineFigure label="Asking / purchase price" note={askingNote} delay={300}>
                <AnimatedNumber value={assumptions.homeValue} format={formatCurrency} />
              </HeadlineFigure>
              <HeadlineFigure
                label="Investment verdict"
                delay={380}
                note={evidence.isStartingPrice ? "A verdict on the starting figure would not be about this home." : <>Score {assessment.score}/100 · valuation reliability <span style={{ color: reliability.color }}>{reliability.label.toLowerCase()}</span></>}
              >
                {evidence.isStartingPrice ? <span style={{ color: COLORS.inkMuted }}>Enter a price</span> : <span style={{ color: rating.color }}>{rating.label}</span>}
              </HeadlineFigure>
            </div>

            <p className="ws-enter mt-6 text-sm leading-relaxed max-w-xl" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink, animationDelay: "460ms" }}>
              {!evidence.isStartingPrice && rating.line}
              {!evidence.isStartingPrice && assessment.isCapped && " Capped from Buy because the valuation evidence is thin."}
              {evidence.isSampleData && " These are sample figures, not a real address."}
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
          We couldn&apos;t sync live data for this address. Check again above, or disconnect to try a different one — everything below keeps
          working on your own numbers meanwhile.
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
