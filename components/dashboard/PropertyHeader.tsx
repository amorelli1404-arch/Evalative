"use client";

/**
 * components/dashboard/PropertyHeader.tsx
 *
 * The top of the workspace, and the one place where the homepage's materials
 * lie on the desk: a sheet of paper with the property, the verdict with its
 * score on a brass gauge, and the price everything else is measured against
 * on the drums of an adding machine. Beside it, where the home is.
 *
 * The backend stores no listing photos, so the visual is honest about
 * that: a synced property with coordinates gets a real map of its actual
 * location and comparables; anything else gets an architectural photograph
 * captioned as illustrative -- never presented as the property itself.
 */

import dynamic from "next/dynamic";
import Image from "next/image";
import { PHOTOS } from "../marketing/chapters/photos";
import DrumNumber from "../marketing/numbers/DrumNumber";
import "../marketing/evening.css";
import { useAssumptions } from "./AssumptionsContext";
import ConnectPropertyCard from "./ConnectPropertyCard";
import { AssessmentVerdict } from "./InvestmentAssessmentPanel";
import { COLORS, FONT_FAMILY, SHEET } from "./theme";
import { HAS_DATA_SERVICE, TextAction, formatCurrency } from "./ui";
import type { AnalysisStatus } from "./useValuationEvidence";
import { useWorkspaceMetrics } from "./useWorkspaceMetrics";
import type { TabKey } from "./PremiumDashboard";

const ComparableSalesMap = dynamic(() => import("./ComparableSalesMap"), {
  ssr: false,
  loading: () => <div className="w-full h-full" style={{ backgroundColor: COLORS.paper }} />,
});

/** The sample needs none: its name and the line under it say what it is. */
const STATUS_COPY: Record<Exclude<AnalysisStatus, "sample">, { label: string; color: string }> = {
  syncing: { label: "Syncing live data…", color: SHEET.ochre },
  failed: { label: "Live sync failed, using your numbers", color: SHEET.clay },
  synced: { label: "Live data from RentCast", color: SHEET.moss },
};

function formatDate(iso: string | null): string {
  if (!iso) return "Not available";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "Not available" : d.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });
}

function Visual({ status }: { status: AnalysisStatus }) {
  const { connectedProperty } = useAssumptions();
  const md = connectedProperty.marketData;
  const hasCoords = status === "synced" && md?.subject_latitude != null && md?.subject_longitude != null;

  if (hasCoords && md) {
    return (
      <figure className="ws-visual ws-visual--map">
        <ComparableSalesMap
          subjectLatitude={md.subject_latitude as number}
          subjectLongitude={md.subject_longitude as number}
          saleComparables={md.comparables}
          rentalComparables={[]}
        />
        <figcaption>Location and {md.comparables.length} comparables</figcaption>
      </figure>
    );
  }

  return (
    <figure className="ws-visual">
      {/* One of the site's own photos (credits: public/hero/CREDITS.md). */}
      <Image
        src={PHOTOS.farmhouse.src}
        alt="A white farmhouse with a porch, in the evening"
        width={PHOTOS.farmhouse.width}
        height={PHOTOS.farmhouse.height}
        sizes="(min-width: 1024px) 560px, 100vw"
        quality={60}
      />
      <figcaption>Illustrative photograph, not this property</figcaption>
    </figure>
  );
}

