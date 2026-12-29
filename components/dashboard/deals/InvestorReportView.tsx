"use client";

/**
 * components/dashboard/deals/InvestorReportView.tsx
 *
 * Reports -> Investor report: the open property's investment figures as a
 * branded report for a client, as it will print. The figures are changed
 * under Investment returns.
 */

import { useCallback, useMemo, useState } from "react";
import { clientOfProperty } from "../../../lib/clients";
import type { FigureKey } from "../../../lib/checkedFigures";
import { INVESTOR_REPORT_TITLE, buildInvestorReport, uncheckedKeys, unconfirmedFigures, type InvestorReportInput } from "../../../lib/investorReport";
import { SAMPLE_PROPERTIES } from "../../../lib/sampleAgency";
import { useConnectedProperty } from "../AssumptionsContext";
import { useAgency } from "../agency/AgencyProvider";
import { useAgencyIdentity } from "../agency/useAgencyIdentity";
import { useClientPeople } from "../agency/useWorkScope";
import { Card, Notice, SecondaryButton } from "../cards";
import { SelectField } from "../personal/fields";
import PresentationPaper, { PresentationPrintLayer } from "../presentation/PresentationPaper";
import type { PanelProps } from "../PremiumDashboard";
import styles from "../reportStudio.module.css";
import { DemoNotice, EmptyState, ErrorState, LoadingState } from "../states";
import { COLORS, SHADOW, SPACE, TYPE } from "../theme";
import { PrimaryButton, SectionHeader, SourceNote, TextAction, formatCurrency } from "../ui";
import { useKnownRecords } from "../useKnownRecords";
import { useOpenProperty } from "../workspace/useOpenProperty";
import { useDealInputs, type DealInputs } from "./useDealInputs";

type ReportProperty = InvestorReportInput["property"] & { id: string };

/** The property the figures belong to. Null while it is still being opened. */
function useReportProperty({ assumptions, isSample }: DealInputs): ReportProperty | null {
  const { id, title, locality } = useOpenProperty();
  const record = useKnownRecords().find((entry) => entry.id === id) ?? null;
  if (isSample) return { ...SAMPLE_PROPERTIES[0], livingAreaSqft: assumptions.livingAreaSqft };
  if (id === null || title === null) return null;
  return { id, title, locality: locality ?? "", livingAreaSqft: record?.livingAreaSqft ?? null, bedrooms: record?.bedrooms ?? null, bathrooms: record?.bathrooms ?? null };
}

const NOT_KEPT = "This browser refused to keep that. Its storage may be full or blocked.";

/** What the agent should look at first: figures nobody entered, and one button to say they are right. */
function CheckFirst({ inputs, gaps }: { inputs: DealInputs; gaps: readonly string[] }) {
  const [message, setMessage] = useState("");
  const unconfirmed = unconfirmedFigures(inputs);
  const isOpen = unconfirmed.length > 0 || gaps.length > 0;
  const confirm = () => setMessage(inputs.check(uncheckedKeys(inputs)) ? "Confirmed. They are on the report as your figures." : NOT_KEPT);
  if (!isOpen && message === "") return null;
  return (
    <Card title="Check before you hand it over" titleId="investor-check-title">
      <div className="flex flex-col gap-3" style={{ ...TYPE.body, color: COLORS.ink }}>
        {unconfirmed.length > 0 && <p>Still at the starting figure: {unconfirmed.join(", ")}. The report marks them as not confirmed.</p>}
        {gaps.length > 0 && <p>None entered, so counted as zero: {gaps.join(", ")}.</p>}
        {isOpen && !inputs.isSample && <div><SecondaryButton size="md" onClick={confirm}>These are right</SecondaryButton></div>}
        <p role="status" className={message === "" ? "sr-only" : ""}>{message}</p>
      </div>
    </Card>
  );
}

