"use client";

/**
 * components/dashboard/home/stage/PlaceCard.tsx
 *
 * The home on the map with the listings its valuation was compared with, or
 * the nearest of them as a list.
 * Only for the open, synced home, whose location is known: nothing is put on
 * a map by guesswork, so any other home says what it needs instead.
 */

import dynamic from "next/dynamic";
import { useState, type CSSProperties, type ReactNode } from "react";
import type { PropertyMarketData } from "../../../../lib/api/client";
import type { PropertyRecord } from "../../../../lib/propertyRecords";
import { useElementWidth } from "../../charts/shared";
import type { OpenRecord } from "../../PropertyCards";
import SlidingTabs from "../../SlidingTabs";
import { LoadingState } from "../../states";
import { COLORS, TYPE } from "../../theme";
import { TextAction } from "../../ui";
import NearbyList from "./NearbyList";
import { StageLabel } from "./StageLabel";

type PlaceView = "map" | "list";
const VIEWS = [{ key: "map", label: "Map" }, { key: "list", label: "List" }] as const;

const ComparableSalesMap = dynamic(() => import("../../ComparableSalesMap"), { ssr: false, loading: () => <div className="p-4"><LoadingState label="Loading the map" /></div> });

function missingReason(record: PropertyRecord, isLoaded: boolean, error: string | null, canAddAddress: boolean): string {
  if (record.status === "own") return canAddAddress ? "This home is on your own figures. Add it by address to see it on the map with similar listings." : "This home is on your own figures, so there is no map of similar listings.";
  if (record.status === "pending") return "The map appears when the update finishes.";
  if (record.status === "failed") return "The update did not finish, so there is no location to show.";
  if (record.isActive && !isLoaded) return error === null ? "Loading this home's market data." : "This home's market data could not be loaded, so there is no map to show.";
  return record.isActive ? "No location was reported for this home." : "Open this home to see it on the map with similar listings.";
}

/** The map's frame. It passes its width on to the print styles, which cannot redraw the map for the page. */
function PlaceMap({ children }: { children: ReactNode }) {
  const [ref, width] = useElementWidth<HTMLDivElement>();
  return <div ref={ref} className="ws-stage-map mt-3 isolate overflow-hidden" style={{ "--ws-map-w": `${width}px` } as CSSProperties}>{children}</div>;
}

interface PlaceCardProps {
  record: PropertyRecord;
  market: PropertyMarketData | null;
  marketError: string | null;
  onOpen: OpenRecord;
  /** Null while an address cannot be looked up. */
  onAddAddress: (() => void) | null;
}

export default function PlaceCard({ record, market, marketError, onOpen, onAddAddress }: PlaceCardProps) {
  const latitude = market?.subject_latitude ?? null;
  const longitude = market?.subject_longitude ?? null;
  const [view, setView] = useState<PlaceView>("map");
  const hasListings = market !== null && market.comparables.length > 0;
  const placed = market !== null && latitude !== null && longitude !== null;
  // Nothing to show and no way to change that: a card would only say so.
  if (record.status === "own" && !hasListings && onAddAddress === null) return null;
  return (
    <section aria-labelledby="place-title" className="ws-glass ws-stage-card ws-in-left ws-home-part flex flex-col" style={{ animationDelay: "var(--ws-step)" }}>
      <StageLabel id="place-title" action={placed || hasListings ? <TextAction onClick={() => onOpen(record, "cma")}>Compare</TextAction> : undefined}>Similar homes nearby</StageLabel>
      {placed && hasListings && <SlidingTabs label="Similar homes as" options={VIEWS} active={view} onChange={setView} className="mt-3" />}
      {placed ? (
        <>
        {/* Hidden, not removed, so the map keeps its place. */}
        <div hidden={view === "list"}>
        <PlaceMap>
          <ComparableSalesMap subjectLatitude={latitude} subjectLongitude={longitude} saleComparables={market.comparables} rentalComparables={[]} height="100%" subjectLabel={record.title} isCompact />
        </PlaceMap>
        </div>
        {view === "list" && <NearbyList comparables={market.comparables} />}
        </>
      ) : hasListings ? (
        <NearbyList comparables={market.comparables} />
      ) : (
        <div className="mt-3">
          <p style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{missingReason(record, market !== null, marketError, onAddAddress !== null)}</p>
          {record.status === "own" && onAddAddress && <p className="no-print mt-2"><TextAction onClick={onAddAddress}>Add an address</TextAction></p>}
          {record.status === "synced" && !record.isActive && <p className="no-print mt-2"><TextAction onClick={() => onOpen(record, "overview")}>Open this home</TextAction></p>}
        </div>
      )}
    </section>
  );
}
