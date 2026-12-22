"use client";

/** The home on show, over its photograph: where it is, its name, what is known of it, and the ways in. */

import type { ReactNode } from "react";
import { describeHome } from "../../../../lib/dashboardHome";
import type { PropertyRecord } from "../../../../lib/propertyRecords";
import type { OpenRecord } from "../../PropertyCards";
import { StatusDot } from "../../states";
import { COLORS, TYPE } from "../../theme";
import { PrimaryButton, TextAction } from "../../ui";
import { Icon } from "../../workspace/icons";
import PhotoButton from "../../workspace/PhotoButton";
import { RECORD_STATUS_COLOR } from "../../workspace/recordStatus";
import type { PropertyPhoto } from "../../workspace/usePropertyPhoto";

export function StageChip({ children, isWarm = false }: { children: ReactNode; isWarm?: boolean }) {
  return <span className={`ws-stage-chip ${isWarm ? "ws-stage-chip--warm" : "ws-glass"}`} style={{ ...TYPE.caption, fontWeight: 550 }}>{children}</span>;
}

export function StageTitle({ children, id }: { children: string; id?: string }) {
  return (
    <h2 id={id} className="break-words" style={{ ...TYPE.stageName, color: COLORS.ink }}>
      <span key={children} className="ws-stage-title block">{children}</span>
    </h2>
  );
}

function Pager({ title, index, count, onStep }: { title: string; index: number; count: number; onStep: (step: 1 | -1) => void }) {
  return (
    <div role="group" aria-label="Your properties" className="ws-glass no-print inline-flex items-center h-8 px-1" style={{ borderRadius: "var(--ws-radius)" }}>
      <button type="button" onClick={() => onStep(-1)} aria-label="Show the previous property" className="ws-icon-button" style={{ width: 28, height: 28, color: COLORS.ink }}><span className="rotate-180 inline-flex"><Icon name="chevron" size={15} /></span></button>
      <span role="status" aria-atomic="true" className="px-1" style={{ ...TYPE.caption, color: COLORS.ink }}><span className="sr-only">{title}, </span>{index + 1} of {count}</span>
      <button type="button" onClick={() => onStep(1)} aria-label="Show the next property" className="ws-icon-button" style={{ width: 28, height: 28, color: COLORS.ink }}><Icon name="chevron" size={15} /></button>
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
}

export default function StageHeader({ record, photo, index, count, onStep, onOpen, onManage }: StageHeaderProps) {
  const detail = describeHome(record);
  const isOwn = record.status === "own";
  const needsFigures = record.value === null || record.monthlyRent === null;
  return (
    <div className="ws-stage-header">
      <p className="ws-stage-crumbs ws-in-fade flex flex-wrap items-center gap-x-2" style={{ ...TYPE.body, color: COLORS.ink }}>
        <button type="button" onClick={onManage} className="ws-link" style={{ color: COLORS.ink }}>Your properties</button>
        <span aria-hidden="true">/</span>
        <span>{record.locality || "No location recorded"}</span>
      </p>
      <StageTitle id="stage-title">{record.title}</StageTitle>
      <div className="ws-in-up mt-4 flex flex-wrap items-center gap-2" style={{ animationDelay: "var(--ws-base)" }}>
        {detail && <StageChip isWarm><Icon name="home" size={14} />{detail}</StageChip>}
        <StageChip><StatusDot color={RECORD_STATUS_COLOR[record.status]} />{record.statusLabel}{record.isActive && ", open now"}</StageChip>
        {count > 1 && <Pager title={record.title} index={index} count={count} onStep={onStep} />}
        {!photo.url && <span className="no-print"><StageChip>Illustrative photo, not this home</StageChip></span>}
        <PhotoButton key={record.id} photo={photo} title={record.title} />
      </div>
      <div className="ws-in-up no-print mt-5 flex flex-wrap items-center gap-x-6 gap-y-3" style={{ animationDelay: "var(--ws-slow)" }}>
        <PrimaryButton onClick={() => onOpen(record, "overview")}>Open the analysis</PrimaryButton>
        {isOwn
          ? <TextAction onClick={() => onOpen(record, "financial")}>{needsFigures ? "Add your figures" : "Change your figures"}</TextAction>
          : <TextAction onClick={() => onOpen(record, "valuation")}>See the valuation</TextAction>}
      </div>
    </div>
  );
}
