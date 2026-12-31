"use client";

/**
 * components/dashboard/valuations/ApprovalStep.tsx
 *
 * Step seven: what is still missing, a draft to read, the agent's approval,
 * and then the branded listing presentation. After a later change the presentation that
 * was approved stays here, marked out of date, until the agent approves the
 * valuation again.
 */

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { PRICE_OPTIONS, PRICE_OPTION_KEYS } from "../../../lib/listings";
import { netLabel, netSheet } from "../../../lib/netSheet";
import { presentedValuation } from "../../../lib/presentedValuation";
import { EVIDENCE_LEVELS, approvalGaps, evidenceOf, evidenceReason, placeInRange, valueRange } from "../../../lib/valuationRange";
import type { Valuation, ValuationStep } from "../../../lib/valuations";
import { useAgency } from "../agency/AgencyProvider";
import { Card, Notice, StatGrid, StatTile } from "../cards";
import { dayText } from "../listings/listingText";
import PrivateLinkCard from "../presentation/PrivateLinkCard";
import { useValuationPresentation } from "../presentation/useValuationPresentation";
import { PaperNotices, PaperSheet, WAITING_FOR_AREA, usePaperPrint } from "../presentation/ValuationPaper";
import { COLORS, TYPE } from "../theme";
import { PrimaryButton, SourceNote, TextAction, formatCurrency } from "../ui";
import DraftPreview from "./DraftPreview";
import NextStepsCard from "./NextStepsCard";
import OpeningCard from "./OpeningCard";
import { UnevenTreatment } from "./RatesCard";
import type { PatchValuation } from "./useValuationDesk";
import VersionChanges from "./VersionChanges";

const UNSAVED = "Something on this page is not saved yet. Correct it first.";

interface ApprovalStepProps {
  valuation: Valuation;
  today: string;
  onOpen: (step: ValuationStep) => void;
  /** Returns what went wrong, or null. */
  onApprove: () => string | null;
  /** Saves the field being typed in, and tells whether something was refused. */
  hasUnsaved: () => boolean;
  onPatch: PatchValuation;
  onOpenSettings: () => void;
}

