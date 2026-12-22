"use client";

/**
 * components/dashboard/home/PrimaryProperty.tsx
 *
 * The home the user put first (or the one that is open), shown large: their
 * own photo, what is known about it and the ways in. A figure that is not
 * known says so. For a browser-kept home the headline is the price the user
 * entered, and is labelled as that.
 */

import type { ReactNode } from "react";
import { formatSignedPercent } from "../../../lib/chartScale";
import { describeHome, valueLabel } from "../../../lib/dashboardHome";
import { DEFAULT_ASSUMPTIONS } from "../../../lib/premiumTypes";
import type { PropertyRecord } from "../../../lib/propertyRecords";
import { formatAsOf } from "../../../lib/sourceMeta";
import AnimatedNumber from "../AnimatedNumber";
import { movementColor, type OpenRecord } from "../PropertyCards";
import { StatusDot } from "../states";
import { COLORS, TYPE } from "../theme";
import { Eyebrow, PrimaryButton, SourceNote, StatRow, TextAction, formatCurrency, formatEstimate, formatSignedCurrency } from "../ui";
import PhotoButton from "../workspace/PhotoButton";
import { RECORD_STATUS_COLOR } from "../workspace/recordStatus";
import { usePropertyPhoto } from "../workspace/usePropertyPhoto";

function Cover({ record }: { record: PropertyRecord }) {
  const photo = usePropertyPhoto(record.id);
  return (
    <div className="relative overflow-hidden aspect-[16/10] lg:aspect-auto lg:min-h-[440px] lg:col-span-7" style={{ backgroundColor: COLORS.raised }}>
      {photo.url ? (
        // eslint-disable-next-line @next/next/no-img-element -- an object URL for a file in this browser
        <img key={photo.url} src={photo.url} alt={`Your photo of ${record.title}`} width={1400} height={875} className="ws-hero-photo absolute inset-0 w-full h-full object-cover" />
      ) : (
        <p className="absolute left-6 top-6 right-6 max-w-xs" style={{ ...TYPE.body, color: COLORS.inkMuted }}>No photo of this home yet. Add your own; it stays in this browser.</p>
      )}
      <div className="absolute right-3 bottom-3"><PhotoButton photo={photo} title={record.title} /></div>
    </div>
  );
}

function Headline({ record }: { record: PropertyRecord }) {
  const { movement, value } = record;
  const since = movement?.since ? formatAsOf(movement.since) : null;
  return (
    <div className="mt-6">
      {value !== null && (
        <p style={{ ...TYPE.heroFigure, color: COLORS.ink }}><AnimatedNumber value={value} format={record.status === "own" ? formatCurrency : formatEstimate} /></p>
      )}
      <p className="mt-1.5" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{valueLabel(record)}</p>
      {movement && (
        <p className="mt-1" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>
          <span style={{ ...TYPE.figure, fontWeight: 600, color: movementColor(movement.changeAmount) }}>{formatSignedCurrency(movement.changeAmount)} ({formatSignedPercent(movement.changePercent)})</span>
          {since ? ` since ${since}` : " since the valuation before it"}
        </p>
      )}
    </div>
  );
}

/** What the figures rest on, for a home on the user's own numbers. Null for an account home. */
function basisNote(record: PropertyRecord): string | null {
  if (record.status !== "own") return null;
  if (record.value === null || record.monthlyRent === null) return "Add a price and a rent to see cash flow.";
  if (record.equity === null) {
    return `What you owe has not been entered. Cash flow assumes a loan for ${100 - DEFAULT_ASSUMPTIONS.downPaymentPercent}% of the price.`;
  }
  return "Worked out from your figures. Taxes, insurance and upkeep use the model\u2019s starting figures until you change them.";
}

function Figures({ record }: { record: PropertyRecord }) {
  const missing: ReactNode = <span style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{record.status === "own" ? "Not entered" : "Not known"}</span>;
  const cash = record.monthlyCashFlow;
  return (
    <div className="mt-6" style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
      <StatRow label={record.status === "own" ? "Rent you entered" : "Monthly rent"} value={record.monthlyRent === null ? missing : `${formatCurrency(record.monthlyRent)}/mo`} />
      <StatRow label="Equity" value={record.equity === null ? (record.status === "own" ? <span style={{ ...TYPE.caption, color: COLORS.inkMuted }}>Needs a price and your loan</span> : missing) : formatEstimate(record.equity)} />
      <StatRow label="Cash flow" color={cash === null ? undefined : cash < 0 ? COLORS.clay : COLORS.moss} value={cash === null ? (record.status === "own" ? <span style={{ ...TYPE.caption, color: COLORS.inkMuted }}>Needs a price and a rent</span> : missing) : `${formatSignedCurrency(cash)}/mo`} />
    </div>
  );
}

interface PrimaryPropertyProps {
  record: PropertyRecord;
  /** It is the only one, so there is nothing for it to come before. */
  isOnly: boolean;
  onOpen: OpenRecord;
  onManage: () => void;
}

export default function PrimaryProperty({ record, isOnly, onOpen, onManage }: PrimaryPropertyProps) {
  const detail = describeHome(record);
  const note = basisNote(record);
  return (
    <section aria-labelledby="primary-property-title" className="ws-panel overflow-hidden grid lg:grid-cols-12">
      <Cover record={record} />
      <div className="lg:col-span-5 min-w-0 flex flex-col p-6 md:p-8">
        <Eyebrow>{isOnly ? "Your property" : "Shown first"}</Eyebrow>
        <h3 id="primary-property-title" className="break-words" style={{ ...TYPE.sectionTitle, fontSize: TYPE.figureLarge.fontSize, lineHeight: 1.15, color: COLORS.ink }}>{record.title}</h3>
        <p className="mt-1.5" style={{ ...TYPE.body, color: COLORS.inkMuted }}>{record.locality || "No location recorded"}</p>
        {detail && <p style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{detail}</p>}
        <p className="mt-2 flex items-center gap-2" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>
          <StatusDot color={RECORD_STATUS_COLOR[record.status]} />{record.statusLabel}{record.isActive && ", open now"}
        </p>
        <Headline record={record} />
        <Figures record={record} />
        {note && <div className="mt-3"><SourceNote>{note}</SourceNote></div>}
        <div className="no-print mt-auto pt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
          <PrimaryButton onClick={() => onOpen(record, "overview")}>Open the analysis</PrimaryButton>
          {record.status === "own"
            ? <TextAction onClick={() => onOpen(record, "financial")}>{record.value === null || record.monthlyRent === null ? "Add your figures" : "Change your figures"}</TextAction>
            : <TextAction onClick={() => onOpen(record, "valuation")}>See the valuation</TextAction>}
          {isOnly && <TextAction onClick={onManage}>Manage properties</TextAction>}
        </div>
      </div>
    </section>
  );
}
