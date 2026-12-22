"use client";

/**
 * components/dashboard/PropertyCards.tsx
 *
 * Properties as cards: the user's own photograph (or the house number, set
 * like a number plate, when there is none), the value and how it has moved,
 * what was paid, and the ways into the property. A figure that is not known
 * is left out or said to be missing; nothing stands in for it, and no stock
 * photograph is shown as if it were the home.
 */

import type { ReactNode } from "react";
import { formatPercent, formatSignedPercent } from "../../lib/chartScale";
import { houseNumber, type PropertyRecord } from "../../lib/propertyRecords";
import { formatAsOf } from "../../lib/sourceMeta";
import { Reveal } from "./motion";
import { StatusDot } from "./states";
import { COLORS, TYPE, alpha } from "./theme";
import { formatCurrency, formatEstimate, formatSignedCurrency } from "./ui";
import type { TabKey } from "./PremiumDashboard";
import PhotoButton from "./workspace/PhotoButton";
import { RECORD_STATUS_COLOR } from "./workspace/recordStatus";
import { usePropertyPhoto } from "./workspace/usePropertyPhoto";

export type OpenRecord = (record: PropertyRecord, view: TabKey) => void;

export function movementColor(change: number): string {
  return change > 0 ? COLORS.moss : change < 0 ? COLORS.clay : COLORS.inkMuted;
}

/** "3 bd · 2 ba · 1,600 sq ft", from what is known. */
function describe(record: PropertyRecord): string {
  return [
    record.propertyType,
    record.bedrooms === null ? null : `${record.bedrooms} bd`,
    record.bathrooms === null ? null : `${record.bathrooms} ba`,
    record.livingAreaSqft === null ? null : `${record.livingAreaSqft.toLocaleString("en-US")} sq ft`,
  ].filter(Boolean).join(" · ");
}

function NumberPlate({ title }: { title: string }) {
  const number = houseNumber(title);
  return (
    <span aria-hidden="true" className="ws-plate absolute inset-0 flex items-center justify-center" style={{ backgroundColor: COLORS.raised }}>
      <span style={{ ...TYPE.heroFigure, fontSize: number && number.length > 4 ? "56px" : "80px", fontWeight: 600, letterSpacing: "-0.045em", color: alpha(COLORS.ink, 0.2) }}>
        {number ?? title.trim().charAt(0).toUpperCase()}
      </span>
    </span>
  );
}

function valueCaption(record: PropertyRecord): string {
  if (record.value === null) return record.status === "failed" ? "No value: the sync failed" : record.status === "pending" ? "No value until it syncs" : record.status === "own" ? "No price entered yet" : "No value yet";
  if (record.status === "own") return "The price you entered";
  const date = record.valuedAt ? formatAsOf(record.valuedAt) : null;
  return date ? `Estimated value, ${date}` : "Estimated value";
}

function Movement({ record }: { record: PropertyRecord }) {
  const { movement } = record;
  if (!movement) return null;
  const since = movement.since ? formatAsOf(movement.since) : null;
  return (
    <span className="text-right" style={{ ...TYPE.figure, fontSize: "13px", fontWeight: 600, color: movementColor(movement.changeAmount) }}>
      {formatSignedPercent(movement.changePercent)}
      <span className="block" style={{ ...TYPE.caption, fontWeight: 400, color: COLORS.inkMuted }}>{since ? `since ${since}` : "at the last check"}</span>
    </span>
  );
}

function Fact({ label, children, color = COLORS.ink }: { label: string; children: ReactNode; color?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-1.5">
      <dt style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{label}</dt>
      <dd style={{ ...TYPE.figure, fontSize: "13px", fontWeight: 550, color }}>{children}</dd>
    </div>
  );
}

function Facts({ record }: { record: PropertyRecord }) {
  const { monthlyCashFlow: cash, grossYieldPercent, purchasePrice, value } = record;
  const sincePurchase = purchasePrice !== null && value !== null ? ((value - purchasePrice) / purchasePrice) * 100 : null;
  if (cash === null && grossYieldPercent === null && purchasePrice === null) return null;
  return (
    <dl className="mt-4 pt-2.5" style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
      {cash !== null && <Fact label="Cash flow" color={cash < 0 ? COLORS.clay : COLORS.moss}>{formatSignedCurrency(cash)}/mo</Fact>}
      {grossYieldPercent !== null && <Fact label="Gross yield">{formatPercent(grossYieldPercent)}</Fact>}
      {purchasePrice !== null && (
        <Fact label="You paid">
          {formatCurrency(purchasePrice)}
          {sincePurchase !== null && <span className="ml-2" style={{ color: movementColor(sincePurchase) }}>{formatSignedPercent(sincePurchase)}</span>}
        </Fact>
      )}
    </dl>
  );
}

