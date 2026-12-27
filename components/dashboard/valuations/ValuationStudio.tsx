"use client";

/**
 * components/dashboard/valuations/ValuationStudio.tsx
 *
 * One valuation, step by step. Every step can be opened at any time, and
 * each change is saved as it is made, so the agent can leave and come back.
 */

import { useEffect, useId, useRef, useState, type RefObject } from "react";
import { flushSync } from "react-dom";
import { VALUATION_STEPS, stepIndex, type Valuation, type ValuationStep } from "../../../lib/valuations";
import { useAgency } from "../agency/AgencyProvider";
import { useAgencyProperties } from "../agency/useAgencyProperties";
import { Card, Notice, SecondaryButton } from "../cards";
import NetSheetPanel from "../listings/NetSheetPanel";
import { dayText } from "../listings/listingText";
import type { PanelProps } from "../PremiumDashboard";
import { DataTag } from "../states";
import { COLORS, TYPE } from "../theme";
import { PrimaryButton, TextAction } from "../ui";
import AdjustmentsStep from "./AdjustmentsStep";
import ApprovalStep from "./ApprovalStep";
import ComparablesStep from "./ComparablesStep";
import PricesStep from "./PricesStep";
import PropertyForm from "./PropertyForm";
import RangeStep from "./RangeStep";
import StepNav from "./StepNav";
import type { PatchValuation, ValuationDesk } from "./useValuationDesk";

const STEP_TEXT: Record<ValuationStep, string> = {
  property: "The home you are valuing, and for which client.",
  comparables: "Homes like it that sold, typed in or imported from a CSV file.",
  adjustments: "Choose which homes count, and allow for how each differs from the property.",
  range: "What the adjusted sales say, and how strong they are as evidence.",
  prices: "Compare three list prices with the range.",
  proceeds: "What your client would keep at each price.",
  approval: "Approve the valuation to create the listing presentation.",
};

/** What would be lost by leaving the step: a field that cannot be read, or a form or file that is still open. */
const UNREAD = 'input:not([type="checkbox"])[aria-invalid="true"], select[aria-invalid="true"]';
const OPEN_ENTRY = "form, [data-unsaved]";

function unsavedIn(content: HTMLElement | null, step: ValuationStep): HTMLElement | null {
  const unread = content?.querySelector<HTMLElement>(UNREAD) ?? null;
  // The property's own form saves as it goes, so being open is no reason to hold it.
  return unread ?? (step === "property" ? null : content?.querySelector<HTMLElement>(OPEN_ENTRY) ?? null);
}

function showEntry(entry: HTMLElement) {
  const field = entry.matches("input, select") ? entry : entry.querySelector<HTMLElement>("input:not(.sr-only), select, button");
  field?.focus();
  field?.scrollIntoView({ block: "center" });
}

function Unsaved({ onShow }: { onShow: () => void }) {
  const showRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    showRef.current?.scrollIntoView({ block: "center" });
    showRef.current?.querySelector("button")?.focus({ preventScroll: true });
  }, []);
  return (
    <div ref={showRef}>
      <Notice tone="warning" role="alert" title="Something here is not saved yet" actions={<SecondaryButton size="md" onClick={onShow}>Show me</SecondaryButton>}>Save it, correct it or cancel it. Then you can go to another step.</Notice>
    </div>
  );
}

function RemoveValuation({ address, onConfirm, onCancel }: { address: string; onConfirm: () => void; onCancel: () => void }) {
  const textId = useId();
  const keepRef = useRef<HTMLButtonElement>(null);
  useEffect(() => { keepRef.current?.focus(); }, []);
  return (
    <div role="group" aria-label={`Remove the valuation of ${address}`} aria-describedby={textId}>
      <Notice
        tone="negative"
        title={`Remove the valuation of ${address}?`}
        actions={
          <>
            <button type="button" className="ws-secondary px-3.5 min-h-[44px]" onClick={onConfirm}><span style={{ color: COLORS.clay }}>Yes, remove</span></button>
            <button ref={keepRef} type="button" className="ws-secondary px-3.5 min-h-[44px]" onClick={onCancel}>Keep</button>
          </>
        }
      >
        <p id={textId}>Its comparables, adjustments, prices and costs are deleted. This cannot be undone. The client and the saved property stay.</p>
      </Notice>
    </div>
  );
}

interface ValuationStudioProps extends Pick<PanelProps, "onNavigate"> {
  valuation: Valuation;
  desk: ValuationDesk;
  headingRef: RefObject<HTMLHeadingElement>;
  today: string;
  onRemoved: () => void;
  onClose: () => void;
}

