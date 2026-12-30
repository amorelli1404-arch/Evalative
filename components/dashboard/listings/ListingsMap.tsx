"use client";

/**
 * components/dashboard/listings/ListingsMap.tsx
 *
 * The open listings on a map: where the lookup placed them, else where the
 * agent pointed. Homes without a place are listed beside it. No address is
 * sent anywhere, and the map is only downloaded once it is opened.
 */

import dynamic from "next/dynamic";
import { useCallback, useMemo, useRef, useState } from "react";
import { listingPlaces } from "../../../lib/listingPlaces";
import { daysOnMarket, stageText, updateListing, type Listing, type MapPlace } from "../../../lib/listings";
import { countsSinceListed, countsText } from "../../../lib/recordedActivity";
import { useAgency } from "../agency/AgencyProvider";
import { useAgencyProperties } from "../agency/useAgencyProperties";
import { useCanBeElsewhere } from "../agency/useWorkScope";
import { Card, SecondaryButton } from "../cards";
import { COLORS, TYPE } from "../theme";
import { PrimaryButton, TextAction, formatCurrency, useShowMore } from "../ui";
import { useWorkspace } from "../workspace/WorkspaceProvider";
import { DEMO_MAP_NOTE } from "../MarketMapExplorer";
import { daysText, missingTitle } from "./listingText";
import type { MapPin } from "./ListingsMapCanvas";

const MAP_HEIGHT = 440;
const NOT_KEPT = "This browser refused to keep the change, so nothing was saved. Its storage may be full or blocked.";
const BODY = { ...TYPE.body, color: COLORS.ink } as const;
const MUTED = { ...TYPE.body, color: COLORS.inkMuted } as const;

// Leaflet reads `window` when it loads, so it never runs on the server.
const ListingsMapCanvas = dynamic(() => import("./ListingsMapCanvas"), {
  ssr: false,
  loading: () => (
    <div className="flex items-center justify-center" style={{ height: MAP_HEIGHT, backgroundColor: COLORS.inset }}>
      <span role="status" style={MUTED}>Loading map…</span>
    </div>
  ),
});

function linesOf(listing: Listing, today: string): string[] {
  const days = listing.stage === "active" ? daysOnMarket(listing, today) : null;
  const counts = countsSinceListed(listing, today);
  return [
    [stageText(listing), listing.listPrice === null ? "no list price set" : formatCurrency(listing.listPrice)].join(", "),
    ...(listing.stage === "active" ? [days === null ? "List date not entered" : `${daysText(days)} on market`] : []),
    counts === null ? "No inquiries, showings or offers recorded" : `Since listing: ${countsText(counts)}`,
  ];
}

interface PlacingProps {
  title: string;
  hasPoint: boolean;
  isPlaced: boolean;
  onCenter: () => void;
  onSave: () => void;
  onClear: () => void;
  onCancel: () => void;
}

function Placing({ title, hasPoint, isPlaced, onCenter, onSave, onClear, onCancel }: PlacingProps) {
  return (
    <div role="group" aria-label={`Place ${title} on the map`} className="flex flex-col gap-3 p-4" style={{ border: `1px solid ${COLORS.accent}`, borderRadius: "var(--ws-radius)" }}>
      <p style={BODY}><strong style={{ fontWeight: 600 }}>{title}</strong>: zoom in on the map and click where the home is. With the keyboard, move the map with the arrow keys and use the middle of it.</p>
      <p role="status" style={MUTED}>{hasPoint ? "The green mark is the place. Click again to change it." : "No place chosen yet."}</p>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        {hasPoint && <PrimaryButton onClick={onSave}>Save this place</PrimaryButton>}
        <SecondaryButton size="md" onClick={onCenter}>Use the middle of the map</SecondaryButton>
        {isPlaced && <TextAction className="min-h-[44px]" onClick={onClear}>Take it off the map</TextAction>}
        <TextAction className="min-h-[44px]" onClick={onCancel}>Cancel</TextAction>
      </div>
    </div>
  );
}

interface WithoutPlaceProps {
  listings: readonly Listing[];
  titleOf: (listing: Listing) => string;
  onPlace: (listing: Listing) => void;
  onOpen: (id: string) => void;
}

function WithoutPlace({ listings, titleOf, onPlace, onOpen }: WithoutPlaceProps) {
  const { shown, more } = useShowMore(listings);
  if (listings.length === 0) return null;
  return (
    <section aria-labelledby="without-place-title" className="flex min-w-0 flex-col gap-2 lg:max-h-[440px] lg:overflow-y-auto" tabIndex={0}>
      <h4 id="without-place-title" style={{ ...TYPE.subTitle, color: COLORS.ink }}>Not on the map yet ({listings.length.toLocaleString("en-US")})</h4>
      <ul>
        {shown.map((listing) => (
          <li key={listing.id} className="py-2" style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
            <p className="break-words" style={{ ...BODY, fontWeight: 600 }}>{titleOf(listing)}</p>
            <p style={MUTED}>{stageText(listing)}</p>
            <div className="flex flex-wrap gap-x-4">
              <TextAction className="min-h-[44px]" onClick={() => onPlace(listing)}>Place on the map<span className="sr-only">: {titleOf(listing)}</span></TextAction>
              <TextAction className="min-h-[44px]" onClick={() => onOpen(listing.id)}>Open the listing<span className="sr-only">: {titleOf(listing)}</span></TextAction>
            </div>
          </li>
        ))}
      </ul>
      {more}
    </section>
  );
}

