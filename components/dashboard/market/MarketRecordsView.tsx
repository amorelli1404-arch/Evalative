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
import { confirmedBefore, withoutConfirming, type ConfirmedBefore } from "../../../lib/marketImport";
import { addMarketRecords, confirmListed, importsOf, newImportId, undoOf, withUndone, withoutImport, type MarketImport as ImportedFile, type MarketUndo, type NewMarketRecord } from "../../../lib/marketRecords";
import { useAgency } from "../agency/AgencyProvider";
import WaitingForAccount from "../agency/WaitingForAccount";
import { Card, SecondaryButton } from "../cards";
import { dayText } from "../listings/listingText";
import type { PanelProps } from "../PremiumDashboard";
import { DemoNotice, EmptyState } from "../states";
import { COLORS, TYPE } from "../theme";
import { PrimaryButton, SectionHeader, SourceNote, TextAction } from "../ui";
import AreaMedians from "./AreaMedians";
import MarketChanges from "./MarketChanges";
import MarketImport from "./MarketImport";
import MarketSupply from "./MarketSupply";
import PastMedian from "./PastMedian";

const NOT_KEPT = "This browser refused to keep the change, so nothing was saved. Its storage may be full or blocked.";
const countText = (count: number, one: string, many: string): string => `${count.toLocaleString("en-US")} ${count === 1 ? one : many}`;

function Files({ files, onRemove }: { files: readonly ImportedFile[]; onRemove: (file: ImportedFile) => void }) {
  return (
    <Card title="Imported files" titleId="imported-files-title">
      <ul>
        {files.map((file) => (
          <li key={file.importId} className="flex flex-wrap items-center justify-between gap-x-6 py-1" style={{ ...TYPE.body, color: COLORS.ink, borderTop: `1px solid ${COLORS.hairline}` }}>
            <span className="min-w-0 break-words py-1">{file.source}, imported {dayText(file.importedOn)}: {countText(file.soldCount, "sold home", "sold homes")}, {countText(file.askingCount, "home for sale", "homes for sale")}{file.heldCount > 0 && `, ${file.heldCount.toLocaleString("en-US")} under contract or not yet for sale`}{file.offCount > 0 && `, ${countText(file.offCount, "ended listing", "ended listings")}`}</span>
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
  /** The last import or removal, for Undo. */
  const [lastChange, setLastChange] = useState<(MarketUndo & { confirmed?: ConfirmedBefore }) | null>(null);
  const importRef = useRef<HTMLDivElement>(null);
  const statusRef = useRef<HTMLParagraphElement>(null);
  const today = localDay(new Date());
  const hasRecords = marketRecords.length > 0;

  const say = (text: string) => {
    setMessage(text);
    window.requestAnimationFrame(() => statusRef.current?.focus());
  };
  const add = (homes: readonly NewMarketRecord[], fileKey: string, stillForSale: ReadonlySet<string>): string | null => {
    const before = isSample ? [] : marketRecords;
    const importId = newImportId(new Date(), fileKey);
    const confirmed = confirmedBefore(before, stillForSale, today, fileKey);
    if (!updateMarketRecords((list) => addMarketRecords(confirmListed(list, stillForSale, today, fileKey), homes, importId, today))) return NOT_KEPT;
    setLastChange({ ...undoOf(before, addMarketRecords(before, homes, importId, today), importId), confirmed });
    setMessage([
      ...(homes.length > 0 ? [`${countText(homes.length, "record", "records")} added.`] : []),
      ...(stillForSale.size > 0 ? [`${countText(stillForSale.size, "home", "homes")} for sale confirmed.`] : []),
    ].join(" "));
    return null;
  };
  const close = () => {
    setIsImporting(false);
    window.requestAnimationFrame(() => statusRef.current?.focus());
  };
  const remove = (file: ImportedFile) => {
    const change = undoOf(marketRecords, withoutImport(marketRecords, file.importId), null);
    if (!updateMarketRecords((list) => withoutImport(list, file.importId))) return say(NOT_KEPT);
    setLastChange(change);
    // Their earlier versions gave way when this file came in.
    const updated = change.removed.filter(({ olderFiles }) => olderFiles !== undefined).length;
    const lost = updated === 0 ? "" : ` That includes ${countText(updated, "home", "homes")} from an earlier file that this one had updated. Import the earlier file again to have ${updated === 1 ? "it" : "them"} back.`;
    return say(`${countText(change.removed.length, "record", "records")} removed.${lost}`);
  };
  const undo = () => {
    if (lastChange === null) return;
    if (!updateMarketRecords((list) => withoutConfirming(withUndone(list, lastChange), lastChange.confirmed ?? new Map()))) return say(NOT_KEPT);
    setLastChange(null);
    say("Undone.");
  };
  const startImport = () => {
    setMessage("");
    setLastChange(null);
    setIsImporting(true);
    // The button that was pressed is gone by then.
    window.requestAnimationFrame(() => importRef.current?.focus());
  };

  if (!isReady) return <WaitingForAccount what="market records" />;
  return (
    <div className="flex flex-col gap-5">
      <SectionHeader level="view" className="" title="Your market records" description="Median prices and selling times from the sales records you import." action={hasRecords && !isImporting ? (
        <div className="flex flex-wrap items-center gap-3">
          <SecondaryButton size="md" onClick={() => onNavigate("market_report")}>Market report</SecondaryButton>
          <PrimaryButton onClick={startImport}>Import records</PrimaryButton>
        </div>
      ) : undefined} />
      {isSample && <DemoNotice>These sales and homes for sale are made up. Your own records replace all sample data.</DemoNotice>}
      <div className={message === "" ? "sr-only" : "flex flex-wrap items-center gap-x-4"}>
        <p ref={statusRef} role="status" tabIndex={-1} style={{ ...TYPE.body, color: COLORS.ink, outline: "none" }}>{message}</p>
        {lastChange !== null && <TextAction className="min-h-[44px]" onClick={undo}>Undo</TextAction>}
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
          <MarketChanges records={marketRecords} today={today} isSample={isSample} />
          <AreaMedians records={marketRecords} today={today} isSample={isSample} />
          <MarketSupply records={marketRecords} today={today} isSample={isSample} />
          <PastMedian records={marketRecords} today={today} isSample={isSample} onOpenListing={(listing) => { setChosenListingId(listing.id); onNavigate("listings"); }} />
          <Files files={importsOf(marketRecords)} onRemove={remove} />
        </>
      )}
      <SourceNote><KeptWhere shared="Records are kept with your agency, and the whole team uses them." here="Your records are kept in this browser only. Another browser or computer does not have them." /></SourceNote>
    </div>
  );
}
