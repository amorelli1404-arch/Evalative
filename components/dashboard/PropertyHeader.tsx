"use client";

/**
 * components/dashboard/PropertyHeader.tsx
 *
 * The top of the workspace: what property this is, what state its data is
 * in, and the price everything else is measured against.
 *
 * The backend stores no listing photos, so the visual is honest about
 * that: a synced property with coordinates gets a real map of its actual
 * location and comparables; anything else gets an architectural photograph
 * captioned as illustrative -- never presented as the property itself.
 */

import dynamic from "next/dynamic";
import { useAssumptions } from "./AssumptionsContext";
import ConnectPropertyCard from "./ConnectPropertyCard";
import { COLORS, FONT_FAMILY } from "./theme";
import { Eyebrow, Figure, SourceNote, TextAction, formatCurrency } from "./ui";
import { useValuationEvidence, type AnalysisStatus } from "./useValuationEvidence";
import type { TabKey } from "./PremiumDashboard";

const ComparableSalesMap = dynamic(() => import("./ComparableSalesMap"), {
  ssr: false,
  loading: () => <div className="w-full h-full" style={{ backgroundColor: COLORS.paper }} />,
});

// Photo credit: Bailey Anselme (@pbanselme) on Unsplash -- Unsplash License.
// Same licensed photograph the marketing site already uses.
const ILLUSTRATIVE_PHOTO = {
  url: "https://images.unsplash.com/photo-1558036117-15d82a90b9b1?auto=format&fit=crop&w=1400&q=70",
  alt: "Illustrative photograph of a family home at golden hour",
};

const STATUS_COPY: Record<AnalysisStatus, { label: string; color: string }> = {
  sample: { label: "Sample property · illustrative figures", color: COLORS.ochre },
  syncing: { label: "Syncing live data…", color: COLORS.ochre },
  failed: { label: "Live sync failed · using your numbers", color: COLORS.clay },
  synced: { label: "Live data · RentCast", color: COLORS.moss },
};

