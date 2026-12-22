"use client";

/**
 * components/dashboard/home/stage/PlaceCard.tsx
 *
 * The home on the map with the listings its valuation was compared with.
 * Only for the open, synced home, whose location is known: nothing is put on
 * a map by guesswork, so any other home says what it needs instead.
 */

import dynamic from "next/dynamic";
import type { PropertyMarketData } from "../../../../lib/api/client";
import type { PropertyRecord } from "../../../../lib/propertyRecords";
import type { OpenRecord } from "../../PropertyCards";
import { LoadingState } from "../../states";
import { COLORS, TYPE } from "../../theme";
import { TextAction } from "../../ui";
import { StageLabel } from "./StageLabel";

const ComparableSalesMap = dynamic(() => import("../../ComparableSalesMap"), { ssr: false, loading: () => <div className="p-4"><LoadingState label="Loading the map" /></div> });

function missingReason(record: PropertyRecord, isLoaded: boolean, error: string | null): string {
  if (record.status === "own") return "This home is on your own figures. Add it by address to see it on the map with similar listings.";
  if (record.status === "pending") return "The map appears when the sync finishes.";
  if (record.status === "failed") return "The sync did not finish, so there is no location to show.";
  if (record.isActive && !isLoaded) return error === null ? "Loading this home's market data." : "This home's market data could not be loaded, so there is no map to show.";
  return record.isActive ? "No location was reported for this home." : "Open this home to see it on the map with similar listings.";
}

interface PlaceCardProps {
  record: PropertyRecord;
  market: PropertyMarketData | null;
  marketError: string | null;
  onOpen: OpenRecord;
  onAddAddress: () => void;
}

export default function PlaceCard({ record, market, marketError, onOpen, onAddAddress }: PlaceCardProps) {
  const latitude = market?.subject_latitude ?? null;
  const longitude = market?.subject_longitude ?? null;
  const placed = market !== null && latitude !== null && longitude !== null;
  return (
    <section aria-labelledby="place-title" className="ws-glass ws-stage-card ws-in-up flex flex-col" style={{ animationDelay: "var(--ws-slow)" }}>
      <StageLabel id="place-title" action={placed ? <TextAction onClick={() => onOpen(record, "cma")} className="!text-xs">Compare</TextAction> : undefined}>Similar homes nearby</StageLabel>
      {placed ? (
        <div className="ws-stage-map mt-3 isolate overflow-hidden">
          <ComparableSalesMap subjectLatitude={latitude} subjectLongitude={longitude} saleComparables={market.comparables} rentalComparables={[]} height="100%" subjectLabel={record.title} isCompact />
        </div>
      ) : (
        <div className="mt-3">
          <p style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{missingReason(record, market !== null, marketError)}</p>
          {record.status === "own" && <p className="no-print mt-2"><TextAction onClick={onAddAddress} className="!text-xs">Add an address</TextAction></p>}
          {record.status === "synced" && !record.isActive && <p className="no-print mt-2"><TextAction onClick={() => onOpen(record, "overview")} className="!text-xs">Open this home</TextAction></p>}
        </div>
      )}
    </section>
  );
}