const QUICK_ACTIONS: { view: TabKey; label: string }[] = [
  { view: "valuation", label: "Valuation" },
  { view: "renovation", label: "Renovate" },
  { view: "export", label: "Report" },
];

function Card({ record, isWide, onOpen }: { record: PropertyRecord; isWide: boolean; onOpen: OpenRecord }) {
  const photo = usePropertyPhoto(record.id);
  const detail = describe(record);
  return (
    <article
      className={`ws-property ws-panel relative h-full overflow-hidden flex flex-col ${isWide ? "md:grid md:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]" : ""}`}
      style={{ borderColor: record.isActive ? COLORS.lineStrong : COLORS.hairline }}
    >
      <div className={`relative overflow-hidden ${isWide ? "aspect-[16/9] md:aspect-auto md:min-h-[300px]" : "aspect-[16/9]"}`}>
        {photo.url ? (
          // eslint-disable-next-line @next/next/no-img-element -- an object URL for a file in this browser
          <img src={photo.url} alt={`Your photo of ${record.title}`} width={1400} height={788} className="ws-property-photo absolute inset-0 w-full h-full object-cover" />
        ) : (
          <NumberPlate title={record.title} />
        )}
        <span className="absolute left-3 top-3 inline-flex items-center gap-2 px-2.5 h-7" style={{ ...TYPE.caption, color: COLORS.ink, backgroundColor: alpha(COLORS.canvas, 0.78), borderRadius: "var(--ws-radius)" }}>
          <StatusDot color={RECORD_STATUS_COLOR[record.status]} />
          {record.statusLabel}{record.isActive && ", open now"}
        </span>
        {/* Above the card-wide link below, so it stays its own control. */}
        <div className="absolute right-3 bottom-3 z-[2]"><PhotoButton photo={photo} title={record.title} /></div>
      </div>

      <div className={`flex flex-col flex-1 ${isWide ? "p-6 md:p-8" : "p-5"}`}>
        <h3 style={{ ...TYPE.subTitle, color: COLORS.ink }}>
          {/* Stretched over the whole card, so the photograph opens the property too. */}
          <button type="button" onClick={() => onOpen(record, "overview")} className="ws-property-link text-left">{record.title}</button>
        </h3>
        <p className="mt-0.5" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{[record.locality, record.client].filter(Boolean).join(" · ") || "No location recorded"}</p>
        {detail && <p style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{detail}</p>}

        <div className="mt-5 flex items-start justify-between gap-4">
          <p>
            <span className="block" style={{ ...TYPE.figureLarge, fontSize: isWide ? "2.25rem" : TYPE.figureLarge.fontSize, color: record.value === null ? COLORS.inkFaint : COLORS.ink }}>
              {record.value === null ? "—" : formatEstimate(record.value)}
            </span>
            <span className="block mt-1" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{valueCaption(record)}</span>
          </p>
          <Movement record={record} />
        </div>
        <Facts record={record} />

        <div className="relative z-[2] mt-auto pt-4 -mx-2 flex flex-wrap gap-1 no-print">
          {QUICK_ACTIONS.map((action) => (
            <button key={action.view} type="button" onClick={() => onOpen(record, action.view)} className="ws-quick px-2 h-8" style={{ ...TYPE.caption, fontWeight: 500, color: COLORS.inkMuted, borderRadius: "var(--ws-radius)" }}>
              {action.label}<span className="sr-only">: {record.title}</span>
            </button>
          ))}
        </div>
      </div>
    </article>
  );
}

export default function PropertyCards({ records, onOpen }: { records: readonly PropertyRecord[]; onOpen: OpenRecord }) {
  // One home fills the row, two share it, three or more settle into columns.
  const columns = records.length === 1 ? "" : records.length === 2 || records.length === 4 ? "md:grid-cols-2" : "md:grid-cols-2 xl:grid-cols-3";
  return (
    <ul className={`grid gap-4 ${columns}`} aria-label="Your properties">
      {records.map((record, index) => (
        <Reveal as="li" key={record.id} index={index}>
          <Card record={record} isWide={records.length === 1} onOpen={onOpen} />
        </Reveal>
      ))}
    </ul>
  );
}
