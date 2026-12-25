"use client";

/**
 * components/dashboard/home/PropertyStage.tsx
 *
 * The first screen: one home's name and what is known of it, its key figures
 * right under that, then the decision tools, then the rest about it (./stage). With several
 * homes the reader steps through them in place; nothing is opened until they
 * ask. The panels are given only figures that are really known.
 */

import { useEffect, useState, type ReactNode } from "react";
import type { PropertyMarketData } from "../../../lib/api/client";
import type { PropertyAssumptions } from "../../../lib/premiumTypes";
import type { PropertyRecord } from "../../../lib/propertyRecords";
import type { OpenRecord } from "../PropertyCards";
import { COLORS, TYPE } from "../theme";
import { usePropertyPhoto } from "../workspace/usePropertyPhoto";
import HomeStatement from "./HomeStatement";
import HomeFacts from "./stage/HomeFacts";
import OwnershipGauge from "./stage/OwnershipGauge";
import PathCard from "./stage/PathCard";
import PlaceCard from "./stage/PlaceCard";
import StageBackdrop from "./stage/StageBackdrop";
import StageHeader, { StageChip, StageTitle } from "./stage/StageHeader";

interface PropertyStageProps {
  /** In the order to step through; empty while the list loads and before there is a home. */
  records: readonly PropertyRecord[];
  /** The one shown first. */
  leadId: string | null;
  isLoading: boolean;
  /** The account's homes could not be read, so an empty screen does not mean there are none. */
  isUnavailable: boolean;
  assumptionsOf: (record: PropertyRecord) => PropertyAssumptions | null;
  marketOf: (record: PropertyRecord) => PropertyMarketData | null;
  /** Why the open home's market data is missing, when loading it failed. */
  marketError: string | null;
  onOpen: OpenRecord;
  onManage: () => void;
  /** Null while an address cannot be looked up. */
  onAddAddress: (() => void) | null;
  onAddHome: () => void;
  /** The sample home, while it is the one open and there is none of the reader's own. */
  sample: ReactNode | null;
  /** The decision tools, for the home on screen. */
  tools: (record: PropertyRecord | null) => ReactNode;
  /** The greeting panel. */
  children: ReactNode;
}

/** The entrance plays once per visit; coming back to the dashboard is not an arrival. */
let hasEntered = false;

/** Where the home's name goes, before there is a home to name. */
function EmptyHeader({ isLoading, isUnavailable }: { isLoading: boolean; isUnavailable: boolean }) {
  return (
    <div className="ws-stage-header ws-glass ws-stage-card">
      {!isLoading && (
        <div className="min-w-0">
          <StageTitle id="stage-title">{isUnavailable ? "Your properties go here" : "Your first property goes here"}</StageTitle>
          <p className="ws-in-up mt-2 max-w-md" style={{ ...TYPE.body, color: COLORS.ink }}>{isUnavailable ? "Their photos, values, equity and cash flow, once they load." : "Its photo, value, equity and cash flow, once you add it."}</p>
        </div>
      )}
      <p className="ws-in-up no-print"><StageChip>Example photo</StageChip></p>
    </div>
  );
}

/** One component for every state, so the photo and the greeting stay put when the homes arrive. */
export default function PropertyStage({ records, leadId, isLoading, isUnavailable, assumptionsOf, marketOf, marketError, onOpen, onManage, onAddAddress, onAddHome, sample, tools, children }: PropertyStageProps) {
  const [enter, setEnter] = useState<"first" | "again" | "next" | "previous">(hasEntered ? "again" : "first");
  useEffect(() => { hasEntered = true; }, []);
  // Stepping lasts until another home is put first.
  const [stepped, setStepped] = useState<{ leadId: string | null; id: string } | null>(null);
  const shownId = stepped !== null && stepped.leadId === leadId && records.some((record) => record.id === stepped.id) ? stepped.id : leadId;
  const index = Math.max(0, records.findIndex((record) => record.id === shownId));
  const record: PropertyRecord | undefined = records[index];
  const photo = usePropertyPhoto(record?.id ?? null);
  const market = record ? marketOf(record) : null;
  const step = (by: 1 | -1) => {
    setEnter(by === 1 ? "next" : "previous");
    setStepped({ leadId, id: records[(index + by + records.length) % records.length].id });
  };
  return (
    <div role="region" aria-label={record?.title ?? (sample ? "Sample property" : "Your property")} data-enter={enter} className="ws-stage-group">
    <div data-enter={enter} className={`ws-stage ${record ? "" : "ws-stage--empty"}`}>
      <StageBackdrop photoUrl={photo.url} isRead={photo.isRead} />
      {/* On paper the photo sits in the page; only the user's own is printed. */}
      {/* eslint-disable-next-line @next/next/no-img-element -- a file in this browser */}
      {record && photo.url && <img src={photo.url} alt={`Your photo of ${record.title}`} className="ws-print-photo" />}
      {record
        ? <StageHeader record={record} photo={photo} index={index} count={records.length} onStep={step} onOpen={onOpen} onManage={onManage} onAddHome={onAddHome} />
        : sample ?? <EmptyHeader isLoading={isLoading} isUnavailable={isUnavailable} />}
      {record && <HomeFacts key={`facts-${record.id}`} record={record} onOpen={onOpen} />}
      {tools(record ?? null)}
      <div className="ws-stage-left">
        {children}
        {record && <PlaceCard key={record.id} record={record} market={market} marketError={marketError} onOpen={onOpen} onAddAddress={onAddAddress} />}
      </div>
      {record && <PathCard key={`path-${record.id}`} record={record} assumptions={assumptionsOf(record)} onAddFigures={() => onOpen(record, "financial")} />}
      {record && (
        <div className="ws-stage-right">
          <OwnershipGauge key={`gauge-${record.id}`} record={record} market={market} onAddFigures={() => onOpen(record, "financial")} />
        </div>
      )}
    </div>
    {record && <HomeStatement key={`statement-${record.id}`} record={record} market={market} onOpen={onOpen} />}
    </div>
  );
}