function Studio({ property, inputs, onNavigate }: { property: ReportProperty; inputs: DealInputs } & Pick<PanelProps, "onNavigate">) {
  const { clients, isSample: isSampleAgency } = useAgency();
  const identity = useAgencyIdentity();
  const { labelOf } = useClientPeople();
  const [clientId, setClientId] = useState<string | null>(null);
  const [generatedOn, setGeneratedOn] = useState(() => new Date());
  const [isPrinting, setIsPrinting] = useState(false);
  const finishPrinting = useCallback(() => setIsPrinting(false), []);
  // A made-up agency or client never goes on a report about a real property.
  const branding = identity.isSample && !inputs.isSample ? null : identity.branding;
  const known = isSampleAgency && !inputs.isSample ? [] : clients;
  const chosenId = clientId ?? clientOfProperty(known, property.id)?.id ?? "";
  const client = known.find(({ id }) => id === chosenId) ?? null;
  const report = useMemo(
    () => buildInvestorReport({ property, assumptions: inputs.assumptions, origins: inputs.origins, lookups: inputs.lookups, client, branding, generatedOn, isSample: inputs.isSample }),
    [property, inputs, client, branding, generatedOn],
  );
  const missing = [...(branding?.agency_name ? [] : ["agency name"]), ...(branding?.contact_name ? [] : ["agent name"])];
  const print = () => {
    setGeneratedOn(new Date());
    setIsPrinting(true);
  };
  return (
    <div className={styles.studio}>
      <div className={`no-print min-w-0 ${SPACE.block} ${styles.settings}`}>
        <Card title={property.title} titleId="investor-settings-title" description={property.locality}>
          <div className="flex flex-col gap-4">
            {known.length > 0 && <SelectField label="Prepared for" value={chosenId} onChange={setClientId} options={known.map((one) => ({ value: one.id, label: labelOf(one) }))} emptyLabel="No name on the report" hint={client?.isUnnamed ? "This client's name is left off reports." : undefined} />}
            <PrimaryButton onClick={print}>Print or save as PDF</PrimaryButton>
            <SecondaryButton size="md" onClick={() => onNavigate("financial")}>Change the figures</SecondaryButton>
            <SourceNote>Choose “Save as PDF” in the print window to keep a file.</SourceNote>
          </div>
        </Card>
        <CheckFirst inputs={inputs} gaps={report.gaps} />
      </div>
      <div className={`min-w-0 ${SPACE.block} ${styles.preview}`}>
        {missing.length > 0 && (
          <Notice tone="warning" className="no-print" title={`Your ${missing.join(" and ")} ${missing.length > 1 ? "are" : "is"} not on this report`} actions={<SecondaryButton size="md" onClick={() => onNavigate("profile")}>Add in Settings</SecondaryButton>}>
            It prints without {missing.length > 1 ? "them" : "it"}.
          </Notice>
        )}
        <div className={`w-full ${styles.sheet}`} style={{ boxShadow: SHADOW.sheet }}><PresentationPaper report={report} /></div>
      </div>
      {isPrinting && <PresentationPrintLayer report={report} onDone={finishPrinting} />}
    </div>
  );
}

function Report({ onNavigate }: Pick<PanelProps, "onNavigate">) {
  const { isReady } = useAgency();
  const inputs = useDealInputs();
  const property = useReportProperty(inputs);
  const { loadError, canRetryLoad, retryLoad } = useConnectedProperty();
  if (loadError !== null) return <ErrorState message={loadError} onRetry={canRetryLoad ? retryLoad : undefined}>The investor report needs the property first.</ErrorState>;
  if (!isReady || property === null || inputs.isLoading) return <LoadingState label="Loading the property" />;
  const { assumptions, origins } = inputs;
  // A report on a price or a rent nobody entered would be about no property at all.
  const needed = ([["homeValue", "price"], ["monthlyRent", "rent"]] as const).filter(([key]) => origins[key] === "starting" || !(assumptions[key] > 0));
  if (needed.length > 0) {
    const names = needed.map(([, name]) => name).join(" and ");
    // A real rent can happen to be the starting one.
    const confirmable: FigureKey[] = needed.filter(([key]) => assumptions[key] > 0).map(([key]) => key);
    return (
      <EmptyState title={`Enter the ${names} of ${property.title} first`} action={<PrimaryButton onClick={() => onNavigate("financial")}>Enter the figures</PrimaryButton>}>
        The investor report is worked out from {needed.length > 1 ? "them" : "it"}.
        {confirmable.length === needed.length && (
          <span className="block mt-2"><TextAction className="min-h-[44px]" onClick={() => inputs.check(confirmable)}>{needed.map(([key, name]) => `The ${name} is ${formatCurrency(assumptions[key])}`).join(" and ").replace(" and The", " and the")}</TextAction></span>
        )}
      </EmptyState>
    );
  }
  return <Studio key={property.id} property={property} inputs={inputs} onNavigate={onNavigate} />;
}

export default function InvestorReportView({ onNavigate }: PanelProps) {
  const { isSample } = useDealInputs();
  return (
    <div className="flex flex-col gap-5">
      <SectionHeader level="view" className="" title={INVESTOR_REPORT_TITLE} description="Income, cash flow and returns of the open property in one report for your client." />
      {isSample && <DemoNotice>This is a made-up property. Open one of your own to prepare its report.</DemoNotice>}
      <Report onNavigate={onNavigate} />
    </div>
  );
}