export default function PropertyHeader({ onNavigate }: { onNavigate: (tab: TabKey) => void }) {
  const { assumptions, connectedProperty } = useAssumptions();
  const { evidence, assessment } = useWorkspaceMetrics();
  const { property, propertyId, disconnect, marketData } = connectedProperty;
  const status = evidence.status === "sample" ? null : STATUS_COPY[evidence.status];

  const title = property ? property.address_line1 : "Sample property";
  const subtitle = property
    ? `${property.city}, ${property.state} ${property.zip_code}`
    : `A demonstration home with illustrative figures.${HAS_DATA_SERVICE ? " Connect an address below to analyze a real one." : ""}`;

  const characteristics = [
    property?.bedrooms != null ? `${property.bedrooms} bd` : null,
    property?.bathrooms != null ? `${property.bathrooms} ba` : null,
    `${assumptions.livingAreaSqft.toLocaleString("en-US")} sq ft`,
    property?.year_built != null ? `Built ${property.year_built}` : null,
  ].filter((v): v is string => v !== null);

  const seededFromAvm =
    evidence.status === "synced" && marketData?.current_avm_value != null && marketData.current_avm_value === assumptions.homeValue;

  return (
    <section aria-labelledby="property-title">
      <div className="ws-desk">
        <div className="paper ws-sheet">
          {status && (
            <p className="ws-sheet__status" style={{ color: status.color }}>
              <span aria-hidden="true" style={{ backgroundColor: status.color }} />
              {status.label}
            </p>
          )}
          <h1 id="property-title">{title}</h1>
          <p className="ws-sheet__text">{subtitle}</p>
          <ul className="ws-sheet__facts">
            {characteristics.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>

          <hr className="groove" />
          <AssessmentVerdict assessment={assessment} />
          <hr className="groove" />

          <div className="ws-price">
            <div>
              <p className="ws-sheet__label">Asking or purchase price</p>
              <DrumNumber value={formatCurrency(assumptions.homeValue)} play={false} className="ws-price__drums" />
              {/* The drums are made of backgrounds, and a printer leaves those out. */}
              <p className="ws-price__print">{formatCurrency(assumptions.homeValue)}</p>
            </div>
            <div className="ws-sheet__text">
              {assumptions.livingAreaSqft > 0 && (
                <p className="ws-price__each">{formatCurrency(Math.round(assumptions.homeValue / assumptions.livingAreaSqft))} per sq ft</p>
              )}
              <p>
                {seededFromAvm
                  ? "Seeded from the automated valuation. Enter the real asking price under Investment Analysis to compare the two."
                  : "Your input. Every figure in the workspace is measured against this price."}
              </p>
            </div>
          </div>
        </div>

        <div className="ws-beside">
          <Visual status={evidence.status} />
          <dl className="grid grid-cols-2 gap-x-6 gap-y-4 text-sm" style={{ fontFamily: FONT_FAMILY.body }}>
            <div>
              <dt style={{ color: COLORS.inkMuted }}>Valuation as of</dt>
              <dd className="mt-1 text-base font-semibold" style={{ color: COLORS.ink }}>{formatDate(evidence.asOf)}</dd>
            </div>
            <div>
              <dt style={{ color: COLORS.inkMuted }}>Mortgage rate used</dt>
              <dd className="mt-1 text-base font-semibold" style={{ color: COLORS.ink }}>
                {assumptions.interestRatePercent.toFixed(2)}%{marketData?.mortgage_rate.current_rate_percent != null ? ", live" : ""}
              </dd>
            </div>
          </dl>
          <div className="no-print flex flex-wrap content-start gap-x-6 gap-y-1">
            <TextAction onClick={() => onNavigate("financial")}>Adjust assumptions</TextAction>
            <TextAction onClick={() => onNavigate("valuation")}>Valuation evidence</TextAction>
            <TextAction onClick={() => onNavigate("export")}>Reports</TextAction>
            {propertyId && (
              <TextAction onClick={disconnect} muted>
                Disconnect
              </TextAction>
            )}
          </div>
        </div>
      </div>

      {evidence.status === "failed" && (
        <p role="status" className="mt-8 max-w-3xl text-[15px] leading-relaxed" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.clay }}>
          We couldn&apos;t sync live data for this address. Disconnect to try a different one. Everything below keeps
          working on your own numbers meanwhile.
        </p>
      )}

      {evidence.status === "syncing" && (
        <p role="status" className="mt-8 max-w-3xl text-[15px] leading-relaxed" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
          Syncing the automated valuation, square footage, comparable listings and today&apos;s mortgage rate. This can take
          a minute. Figures update automatically when it lands.
        </p>
      )}

      {!propertyId && (
        <div className="relative z-[2] mt-14 lg:mt-16">
          <ConnectPropertyCard connectedProperty={connectedProperty} />
        </div>
      )}
    </section>
  );
}