function formatDate(iso: string | null): string {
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

function Visual({ status }: { status: AnalysisStatus }) {
  const { connectedProperty } = useAssumptions();
  const md = connectedProperty.marketData;
  const hasCoords = status === "synced" && md?.subject_latitude != null && md?.subject_longitude != null;

  if (hasCoords && md) {
    return (
      <div className="relative w-full overflow-hidden" style={{ height: 360 }}>
        <ComparableSalesMap
          subjectLatitude={md.subject_latitude as number}
          subjectLongitude={md.subject_longitude as number}
          saleComparables={md.comparables}
          rentalComparables={[]}
        />
        <span
          className="absolute left-3 bottom-3 z-[400] text-[10px] uppercase px-2 py-1"
          style={{ backgroundColor: "rgba(20,22,26,0.85)", color: COLORS.ink, fontFamily: FONT_FAMILY.body, letterSpacing: "0.14em" }}
        >
          Location · {md.comparables.length} comparables
        </span>
      </div>
    );
  }

  return (
    <div className="relative w-full overflow-hidden" style={{ aspectRatio: "16 / 10", maxHeight: 400, backgroundColor: COLORS.paper }}>
      {/* eslint-disable-next-line @next/next/no-img-element -- remote licensed photo, same pattern as components/marketing */}
      <img
        src={ILLUSTRATIVE_PHOTO.url}
        alt={ILLUSTRATIVE_PHOTO.alt}
        width={1400}
        height={875}
        loading="eager"
        className="w-full h-full object-cover"
        style={{ filter: "saturate(0.7) brightness(0.82)" }}
      />
      <div className="absolute inset-0" style={{ background: "linear-gradient(180deg, rgba(20,22,26,0) 55%, rgba(20,22,26,0.85) 100%)" }} />
      <span
        className="absolute left-4 bottom-3 text-[10px] uppercase"
        style={{ color: COLORS.ink, fontFamily: FONT_FAMILY.body, letterSpacing: "0.14em", opacity: 0.85 }}
      >
        Illustrative photograph — not this property
      </span>
    </div>
  );
}

export default function PropertyHeader({ onNavigate }: { onNavigate: (tab: TabKey) => void }) {
  const { assumptions, connectedProperty } = useAssumptions();
  const evidence = useValuationEvidence();
  const { property, propertyId, disconnect, marketData } = connectedProperty;
  const status = STATUS_COPY[evidence.status];

  const title = property ? property.address_line1 : "Sample property";
  const subtitle = property
    ? `${property.city}, ${property.state} ${property.zip_code}`
    : "A demonstration home — connect an address below to analyse a real one.";

  const characteristics = [
    property?.bedrooms != null ? `${property.bedrooms} bd` : null,
    property?.bathrooms != null ? `${property.bathrooms} ba` : null,
    `${assumptions.livingAreaSqft.toLocaleString("en-US")} sq ft`,
    property?.year_built != null ? `Built ${property.year_built}` : null,
  ].filter((v): v is string => v !== null);

  const seededFromAvm =
    evidence.status === "synced" && marketData?.current_avm_value != null && marketData.current_avm_value === assumptions.homeValue;

  return (
    <section aria-labelledby="property-title" className="ws-enter">
      <div className="grid lg:grid-cols-12 gap-8 lg:gap-12 items-end">
        <div className="lg:col-span-7">
          <Visual status={evidence.status} />
        </div>

        <div className="lg:col-span-5 flex flex-col">
          <span className="inline-flex items-center gap-2 text-[11px] mb-5" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted, letterSpacing: "0.04em" }}>
            <span aria-hidden="true" className="inline-block rounded-full" style={{ width: 7, height: 7, backgroundColor: status.color }} />
            {status.label}
          </span>

          <h1
            id="property-title"
            style={{ fontFamily: FONT_FAMILY.display, fontWeight: 500, fontSize: "clamp(1.9rem, 1.4rem + 1.6vw, 2.75rem)", lineHeight: 1.05, letterSpacing: "-0.015em", color: COLORS.ink }}
          >
            {title}
          </h1>
          <p className="mt-2 mb-5 text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
            {subtitle}
          </p>
          <Characteristics items={characteristics} />

          <div className="mt-8 pt-6" style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
            <Eyebrow>Asking / purchase price</Eyebrow>
            <Figure size="xl">{formatCurrency(assumptions.homeValue)}</Figure>
            {assumptions.livingAreaSqft > 0 && (
              <p className="mt-1 text-sm" style={{ fontFamily: FONT_FAMILY.mono, color: COLORS.inkMuted }}>
                {formatCurrency(Math.round(assumptions.homeValue / assumptions.livingAreaSqft))} per sq ft
              </p>
            )}
            <div className="mt-3">
              <SourceNote>
                {seededFromAvm
                  ? "Seeded from the automated valuation — enter the real asking price under Investment Analysis to compare the two."
                  : "Your input. Every figure in the workspace is measured against this price."}
              </SourceNote>
            </div>
            <dl className="mt-5 grid grid-cols-2 gap-4 text-xs" style={{ fontFamily: FONT_FAMILY.body }}>
              <div>
                <dt style={{ color: COLORS.inkMuted }}>Valuation as of</dt>
                <dd className="mt-0.5" style={{ fontFamily: FONT_FAMILY.mono, color: COLORS.ink }}>{formatDate(evidence.asOf)}</dd>
              </div>
              <div>
                <dt style={{ color: COLORS.inkMuted }}>Mortgage rate used</dt>
                <dd className="mt-0.5" style={{ fontFamily: FONT_FAMILY.mono, color: COLORS.ink }}>
                  {assumptions.interestRatePercent.toFixed(2)}%{marketData?.mortgage_rate.current_rate_percent != null ? " · live" : ""}
                </dd>
              </div>
            </dl>
          </div>

          <div className="no-print mt-7 flex flex-wrap gap-x-6 gap-y-2">
            <TextAction onClick={() => onNavigate("financial")}>Adjust assumptions</TextAction>
            <TextAction onClick={() => onNavigate("valuation")}>Valuation evidence</TextAction>
            <TextAction onClick={() => onNavigate("export")}>Reports</TextAction>
            {propertyId && (
              <button type="button" onClick={disconnect} className="ws-link text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
                Disconnect
              </button>
            )}
          </div>
        </div>
      </div>

      {evidence.status === "failed" && (
        <p role="status" className="mt-6 text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.clay }}>
          We couldn&apos;t sync live data for this address. Disconnect to try a different one — everything below keeps
          working on your own numbers meanwhile.
        </p>
      )}

      {evidence.status === "syncing" && (
        <p role="status" className="mt-6 text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
          Syncing the automated valuation, square footage, comparable listings and today&apos;s mortgage rate — this can take
          a minute. Figures update automatically when it lands.
        </p>
      )}

      {!propertyId && (
        <div className="mt-10 pt-8" style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
          <ConnectPropertyCard connectedProperty={connectedProperty} />
        </div>
      )}
    </section>
  );
}
