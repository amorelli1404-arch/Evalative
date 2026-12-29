"use client";

/**
 * components/dashboard/valuations/ValuationsView.tsx
 *
 * The Valuation Studio: every valuation as a list, a form to start one, and
 * the chosen one step by step. All of it comes from the agent and is kept in
 * this browser (lib/valuations.ts).
 */

import { useEffect, useRef, useState } from "react";
import KeptWhere from "../agency/KeptWhere";
import { useWhoseWork } from "../agency/useWorkScope";
import { WHO_SEES } from "../../../lib/agency/workScope";
import { clientOfProperty } from "../../../lib/clients";
import { localDay } from "../../../lib/followUps";
import { EMPTY_VALUATION_DETAILS } from "../../../lib/valuations";
import { useAgency, type ListingStart } from "../agency/AgencyProvider";
import { useAgencyIdentity } from "../agency/useAgencyIdentity";
import { useAgencyProperties } from "../agency/useAgencyProperties";
import PeopleFilter, { NothingChosen } from "../agency/PeopleFilter";
import { usePeopleChoice } from "../agency/usePeopleChoice";
import WaitingForAccount from "../agency/WaitingForAccount";
import { Card } from "../cards";
import DownloadCsv from "../DownloadCsv";
import type { PanelProps } from "../PremiumDashboard";
import RecentlyDeleted from "../removed/RecentlyDeleted";
import { DemoNotice, EmptyState } from "../states";
import { COLORS, TYPE } from "../theme";
import { PrimaryButton, SectionHeader, SourceNote, TextAction } from "../ui";
import { newDraftKey, useDraftShelf } from "../useKeptDraft";
import PropertyForm, { withRecord } from "./PropertyForm";
import { useValuationDesk, type ValuationDesk } from "./useValuationDesk";
import ValuationList, { valuationButtonId } from "./ValuationList";
import ValuationStudio from "./ValuationStudio";

/** A new valuation starts from the agent's own records, never from the sample's. */
function NewValuation({ desk, draftName, start, onAdded, onCancel }: { desk: ValuationDesk; draftName: string; start: ListingStart | null; onAdded: () => void; onCancel: () => void }) {
  const agency = useAgency();
  const { ownRecords } = useAgencyProperties();
  const identity = useAgencyIdentity();
  const clients = agency.isSample ? [] : agency.clients;
  const record = ownRecords.find(({ id }) => id === start?.propertyId) ?? null;
  const clientId = clients.find(({ id }) => id === start?.clientId)?.id ?? clientOfProperty(clients, record?.id ?? "")?.id ?? null;
  const details = withRecord({ ...EMPTY_VALUATION_DETAILS, clientId, agent: identity.isSample ? "" : identity.branding?.contact_name ?? "" }, record);
  return (
    <Card title="New valuation" titleId="new-valuation-title" description={agency.isSample ? "Your own valuation replaces the sample clients, listings and valuations." : "Start with the property. It is saved from here on."}>
      <PropertyForm draftName={draftName} start={details} records={ownRecords} clients={clients} submitLabel="Start the valuation" cancelLabel="Cancel" onSave={desk.add} onSaved={onAdded} onCancel={onCancel} isFocusedOnOpen />
    </Card>
  );
}

