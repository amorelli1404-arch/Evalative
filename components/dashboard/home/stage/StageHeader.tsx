"use client";

/** The home on show, first on the page: where it is, its name, what is known of it, how fresh its data is, and the ways in. */

import type { ReactNode } from "react";
import { describeHome } from "../../../../lib/dashboardHome";
import { formatAsOf } from "../../../../lib/sourceMeta";
import type { PropertyRecord } from "../../../../lib/propertyRecords";
import type { OpenRecord } from "../../PropertyCards";
import { SecondaryButton } from "../../cards";
import { StatusDot } from "../../states";
import { COLORS, TYPE } from "../../theme";
import { PrimaryButton, TextAction } from "../../ui";
import { Icon } from "../../workspace/icons";
import PhotoButton from "../../workspace/PhotoButton";
import { RECORD_STATUS_COLOR } from "../../workspace/recordStatus";
import type { PropertyPhoto } from "../../workspace/usePropertyPhoto";

const ACTION = "inline-flex items-center min-h-[44px] !text-[16px]";

export function StageChip({ children }: { children: ReactNode }) {
  return <span className="ws-stage-chip ws-glass" style={{ ...TYPE.body, fontWeight: 550 }}>{children}</span>;
}

export function StageTitle({ children, id }: { children: string; id?: string }) {
  return (
    <h2 id={id} className="break-words" style={{ ...TYPE.stageName, color: COLORS.ink }}>
      <span key={children} className="ws-stage-title ws-home-part block">{children}</span>
    </h2>
  );
}

function Pager({ title, index, count, onStep }: { title: string; index: number; count: number; onStep: (step: 1 | -1) => void }) {
  return (
    <div role="group" aria-label="Your properties" className="ws-glass no-print inline-flex items-center px-1" style={{ borderRadius: "var(--ws-radius)" }}>
      <button type="button" onClick={() => onStep(-1)} aria-label="Show the previous property" className="ws-icon-button" style={{ width: 44, height: 44, color: COLORS.ink }}><span className="rotate-180 inline-flex"><Icon name="chevron" size={18} /></span></button>
      <span role="status" aria-atomic="true" className="px-1" style={{ ...TYPE.body, color: COLORS.ink }}><span className="sr-only">{title}, </span>{index + 1} of {count}</span>
      <button type="button" onClick={() => onStep(1)} aria-label="Show the next property" className="ws-icon-button" style={{ width: 44, height: 44, color: COLORS.ink }}><Icon name="chevron" size={18} /></button>
    </div>
  );
}

interface StageHeaderProps {
  record: PropertyRecord;
  photo: PropertyPhoto;
  index: number;
  count: number;
  onStep: (step: 1 | -1) => void;
  onOpen: OpenRecord;
  onManage: () => void;
  /** Null while an address cannot be looked up. */
  onAddAddress: (() => void) | null;
}

/** "Live data, updated Dec 3, 2026, open now", from what is recorded. */
function statusText(record: PropertyRecord): string {
  const updated = record.status === "synced" ? formatAsOf(record.valuedAt) : null;
  return [record.statusLabel, updated && `updated ${updated}`, record.isActive && "open now"].filter(Boolean).join(", ");
}

export default function StageHeader({ record, photo, index, count, onStep, onOpen, onManage, onAddAddress }: StageHeaderProps) {
  const detail = describeHome(record);
  const isOwn = record.status === "own";
  const needsFigures = record.value === null || record.monthlyRent === null;
  return (
    <div className="ws-stage-header ws-glass ws-stage-card">
      <div className="min-w-0">
        <p className="ws-stage-crumbs ws-in-fade flex flex-wrap items-center gap-x-2" style={{ ...TYPE.body, color: COLORS.ink }}>
          <button type="button" onClick={onManage} className={`ws-link ${ACTION}`} style={{ color: COLORS.ink }}>Your properties</button>
          <span aria-hidden="true">/</span>
          <span>{record.locality || "No location recorded"}</span>
        </p>
        <StageTitle id="stage-title">{record.title}</StageTitle>
        {detail && <p className="mt-2" style={{ ...TYPE.body, fontSize: "1.125rem", color: COLORS.ink }}>{detail}</p>}
        <div className="ws-in-up mt-3 flex flex-wrap items-center gap-2">
          <StageChip><StatusDot color={RECORD_STATUS_COLOR[record.status]} />{statusText(record)}</StageChip>
          {count > 1 && <Pager title={record.title} index={index} count={count} onStep={onStep} />}
          {!photo.url && <span className="no-print"><StageChip>Example photo, not this home</StageChip></span>}
          <PhotoButton key={record.id} photo={photo} title={record.title} />
        </div>
      </div>
      <div className="ws-stage-actions ws-in-up no-print flex flex-wrap items-center gap-x-5 gap-y-2">
        <PrimaryButton onClick={() => onOpen(record, "overview")}>Open the analysis</PrimaryButton>
        {isOwn
          ? <TextAction className={ACTION} onClick={() => onOpen(record, "financial")}>{needsFigures ? "Add your figures" : "Change your figures"}</TextAction>
          : <TextAction className={ACTION} onClick={() => onOpen(record, "valuation")}>See the valuation</TextAction>}
        {onAddAddress && <SecondaryButton size="md" onClick={onAddAddress}><Icon name="plus" size={16} />Add another home</SecondaryButton>}
      </div>
    </div>
  );
}
