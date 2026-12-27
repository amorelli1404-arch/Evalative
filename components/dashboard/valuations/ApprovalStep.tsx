"use client";

/**
 * components/dashboard/valuations/ApprovalStep.tsx
 *
 * Step seven: what is still missing, the agent's approval, and then the
 * branded listing presentation. There is no presentation without approval,
 * and any later change to the valuation takes the approval back.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { PRICE_OPTIONS, PRICE_OPTION_KEYS } from "../../../lib/listings";
import { netLabel, netSheet } from "../../../lib/netSheet";
import { buildValuationPresentation } from "../../../lib/valuationPresentation";
import { EVIDENCE_LEVELS, approvalGaps, evidenceOf, valueRange } from "../../../lib/valuationRange";
import type { Valuation, ValuationStep } from "../../../lib/valuations";
import { useAgency } from "../agency/AgencyProvider";
import { useAgencyIdentity } from "../agency/useAgencyIdentity";
import { Card, Notice, SecondaryButton, StatGrid, StatTile } from "../cards";
import { dayText } from "../listings/listingText";
import PresentationPaper, { PresentationPrintLayer } from "../presentation/PresentationPaper";
import styles from "../reportStudio.module.css";
import { COLORS, SHADOW, TYPE } from "../theme";
import { PrimaryButton, SourceNote, TextAction, formatCurrency } from "../ui";

interface ApprovalStepProps {
  valuation: Valuation;
  today: string;
  onOpen: (step: ValuationStep) => void;
  /** Returns what went wrong, or null. */
  onApprove: () => string | null;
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
  return (
    <div className="flex flex-col gap-4">
      <StatGrid label="The valuation" minWidth={220}>
        <StatTile label="Estimated value range" detail={`Midpoint ${formatCurrency(midpoint)}`}>{formatCurrency(low)} to {formatCurrency(high)}</StatTile>
        <StatTile label="Evidence" detail={`From ${count} sales`}>{EVIDENCE_LEVELS[evidence.level]}</StatTile>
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

function Presentation({ valuation, onOpenSettings }: Pick<ApprovalStepProps, "valuation" | "onOpenSettings">) {
  const { clients, isSample } = useAgency();
  const { branding } = useAgencyIdentity();
  const [generatedOn, setGeneratedOn] = useState(() => new Date());
  const [isPrinting, setIsPrinting] = useState(false);
  const finishPrinting = useCallback(() => setIsPrinting(false), []);
  const client = clients.find(({ id }) => id === valuation.clientId) ?? null;
  const report = useMemo(() => buildValuationPresentation({ valuation, client, branding, generatedOn, isSample }), [valuation, client, branding, generatedOn, isSample]);
  if (report === null) return null;
  const missing = [...(branding?.agency_name ? [] : ["agency name"]), ...(branding?.contact_name || valuation.agent !== "" ? [] : ["agent name"])];
  const print = () => {
    setGeneratedOn(new Date());
    setIsPrinting(true);
  };
  return (
    <>
      <Card
        title="Listing presentation" titleId="valuation-presentation-title"
        description="Ready for your client. Choose “Save as PDF” in the print window to keep a file."
        action={<PrimaryButton onClick={print}>Print or save as PDF</PrimaryButton>}
      >
        {missing.length > 0 && (
          <Notice tone="warning" title={`Your ${missing.join(" and ")} ${missing.length > 1 ? "are" : "is"} not on it`} actions={<SecondaryButton size="md" onClick={onOpenSettings}>Add in Settings</SecondaryButton>}>It prints without {missing.length > 1 ? "them" : "it"}.</Notice>
        )}
      </Card>
      <div className={`w-full ${styles.sheet}`} style={{ boxShadow: SHADOW.sheet }}><PresentationPaper report={report} /></div>
      {isPrinting && <PresentationPrintLayer report={report} onDone={finishPrinting} />}
    </>
  );
}

export default function ApprovalStep({ valuation, today, onOpen, onApprove, onOpenSettings }: ApprovalStepProps) {
  const [problem, setProblem] = useState<string | null>(null);
  const approvedRef = useRef<HTMLDivElement>(null);
  const hasApproved = useRef(false);
  const { approvedOn } = valuation;
  // The button is gone once it is pressed; the focus moves to what took its place.
  useEffect(() => {
    if (approvedOn === null || !hasApproved.current) return;
    hasApproved.current = false;
    approvedRef.current?.focus();
  }, [approvedOn]);

  if (approvalGaps(valuation).length > 0) return <Missing valuation={valuation} onOpen={onOpen} />;
  if (approvedOn === null) {
    return (
      <Card title="Check it, then approve it" titleId="approve-title" description="Approving creates the listing presentation for your client.">
        <div className="flex flex-col gap-5">
          <Summary valuation={valuation} today={today} />
          <p className="max-w-3xl" style={{ ...TYPE.body, color: COLORS.ink }}>By approving, you confirm that the comparables, adjustments, prices and costs are your own professional judgment.</p>
          <div><PrimaryButton onClick={() => { hasApproved.current = true; setProblem(onApprove()); }}>Approve this valuation</PrimaryButton></div>
          {problem && <p role="alert" style={{ ...TYPE.body, color: COLORS.clay }}>{problem}</p>}
          <SourceNote>A comparative market analysis, not an appraisal.</SourceNote>
        </div>
      </Card>
    );
  }
  return (
    <div className="flex flex-col gap-5">
      <div ref={approvedRef} tabIndex={-1} style={{ outline: "none" }}>
        <Notice tone="positive" title={`Approved on ${dayText(approvedOn)}`}><p style={{ ...TYPE.body, color: COLORS.ink }}>If you change anything in it, you approve it again.</p></Notice>
      </div>
      <Presentation valuation={valuation} onOpenSettings={onOpenSettings} />
    </div>
  );
}