function Missing({ valuation, onOpen }: Pick<ApprovalStepProps, "valuation" | "onOpen">) {
  return (
    <Card title="Still needed" titleId="still-needed-title">
      <ul>
        {approvalGaps(valuation).map(({ step, text }) => (
          <li key={text} className="flex flex-wrap items-center justify-between gap-x-4" style={{ ...TYPE.body, color: COLORS.ink, borderTop: `1px solid ${COLORS.hairline}` }}>
            <span className="min-w-0 py-2">{text}.</span>
            <TextAction className="min-h-[44px]" onClick={() => onOpen(step)}>Add it<span className="sr-only">: {text}</span></TextAction>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function Summary({ valuation, today }: Pick<ApprovalStepProps, "valuation" | "today">) {
  const result = valueRange(valuation);
  const evidence = evidenceOf(valuation, today);
  if (result.status !== "ok" || evidence === null) return null;
  const { low, midpoint, high, count } = result.range;
  const recommended = valuation.recommended === null ? null : valuation.prices[valuation.recommended];
  return (
    <div className="flex flex-col gap-4">
      <StatGrid label="The valuation" minWidth={220}>
        <StatTile label="Estimated value range" detail={`Midpoint ${formatCurrency(midpoint)}`}>{formatCurrency(low)} to {formatCurrency(high)}</StatTile>
        {recommended !== null && <StatTile label="List price you recommend" detail={`${placeInRange(recommended, result.range)}.`}>{formatCurrency(recommended)}</StatTile>}
        <StatTile label="Evidence" detail={`From ${count} sales. ${evidenceReason(evidence)}`}>{EVIDENCE_LEVELS[evidence.level]}</StatTile>
      </StatGrid>
      <StatGrid label="Net proceeds at each price" minWidth={220}>
        {PRICE_OPTION_KEYS.flatMap((key) => {
          const net = netSheet(valuation.prices[key], valuation.costs);
          return net.status !== "ok" ? [] : [<StatTile key={key} label={`${PRICE_OPTIONS[key]}, ${formatCurrency(net.sheet.price)}`} tone={net.sheet.isShortfall ? "negative" : "neutral"} detail={netLabel(net.sheet)}>{formatCurrency(Math.abs(net.sheet.net))}</StatTile>];
        })}
      </StatGrid>
    </div>
  );
}

function Presentation({ valuation, onOpenSettings, hasUnsaved, onApproveAgain }: Pick<ApprovalStepProps, "valuation" | "onOpenSettings" | "hasUnsaved"> & { onApproveAgain: () => void }) {
  const presented = useMemo(() => presentedValuation(valuation), [valuation]);
  const state = useValuationPresentation(presented);
  const { isSample } = useAgency();
  const { print, layer } = usePaperPrint(state);
  const [problem, setProblem] = useState<string | null>(null);
  const isApproved = presented.status.kind === "approved";
  const isApprovedNow = useRef(isApproved);
  useLayoutEffect(() => { isApprovedNow.current = isApproved; }, [isApproved]);
  // A next step typed just before is saved first, and that takes the approval back.
  const press = () => {
    const isHeld = hasUnsaved();
    setProblem(isHeld ? UNSAVED : null);
    if (isHeld) return;
    if (isApprovedNow.current) print();
    else onApproveAgain();
  };
  if (state.report === null) return null;
  return (
    <>
      <Card
        title={isApproved ? "Listing presentation" : "The presentation you approved before"} titleId="valuation-presentation-title"
        description={isApproved ? "Ready for your client. Choose “Save as PDF” in the print window to keep a file." : "It shows the old figures and is marked out of date on every part. Approve the valuation again for a new one."}
        // The same button in both states, and pressing it does not leave the field yet: it would move away from the pointer, or take the focus with it.
        action={<div onMouseDown={(event) => event.preventDefault()}><PrimaryButton onClick={press} disabled={isApproved && state.isLoadingArea}>{isApproved ? "Print or save as PDF" : "Approve it again to print"}</PrimaryButton></div>}
      >
        {problem && <p role="alert" style={{ ...TYPE.body, color: COLORS.clay }}>{problem}</p>}
        {state.isLoadingArea && <p role="status" style={{ ...TYPE.body, color: COLORS.inkMuted }}>{WAITING_FOR_AREA}</p>}
      </Card>
      {isApproved && <PaperNotices state={state} onOpenSettings={onOpenSettings} />}
      <PrivateLinkCard presented={presented} state={state} isSample={isSample} hasUnsaved={hasUnsaved} onOpenSettings={onOpenSettings} />
      <PaperSheet report={state.report} />
      {layer}
    </>
  );
}

function ApproveCard({ valuation, today, onApprove }: Pick<ApprovalStepProps, "valuation" | "today" | "onApprove">) {
  const [problem, setProblem] = useState<string | null>(null);
  return (
    <Card title="Check it, then approve it" titleId="approve-title" description="Approving creates the listing presentation for your client. A draft of it is further down this page.">
      <div className="flex flex-col gap-5">
        <Summary valuation={valuation} today={today} />
        <UnevenTreatment valuation={valuation} />
        <p className="max-w-3xl" style={{ ...TYPE.body, color: COLORS.ink }}>By approving, you confirm that the comparables, adjustments, prices and costs are your own professional judgment.</p>
        <div><PrimaryButton onClick={() => setProblem(onApprove())}>Approve this valuation</PrimaryButton></div>
        {problem && <p role="alert" style={{ ...TYPE.body, color: COLORS.clay }}>{problem}</p>}
        <SourceNote>A comparative market analysis, not an appraisal.</SourceNote>
      </div>
    </Card>
  );
}

export default function ApprovalStep({ valuation, today, onOpen, onApprove, hasUnsaved, onPatch, onOpenSettings }: ApprovalStepProps) {
  const approvedRef = useRef<HTMLDivElement>(null);
  const toApproveRef = useRef<HTMLDivElement>(null);
  const hasApproved = useRef(false);
  const { approvedOn, approval } = valuation;
  // The button is gone once it is pressed; the focus moves to what took its place.
  useEffect(() => {
    if (approvedOn === null || !hasApproved.current) return;
    hasApproved.current = false;
    approvedRef.current?.focus();
  }, [approvedOn]);
  const approve = (): string | null => {
    const problem = hasUnsaved() ? UNSAVED : onApprove();
    hasApproved.current = problem === null;
    return problem;
  };

  const showToApprove = () => {
    toApproveRef.current?.focus({ preventScroll: true });
    toApproveRef.current?.scrollIntoView({ block: "start" });
  };

  return (
    <div className="flex flex-col gap-5">
      {approvedOn !== null && (
        <div ref={approvedRef} tabIndex={-1} style={{ outline: "none" }}>
          <Notice tone="positive" title={`Approved on ${dayText(approvedOn)}`}><p style={{ ...TYPE.body, color: COLORS.ink }}>If you change anything in it, the presentation is marked out of date until you approve it again.</p></Notice>
        </div>
      )}
      {approvedOn === null && approval !== null && (
        <Notice tone="warning" role="status" title="The presentation is out of date"><p style={{ ...TYPE.body, color: COLORS.ink }}>You approved this valuation on {dayText(approval.on)} and it was changed after that.</p></Notice>
      )}
      {approvedOn === null && (
        <div ref={toApproveRef} tabIndex={-1} className="scroll-mt-24" style={{ outline: "none" }}>
          {approvalGaps(valuation).length > 0 ? <Missing valuation={valuation} onOpen={onOpen} /> : <ApproveCard valuation={valuation} today={today} onApprove={approve} />}
        </div>
      )}
      <VersionChanges valuation={valuation} />
      <OpeningCard key={`opening-${valuation.id}`} valuation={valuation} onPatch={onPatch} />
      <NextStepsCard key={valuation.id} valuation={valuation} onPatch={onPatch} />
      {approvedOn === null && <DraftPreview valuation={valuation} onOpenSettings={onOpenSettings} />}
      {approval !== null && <Presentation valuation={valuation} onOpenSettings={onOpenSettings} hasUnsaved={hasUnsaved} onApproveAgain={showToApprove} />}
    </div>
  );
}