interface ListingsMapProps {
  /** The ones the page shows. Closed ones are left out here. */
  listings: readonly Listing[];
  today: string;
  onOpen: (id: string) => void;
}

function OpenedMap({ listings, today, onOpen }: ListingsMapProps) {
  const { updateListings, isSample } = useAgency();
  const { recordOf } = useAgencyProperties();
  const { isLoading, isAccountUnavailable } = useWorkspace();
  const canBeElsewhere = useCanBeElsewhere();
  const [placing, setPlacing] = useState<{ id: string; point: MapPlace | null } | null>(null);
  const [message, setMessage] = useState("");
  const centerRef = useRef<MapPlace | null>(null);
  const noteCenter = useCallback((center: MapPlace) => { centerRef.current = center; }, []);
  const topRef = useRef<HTMLDivElement>(null);
  const messageRef = useRef<HTMLParagraphElement>(null);
  const { placed, withoutPlace } = useMemo(() => listingPlaces(listings, recordOf), [listings, recordOf]);
  const titleOf = ({ propertyId }: Listing): string => recordOf(propertyId)?.title ?? missingTitle(propertyId, { isLoading, isAccountUnavailable }, canBeElsewhere);
  const pins = placed.map(({ listing, point, isByAgent }): MapPin => ({ id: listing.id, title: titleOf(listing), lines: linesOf(listing, today), point, isByAgent }));
  const chosen = placing === null ? undefined : listings.find(({ id }) => id === placing.id);

  const start = (id: string) => {
    setMessage("");
    setPlacing({ id, point: placed.find(({ listing }) => listing.id === id)?.point ?? null });
    window.requestAnimationFrame(() => {
      topRef.current?.focus({ preventScroll: true });
      topRef.current?.scrollIntoView({ block: "nearest" });
    });
  };
  // What was pressed is gone after each of these, so the focus goes to what happened.
  const finish = (text: string) => {
    setPlacing(null);
    setMessage(text);
    window.requestAnimationFrame(() => messageRef.current?.focus());
  };
  const save = (place: MapPlace | undefined) => {
    if (chosen === undefined) return;
    const isKept = updateListings((list) => updateListing(list, chosen.id, { place }, new Date()));
    if (!isKept) setMessage(NOT_KEPT);
    else finish(`${titleOf(chosen)} was ${place === undefined ? "taken off" : "placed on"} the map.`);
  };

  if (isLoading) return <p role="status" style={MUTED}>Loading the properties.</p>;
  return (
    <div className="flex flex-col gap-4">
      <p ref={messageRef} role="status" tabIndex={-1} className={message === "" ? "sr-only" : ""} style={{ ...BODY, outline: "none" }}>{message}</p>
      <div ref={topRef} tabIndex={-1} style={{ outline: "none" }}>
        {placing !== null && chosen !== undefined && (
          <Placing
            title={titleOf(chosen)}
            hasPoint={placing.point !== null}
            isPlaced={chosen.place !== undefined}
            onCenter={() => { if (centerRef.current !== null) setPlacing({ ...placing, point: centerRef.current }); }}
            onSave={() => { if (placing.point !== null) save(placing.point); }}
            onClear={() => save(undefined)}
            onCancel={() => finish("Nothing was changed.")}
          />
        )}
      </div>
      <div className={`grid gap-5 ${withoutPlace.length > 0 ? "lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]" : ""}`}>
        <div className="isolate min-w-0 self-start overflow-hidden" style={{ border: `1px solid ${COLORS.hairline}`, borderRadius: "var(--ws-radius)" }}>
          <ListingsMapCanvas
            pins={placing === null ? pins : pins.filter(({ id }) => id !== placing.id)}
            pointing={placing === null || chosen === undefined ? null : { title: titleOf(chosen), point: placing.point }}
            onPoint={(point) => setPlacing((current) => (current === null ? null : { ...current, point }))}
            onCenter={noteCenter}
            onOpen={onOpen}
            onMove={start}
            height={MAP_HEIGHT}
          />
        </div>
        <WithoutPlace listings={withoutPlace} titleOf={titleOf} onPlace={(listing) => start(listing.id)} onOpen={onOpen} />
      </div>
      <p style={MUTED}>Homes found by the lookup stand where it placed them. The others stand where you put them. No address is sent anywhere.</p>
      {isSample && <p style={{ ...TYPE.body, color: COLORS.ochre }}>{DEMO_MAP_NOTE}</p>}
    </div>
  );
}

export default function ListingsMap(props: ListingsMapProps) {
  const { isSample } = useAgency();
  const [isOpen, setIsOpen] = useState(false);
  return (
    <Card
      className="no-print"
      title="Map"
      titleId="listings-map-title"
      tag={isSample ? "Sample data" : undefined}
      description="Your open listings by place, with their price, days on market and buyer activity."
      action={<SecondaryButton size="md" ariaExpanded={isOpen} onClick={() => setIsOpen(!isOpen)}>{isOpen ? "Close the map" : "Open the map"}</SecondaryButton>}
    >
      {isOpen && <OpenedMap {...props} />}
    </Card>
  );
}
