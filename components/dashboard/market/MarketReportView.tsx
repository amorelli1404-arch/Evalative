"use client";

/**
 * components/dashboard/market/MarketReportView.tsx
 *
 * Reports -> Market report: one page about one area, under the agency's own
 * name, from the sales it imported (lib/marketReport.ts).
 */

import { useCallback, useState } from "react";
import { localDay } from "../../../lib/followUps";
import { buildMarketReport } from "../../../lib/marketReport";
import { MARKET_PERIODS, areasOf, type MarketPeriod } from "../../../lib/marketRecords";
import { shownMarket } from "../../../lib/marketSnapshot";
import { useAgency } from "../agency/AgencyProvider";
import { useAgencyIdentity } from "../agency/useAgencyIdentity";
import WaitingForAccount from "../agency/WaitingForAccount";
import { Notice, SecondaryButton } from "../cards";
import { SelectField } from "../personal/fields";
import type { PanelProps } from "../PremiumDashboard";
import PresentationPaper, { PresentationPrintLayer } from "../presentation/PresentationPaper";
import { missingIdentity } from "../presentation/usePresentation";
import styles from "../reportStudio.module.css";
import SlidingTabs from "../SlidingTabs";
import { DataTag, EmptyState } from "../states";
import { SHADOW, SPACE } from "../theme";
import { PrimaryButton, SectionHeader, SourceNote } from "../ui";

const PERIOD_TABS = MARKET_PERIODS.map((months) => ({ key: String(months), label: `${months} months` }));

function Report({ area, months, onNavigate }: { area: string; months: MarketPeriod } & Pick<PanelProps, "onNavigate">) {
  const { marketRecords, isSample, setMarketChoice } = useAgency();
  const { branding } = useAgencyIdentity();
  const [generatedOn, setGeneratedOn] = useState(() => new Date());
  const [isPrinting, setIsPrinting] = useState(false);
  const finish = useCallback(() => setIsPrinting(false), []);
  const report = buildMarketReport({ area, months, records: marketRecords, branding, generatedOn, today: localDay(generatedOn), isSample });
  const missing = missingIdentity(branding, "");
  const print = () => {
    setGeneratedOn(new Date());
    setIsPrinting(true);
  };
  return (
    <div className={styles.studio}>
      <aside aria-label="Report settings" className={`ws-panel no-print p-4 md:p-5 ${styles.settings}`}>
        {isSample && <p className="mb-3"><DataTag kind="Sample data" /></p>}
        <div className="flex flex-col gap-4">
          <SelectField label="Area" value={area} onChange={(name) => setMarketChoice({ area: name, months })} options={areasOf(marketRecords).map((name) => ({ value: name, label: name }))} />
          <SlidingTabs label="Sold in the last" options={PERIOD_TABS} active={String(months)} onChange={(key) => setMarketChoice({ area, months: Number(key) as MarketPeriod })} />
          <PrimaryButton onClick={print}>Print or save as PDF</PrimaryButton>
          <SourceNote>Opens your browser&apos;s print dialog. Choose &quot;Save as PDF&quot; there to keep a file. Homes for sale are only counted, never named.</SourceNote>
        </div>
      </aside>
      <div className={`min-w-0 ${SPACE.block} ${styles.preview}`}>
        {missing.length > 0 && (
          <Notice tone="warning" title={`Your ${missing.join(" and ")} ${missing.length > 1 ? "are" : "is"} not on it`} className="no-print" actions={<SecondaryButton size="md" onClick={() => onNavigate("profile")}>Add in Settings</SecondaryButton>}>It prints without {missing.length > 1 ? "them" : "it"}.</Notice>
        )}
        <div className={`w-full ${styles.sheet}`} style={{ boxShadow: SHADOW.sheet }}><PresentationPaper report={report} /></div>
      </div>
      {isPrinting && <PresentationPrintLayer report={report} onDone={finish} />}
    </div>
  );
}

export default function MarketReportView({ onNavigate }: PanelProps) {
  const { isReady, marketRecords, marketChoice } = useAgency();
  if (!isReady) return <WaitingForAccount what="market records" />;
  const market = shownMarket(marketRecords, marketChoice, localDay(new Date()));
  return (
    <div>
      <SectionHeader level="view" title="Market report" description="One page about an area, from the sales you imported, with your agency's name on it." />
      {market === null
        ? <EmptyState title="No market records yet" action={<PrimaryButton onClick={() => onNavigate("market_records")}>Go to market records</PrimaryButton>}>Import sold homes from your MLS first. The report is made from them.</EmptyState>
        : <Report {...market} onNavigate={onNavigate} />}
    </div>
  );
}