function Step({ valuation, desk, today, onNavigate, onClose, onOpen, onPatch }: Omit<ValuationStudioProps, "headingRef" | "onRemoved"> & { onOpen: (step: ValuationStep) => void; onPatch: PatchValuation }) {
  const { clients } = useAgency();
  const { records } = useAgencyProperties();
  switch (valuation.step) {
    case "property":
      return (
        <Card>
          <PropertyForm
            start={valuation} records={records} clients={clients} submitLabel="Continue to comparables" cancelLabel="Back to all valuations"
            onAutosave={(details) => onPatch(() => details, "Property saved.")} onSave={(details) => onPatch(() => details, "Property saved.")} onSaved={() => onOpen("comparables")} onCancel={onClose}
          />
        </Card>
      );
    case "comparables": return <ComparablesStep valuation={valuation} today={today} onPatch={onPatch} />;
    case "adjustments": return <AdjustmentsStep valuation={valuation} onPatch={onPatch} />;
    case "range": return <RangeStep valuation={valuation} today={today} onOpen={onOpen} />;
    case "prices": return <PricesStep valuation={valuation} onPatch={onPatch} onOpen={onOpen} />;
    case "proceeds": return <NetSheetPanel listing={{ prices: valuation.prices, listPrice: null, costs: valuation.costs }} onPatch={onPatch} missingPriceText="A list price, from the list prices step" />;
    case "approval": return <ApprovalStep valuation={valuation} today={today} onOpen={onOpen} onApprove={() => desk.approve(valuation)} onOpenSettings={() => onNavigate("profile")} />;
  }
}

export default function ValuationStudio(props: ValuationStudioProps) {
  const { valuation, desk, headingRef, onRemoved } = props;
  const { clients, isSample } = useAgency();
  const [isRemoving, setIsRemoving] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  /** Counts the times an unsaved entry held the step, so that each one is shown afresh. Zero is none. */
  const [held, setHeld] = useState(0);
  const stepRef = useRef<HTMLHeadingElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const { property, step, approvedOn } = valuation;
  const index = stepIndex(step);
  const previous = VALUATION_STEPS[index - 1];
  const next = VALUATION_STEPS[index + 1];
  const client = clients.find(({ id }) => id === valuation.clientId);

  const onPatch: PatchValuation = (change, message) => desk.patch(valuation, change, message);
  const open = (key: ValuationStep) => {
    // The field being typed in saves when it is left, which has to happen before the step goes.
    const field = document.activeElement;
    if (field instanceof HTMLInputElement) flushSync(() => field.blur());
    if (key !== step && unsavedIn(contentRef.current, step) !== null) {
      setHeld((count) => count + 1);
      return;
    }
    setHeld(0);
    const wrong = onPatch(() => ({ step: key }), `Step ${stepIndex(key) + 1}, ${VALUATION_STEPS[stepIndex(key)].label}.`);
    setProblem(wrong);
    if (wrong !== null) return;
    window.requestAnimationFrame(() => {
      stepRef.current?.focus({ preventScroll: true });
      stepRef.current?.scrollIntoView({ block: "center" });
    });
  };

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
        <div className="min-w-0">
          <h2 ref={headingRef} tabIndex={-1} className="break-words" style={{ ...TYPE.viewTitle, color: COLORS.ink }}>{property.address}</h2>
          <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1" style={{ ...TYPE.body, color: COLORS.inkMuted }}>
            {[property.locality, client?.name, approvedOn === null ? "In progress" : `Approved ${dayText(approvedOn)}`].filter(Boolean).join(" \u00b7 ")}
            {isSample && <DataTag kind="Sample data" />}
          </p>
        </div>
        <div className="no-print"><TextAction className="min-h-[44px]" onClick={() => setIsRemoving(true)}>Remove</TextAction></div>
      </header>
      {isRemoving && <RemoveValuation address={property.address} onConfirm={() => { if (desk.remove(valuation)) onRemoved(); else setIsRemoving(false); }} onCancel={() => { setIsRemoving(false); headingRef.current?.focus(); }} />}
      <StepNav valuation={valuation} onOpen={open} />
      <div>
        <h3 ref={stepRef} tabIndex={-1} style={{ ...TYPE.sectionTitle, color: COLORS.ink }}>{VALUATION_STEPS[index].label}</h3>
        <p className="mt-1" style={{ ...TYPE.body, color: COLORS.inkMuted }}>{STEP_TEXT[step]}</p>
      </div>
      {problem && <p role="alert" style={{ ...TYPE.body, color: COLORS.clay }}>{problem}</p>}
      {held > 0 && <Unsaved key={held} onShow={() => { const entry = unsavedIn(contentRef.current, step); setHeld(0); if (entry !== null) showEntry(entry); }} />}
      <div ref={contentRef} onClick={() => { if (held > 0) window.requestAnimationFrame(() => { if (unsavedIn(contentRef.current, step) === null) setHeld(0); }); }}>
        <Step {...props} onOpen={open} onPatch={onPatch} />
      </div>
      {step !== "property" && (
        <div
          className="no-print flex flex-wrap items-center gap-3"
          // Pressing the button must not take the focus yet: the field above would save, the page would grow and the button move away from the pointer.
          onMouseDown={(event) => event.preventDefault()}
        >
          {next && <PrimaryButton onClick={() => open(next.key)}>Continue to {next.label.toLowerCase()}</PrimaryButton>}
          {previous && <SecondaryButton size="md" onClick={() => open(previous.key)}>Back to {previous.label.toLowerCase()}</SecondaryButton>}
        </div>
      )}
    </div>
  );
}
