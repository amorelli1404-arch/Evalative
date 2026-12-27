"use client";

/**
 * components/dashboard/market/MarketRecordsView.tsx
 *
 * Market -> Your market records: what homes sold for and how long they took,
 * from files the agency imported itself. The records are kept in this browser
 * (lib/marketRecords.ts); nothing is looked up.
 */

import { useRef, useState } from "react";
import KeptWhere from "../agency/KeptWhere";
import { localDay } from "../../../lib/followUps";
import { addMarketRecords, importsOf, withoutImport, type MarketImport as ImportedFile, type MarketRecord, type NewMarketRecord } from "../../../lib/marketRecords";
import { useAgency } from "../agency/AgencyProvider";
import WaitingForAccount from "../agency/WaitingForAccount";
import { Card } from "../cards";
import { dayText } from "../listings/listingText";
import type { PanelProps } from "../PremiumDashboard";
import { DemoNotice, EmptyState } from "../states";
import { COLORS, TYPE } from "../theme";
import { PrimaryButton, SectionHeader, SourceNote, TextAction } from "../ui";
import AreaMedians from "./AreaMedians";
import MarketImport from "./MarketImport";
import PastMedian from "./PastMedian";

const NOT_KEPT = "This browser refused to keep the change, so nothing was saved. Its storage may be full or blocked.";
const countText = (count: number, one: string, many: string): string => `${count.toLocaleString("en-US")} ${count === 1 ? one : many}`;

function Files({ files, onRemove }: { files: readonly ImportedFile[]; onRemove: (file: ImportedFile) => void }) {
  return (
    <Card title="Imported files" titleId="imported-files-title">
      <ul>
        {files.map((file) => (
          <li key={file.importId} className="flex flex-wrap items-center justify-between gap-x-6 py-1" style={{ ...TYPE.body, color: COLORS.ink, borderTop: `1px solid ${COLORS.hairline}` }}>
            <span className="min-w-0 break-words py-1">{file.source}, imported {dayText(file.importedOn)}: {countText(file.soldCount, "sold home", "sold homes")}, {countText(file.askingCount, "home for sale", "homes for sale")}</span>
            <TextAction className="min-h-[44px]" onClick={() => onRemove(file)}>Remove<span className="sr-only"> the file from {file.source}, imported {dayText(file.importedOn)}</span></TextAction>
          </li>
        ))}
      </ul>
    </Card>
  );
}

export default function MarketRecordsView({ onNavigate }: PanelProps) {
  const { isReady, isSample, marketRecords, updateMarketRecords, setChosenListingId } = useAgency();
  const [isImporting, setIsImporting] = useState(false);
  const [message, setMessage] = useState("");
  /** The list as it was before the last import or removal, for Undo. */
  const [previous, setPrevious] = useState<readonly MarketRecord[] | null>(null);
  const importRef = useRef<HTMLDivElement>(null);
  const statusRef = useRef<HTMLParagraphElement>(null);
  const today = localDay(new Date());
  const hasRecords = marketRecords.length > 0;

  const say = (text: string) => {
    setMessage(text);
    window.requestAnimationFrame(() => statusRef.current?.focus());
  };
  const add = (homes: readonly NewMarketRecord[]): string | null => {
    const before = isSample ? [] : marketRecords;
    const importId = `import-${crypto.randomUUID()}`;
    if (!updateMarketRecords((list) => addMarketRecords(list, homes, importId, today))) return NOT_KEPT;
    setPrevious(before);
    setMessage(`${countText(homes.length, "record", "records")} added.`);
    return null;
  };
  const close = () => {
    setIsImporting(false);
    window.requestAnimationFrame(() => statusRef.current?.focus());
  };
  const remove = (file: ImportedFile) => {
    const before = marketRecords;
    if (!updateMarketRecords((list) => withoutImport(list, file.importId))) return say(NOT_KEPT);
    setPrevious(before);
    return say(`${countText(file.soldCount + file.askingCount, "record", "records")} removed.`);
  };
  const undo = () => {
    if (previous === null) return;
    if (!updateMarketRecords(() => [...previous])) return say(NOT_KEPT);
    setPrevious(null);
    say("Your records are as they were before.");
  };
  const startImport = () => {
    setMessage("");
    setPrevious(null);
    setIsImporting(true);
    // The button that was pressed is gone by then.
    window.requestAnimationFrame(() => importRef.current?.focus());
  };

  if (!isReady) return <WaitingForAccount what="market records" />;
  return (
    <div className="flex flex-col gap-5">
      <SectionHeader level="view" className="" title="Your market records" description="Median prices and selling times from the sales records you import." action={hasRecords && !isImporting ? <PrimaryButton onClick={startImport}>Import records</PrimaryButton> : undefined} />
      {isSample && <DemoNotice>These sales and homes for sale are made up. Your own records replace all sample data.</DemoNotice>}
      <div className={message === "" ? "sr-only" : "flex flex-wrap items-center gap-x-4"}>
        <p ref={statusRef} role="status" tabIndex={-1} style={{ ...TYPE.body, color: COLORS.ink, outline: "none" }}>{message}</p>
        {previous !== null && <TextAction className="min-h-[44px]" onClick={undo}>Undo</TextAction>}
      </div>
      {isImporting && (
        <div ref={importRef} tabIndex={-1} role="group" aria-labelledby="market-import-title" style={{ outline: "none" }}>
          <Card title="Import records" titleId="market-import-title"><MarketImport existing={isSample ? [] : marketRecords} today={today} onAdd={add} onClose={close} /></Card>
        </div>
      )}
      {!hasRecords && !isImporting && (
        <EmptyState title="No market records yet" action={<PrimaryButton onClick={startImport}>Import records</PrimaryButton>}>
          Import sold homes from your MLS. You then see the local medians here, and which active listings have passed them.
        </EmptyState>
      )}
      {hasRecords && (
        <>
          <AreaMedians records={marketRecords} today={today} isSample={isSample} />
          <PastMedian records={marketRecords} today={today} isSample={isSample} onOpenListing={(listing) => { setChosenListingId(listing.id); onNavigate("listings"); }} />
          <Files files={importsOf(marketRecords)} onRemove={remove} />
        </>
      )}
      <SourceNote><KeptWhere shared="Records are kept with your agency, and the whole team uses them." here="Your records are kept in this browser only. Another browser or computer does not have them." /></SourceNote>
    </div>
  );
}