export default function ValuationsView({ onNavigate, onAnalyze }: PanelProps) {
  const { isReady, isSample, clients, chosenValuationId, setChosenValuationId, valuationRequest } = useAgency();
  const desk = useValuationDesk();
  const shelf = useDraftShelf();
  /** What was typed for a new valuation and not saved, whichever client or property it was started for. */
  const heldDraft = (): string | null => shelf.find(newDraftKey("valuation", null));
  // Open again where something was typed and not saved.
  const [isAdding, setIsAdding] = useState(() => heldDraft() !== null);
  const [start, setStart] = useState<ListingStart | null>(null);
  const [draftName, setDraftName] = useState(() => heldDraft() ?? newDraftKey("valuation", null));
  const pageRef = useRef<HTMLDivElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const statusRef = useRef<HTMLParagraphElement>(null);
  const shouldFocus = useRef(false);
  const today = localDay(new Date());
  const { valuations, status } = desk;
  const chosen = valuations.find(({ id }) => id === chosenValuationId) ?? null;

  // "New valuation" was pressed on another page. Taken once, so the next visit opens on the list again.
  useEffect(() => {
    if (valuationRequest === null) return;
    setStart(valuationRequest);
    setDraftName(newDraftKey("valuation", valuationRequest));
    setIsAdding(true);
    setChosenValuationId(null);
  }, [valuationRequest, setChosenValuationId]);

  // What was pressed is gone by now, so the focus goes to the valuation it opened.
  useEffect(() => {
    if (!shouldFocus.current) return;
    shouldFocus.current = false;
    headingRef.current?.focus();
  }, [chosenValuationId, isAdding]);

  const whoseWork = useWhoseWork();
  const { name: choiceName, isShown } = usePeopleChoice();
  const listed = valuations.filter(({ id }) => isShown("valuation", id));
  const focusAddButton = () => pageRef.current?.querySelector<HTMLElement>("button.ws-primary")?.focus();
  const open = (id: string) => {
    shouldFocus.current = true;
    desk.clearStatus();
    setIsAdding(false);
    setChosenValuationId(id);
  };
  const backToList = () => {
    const last = chosenValuationId;
    desk.clearStatus();
    setChosenValuationId(null);
    window.requestAnimationFrame(() => {
      const row = last === null ? null : document.getElementById(valuationButtonId(last));
      if (row) row.focus();
      else focusAddButton();
    });
  };
  const startAdding = () => {
    desk.clearStatus();
    setStart(null);
    setDraftName(heldDraft() ?? newDraftKey("valuation", null));
    setIsAdding(true);
  };
  const cancelAdding = () => {
    setIsAdding(false);
    window.requestAnimationFrame(focusAddButton);
  };

  if (!isReady) return <WaitingForAccount what="valuations" />;
  return (
    <div ref={pageRef} className="flex flex-col gap-5">
      {chosen === null
        ? <SectionHeader level="view" className="" eyebrow={choiceName ?? whoseWork} title="Valuations" description="Comparative market analyses for your clients, from the first comparable to the listing presentation." action={valuations.length > 0 && !isAdding ? <div className="flex flex-wrap items-center gap-3"><DownloadCsv page="valuations" hasRows onSaid={desk.say} /><PrimaryButton onClick={startAdding}>New valuation</PrimaryButton></div> : undefined} />
        : <div className="no-print"><TextAction className="min-h-[44px]" onClick={backToList}>All valuations</TextAction></div>}
      {isSample && <DemoNotice>These valuations, homes and clients are made up. Changes to them last for this visit.</DemoNotice>}
      <p ref={statusRef} role="status" tabIndex={-1} className={status.isShown && status.text !== "" ? "" : "sr-only"} style={{ ...TYPE.body, color: COLORS.ink }}>{status.text}</p>
      {chosen !== null ? (
        <ValuationStudio key={chosen.id} valuation={chosen} desk={desk} headingRef={headingRef} today={today} onNavigate={onNavigate} onRemoved={() => statusRef.current?.focus()} onClose={backToList} />
      ) : (
        <>
          {isAdding && <NewValuation key={draftName} draftName={draftName} desk={desk} start={start} onAdded={() => { shouldFocus.current = true; setIsAdding(false); }} onCancel={cancelAdding} />}
          {valuations.length === 0 && !isAdding && (
            <Card>
              <EmptyState title="Start your first valuation" action={<PrimaryButton onClick={startAdding}>New valuation</PrimaryButton>}>
                Enter the property, add homes that sold nearby and adjust for the differences. You get a value range, three list prices, your client&apos;s net proceeds and a listing presentation to print.
              </EmptyState>
            </Card>
          )}
          {!isAdding && onAnalyze && (
            <p className="no-print" style={{ ...TYPE.body, color: COLORS.inkMuted }}>
              Weighing up a purchase or a rental instead? <TextAction onClick={onAnalyze}>Analyze a property</TextAction>
            </p>
          )}
          {valuations.length > 0 && <PeopleFilter />}
          {valuations.length > 0 && listed.length === 0 && <Card><NothingChosen /></Card>}
          {listed.length > 0 && <ValuationList valuations={listed} clients={clients} today={today} onOpen={open} />}
          <RecentlyDeleted kind="valuation" onChanged={desk.clearStatus} />
        </>
      )}
      <SourceNote><KeptWhere shared="Valuations are kept with your agency: everyone on your team sees and can change them." apart={(scope) => <>Valuations are kept with your agency. {WHO_SEES[scope]}</>} here="Valuations are kept in this browser only: not backed up, and not visible on another device or to a colleague." /></SourceNote>
    </div>
  );
}
