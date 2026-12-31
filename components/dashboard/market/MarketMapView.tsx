"use client";

/**
 * components/dashboard/market/MarketMapView.tsx
 *
 * Market -> Market map: every home and area in the agency's files on one
 * map, by layers that can be switched on and narrowed by area, kind of home,
 * period and price (lib/marketMap.ts). The list beside the map has the same
 * homes and areas, with the evidence behind each and the way to its record.
 */

import dynamic from "next/dynamic";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { lookupSourceText, matchingSales } from "../../../lib/comparableSuggestions";
import { localDay } from "../../../lib/followUps";
import {
  AREA_LAYERS, AREA_LAYER_KEYS, HOME_LAYERS, HOME_LAYER_KEYS, coverageOf, homesIn, mapAreas, mapHomes, strengthOf,
  type AreaLayer, type HomeLayer, type MapArea, type MapFilters, type MapHome, type Place,
} from "../../../lib/marketMap";
import { areaKey, areasOf, type MarketRecord } from "../../../lib/marketRecords";
import { prefersReducedMotion, scrollBehaviorFor } from "../../../lib/motion";
import { buyersOf } from "../../../lib/buyerSearch";
import { useAgency } from "../agency/AgencyProvider";
import WaitingForAccount from "../agency/WaitingForAccount";
import { Card, SecondaryButton } from "../cards";
import { dayText } from "../listings/listingText";
import { MAP_FRAME } from "../MarketMapExplorer";
import listStyles from "../MarketMapExplorer.module.css";
import { ListingMark } from "../marketParts";
import { SelectField, TextField } from "../personal/fields";
import type { PanelProps, TabKey } from "../PremiumDashboard";
import ProvenanceTag from "../ProvenanceTag";
import SlidingTabs from "../SlidingTabs";
import { DemoNotice, EmptyState, UnavailableState } from "../states";
import { COLORS, TYPE } from "../theme";
import { PrimaryButton, SectionHeader, SourceNote, TextAction, formatCurrency, useShowMore } from "../ui";
import { useMarketDataSource } from "../usePropertyData";
import { LAYER_MARK, areaId, markOf, type ShownArea } from "./layerMarks";
import { CoverageCard, PeriodField, TypeField } from "./marketFields";
import TypeTrends from "./TypeTrends";
import { useOwnOffices } from "./useOwnOffices";
import { useZipCenters } from "./useZipCenters";

const LazyMarketMap = dynamic(() => import("./MarketMap"), {
  ssr: false,
  loading: () => <div className="flex h-full items-center justify-center" style={{ backgroundColor: COLORS.inset }}><span role="status" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>Loading map…</span></div>,
});

/** More marks than this make a map slow and unreadable. The list has them all. */
const MOST_MARKS = 600;
const HOMES_BEHIND = 5;
const MAX_DIGITS = 9;
const START: MapFilters = { area: null, type: null, months: 6, minPrice: null, maxPrice: null };
const START_LAYERS: readonly HomeLayer[] = ["competitors", "reduced", "fresh"];

const digitsOf = (text: string): number | null => { const digits = text.replace(/\D/g, "").slice(0, MAX_DIGITS); return digits === "" ? null : Number(digits) || null; };
const amountText = ({ price, kind }: MapHome): string => (price === null ? "Price not reported" : `${formatCurrency(price)} ${kind === "sold" ? "sold" : "asking"}`);
const isPlaced = <T extends { place: Place | null }>(item: T): item is T & { place: Place } => item.place !== null;

interface LayerChoiceProps {
  homes: readonly MapHome[];
  layers: readonly HomeLayer[];
  onChange: (layers: HomeLayer[]) => void;
}

function LayerChoice({ homes, layers, onChange }: LayerChoiceProps) {
  return (
    <fieldset className="min-w-0">
      <legend className="mb-1" style={{ ...TYPE.fieldLabel, color: COLORS.ink }}>Homes on the map</legend>
      <div className="grid gap-x-6 sm:grid-cols-2 lg:grid-cols-3">
        {HOME_LAYER_KEYS.map((layer) => {
          const isOn = layers.includes(layer);
          return (
            <label key={layer} title={HOME_LAYERS[layer].rule} className="flex min-h-[44px] cursor-pointer items-center gap-2.5" style={{ ...TYPE.body, color: COLORS.ink }}>
              <input type="checkbox" checked={isOn} onChange={() => onChange(isOn ? layers.filter((key) => key !== layer) : [...layers, layer])} className="shrink-0" style={{ width: 20, height: 20, accentColor: COLORS.accent }} />
              <ListingMark kind={LAYER_MARK[layer]} size={18} />
              <span>{HOME_LAYERS[layer].label} ({homesIn(homes, [layer]).length.toLocaleString("en-US")})</span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

const REFERENCE = { ...TYPE.body, color: COLORS.inkMuted } as const;

function Actions({ children }: { children: ReactNode }) {
  return <div className="no-print mt-3 flex flex-wrap gap-2">{children}</div>;
}

interface Ways {
  openListing: (home: MapHome) => (() => void) | null;
  openValuation: (() => void) | null;
  openArea: (view: TabKey, area: string) => void;
  openLocalMarket: () => void;
  showMap: () => void;
}

function HomeDetail({ home, ways }: { home: MapHome; ways: Ways }) {
  const { facts, evidence, source, asOf, place, area, layers, record } = home;
  const openListing = ways.openListing(home);
  return (
    <div className="px-4 pb-4">
      <ul>{evidence.map((text) => <li key={text} style={{ ...TYPE.body, color: COLORS.ink }}>{text}</li>)}</ul>
      <dl className="mt-2 grid gap-x-4 gap-y-1.5">
        {facts.map(({ label, value }) => <div key={label} className="flex flex-wrap justify-between gap-x-4"><dt style={REFERENCE}>{label}</dt><dd style={{ ...TYPE.body, color: COLORS.ink }}>{value}</dd></div>)}
      </dl>
      <p className="mt-2 flex flex-wrap items-center gap-2" style={REFERENCE}><ProvenanceTag kind="synced" label={record === null ? "From the lookup" : "From your files"} />{source || "Source not named"}{asOf === null || record === null ? "" : `, ${dayText(asOf)}`}</p>
      <Actions>
        {openListing !== null && <SecondaryButton onClick={openListing}>Open the listing</SecondaryButton>}
        {layers.includes("comparables") && ways.openValuation !== null && <SecondaryButton onClick={ways.openValuation}>Open the valuation</SecondaryButton>}
        {record !== null && <SecondaryButton onClick={() => ways.openArea("market_records", area)}>Records in {area}</SecondaryButton>}
        {record !== null && <SecondaryButton onClick={() => ways.openArea("competitors", area)}>Offices in {area}</SecondaryButton>}
        {record === null && <SecondaryButton onClick={ways.openLocalMarket}>Open Local market</SecondaryButton>}
        {place !== null && <SecondaryButton className="lg:hidden" onClick={ways.showMap}>Show on the map</SecondaryButton>}
      </Actions>
    </div>
  );
}

const recordText = ({ kind, price, soldOn, offOn }: MarketRecord): string =>
  kind === "sold" ? `${formatCurrency(price)}, sold ${dayText(soldOn ?? "")}` : kind === "off" ? `last asked ${formatCurrency(price)}${offOn === undefined ? "" : `, ended ${dayText(offOn)}`}` : `asking ${formatCurrency(price)}`;

function AreaDetail({ area, layer, isListed, ways, onOnly }: { area: MapArea; layer: AreaLayer; /** The files have homes there. */ isListed: boolean; ways: Ways; onOnly: () => void }) {
  const [isAll, setIsAll] = useState(false);
  const { detail, records, placeText, place, source, asOf, isCounted } = area;
  return (
    <div className="px-4 pb-4">
      <p style={{ ...TYPE.body, color: COLORS.ink }}>{detail}</p>
      <p className="mt-1" style={REFERENCE}>{placeText}</p>
      {records.length > 0 && (
        <>
          <h4 className="mt-3" style={{ ...TYPE.fieldLabel, color: COLORS.ink }}>{layer === "demand" ? "Homes that match" : "Homes behind it"} ({records.length.toLocaleString("en-US")})</h4>
          <ul>{(isAll ? records : records.slice(0, HOMES_BEHIND)).map((record) => <li key={record.id} className="py-0.5" style={{ ...TYPE.body, color: COLORS.ink }}>{record.address}, <span style={{ color: COLORS.inkMuted }}>{recordText(record)}{record.office === undefined || (layer !== "share" && layer !== "coverage") ? "" : `, ${record.office}`}</span></li>)}</ul>
          {records.length > HOMES_BEHIND && <TextAction className="min-h-[44px]" onClick={() => setIsAll(!isAll)}>{isAll ? "Show fewer" : `Show all ${records.length.toLocaleString("en-US")}`}</TextAction>}
        </>
      )}
      <p className="mt-2 flex flex-wrap items-center gap-2" style={REFERENCE}><ProvenanceTag kind="estimate" label={isCounted ? "Counted" : "Worked out"} />{source}{asOf === null ? "" : `, ${dayText(asOf)}`}</p>
      <Actions>
        {isListed && <SecondaryButton onClick={onOnly}>Only this area</SecondaryButton>}
        {isListed && <SecondaryButton onClick={() => ways.openArea("market_records", area.area)}>Records here</SecondaryButton>}
        {isListed && <SecondaryButton onClick={() => ways.openArea("competitors", area.area)}>Offices here</SecondaryButton>}
        {layer === "demand" && <SecondaryButton onClick={() => ways.openArea("clients", area.area)}>Open clients</SecondaryButton>}
        {place !== null && <SecondaryButton className="lg:hidden" onClick={ways.showMap}>Show on the map</SecondaryButton>}
      </Actions>
    </div>
  );
}

interface ItemProps {
  id: string;
  isSelected: boolean;
  onToggle: () => void;
  title: string;
  subtitle: string;
  figure: string;
  mark: ReactNode;
  isPlacedOnMap: boolean;
  children: ReactNode;
}

function Item({ id, isSelected, onToggle, title, subtitle, figure, mark, isPlacedOnMap, children }: ItemProps) {
  return (
    <li data-item-id={id} data-selected={isSelected} className={listStyles.row}>
      <button type="button" onClick={onToggle} aria-expanded={isSelected} className={`flex w-full items-start gap-3 px-4 py-3 text-left ${isSelected ? "" : "ws-row"}`} style={{ outlineOffset: -3 }}>
        <span className="mt-0.5 shrink-0">{mark}</span>
        <span className="min-w-0 flex-1">
          <span className="block break-words" style={{ ...TYPE.body, fontWeight: 600, color: COLORS.ink }}>{title}</span>
          <span className="block break-words" style={REFERENCE}>{subtitle}</span>
          {!isPlacedOnMap && <span className="block" style={{ ...TYPE.body, color: COLORS.ochre }}>Not on the map: no coordinates</span>}
        </span>
        <span className="shrink-0 text-right tabular-nums" style={{ ...TYPE.body, fontWeight: 600, color: COLORS.ink }}>{figure}</span>
      </button>
      {isSelected && children}
    </li>
  );
}

const AREA_DOT = <span aria-hidden="true" className="block rounded-full" style={{ width: 16, height: 16, border: `2px solid ${COLORS.gold}` }} />;

/** The key to the area colors: from the lowest figure to the highest. */
function Scale({ areas, layer }: { areas: readonly MapArea[]; layer: AreaLayer }) {
  const known = areas.filter(({ value }) => value !== null);
  if (known.length < 2) return null;
  return (
    <p className="flex flex-wrap items-center gap-2" style={REFERENCE}>
      <span>{AREA_LAYERS[layer].label}: {known[known.length - 1].text}</span>
      <span aria-hidden="true" className="flex overflow-hidden" style={{ border: `1px solid ${COLORS.lineStrong}`, borderRadius: 6 }}>{[1, 2, 3, 4, 5].map((step) => <span key={step} style={{ width: 22, height: 14, backgroundColor: COLORS.gold, opacity: 0.18 * step }} />)}</span>
      <span>{known[0].text}</span>
    </p>
  );
}

type ListKey = "homes" | "areas";

export default function MarketMapView({ onNavigate }: PanelProps) {
  const { isReady, isSample, marketRecords, clients, valuations, listings, marketChoice, setMarketChoice, setChosenListingId, setChosenValuationId } = useAgency();
  const { ownership } = useOwnOffices();
  const market = useMarketDataSource();
  const [filters, setFilters] = useState<MapFilters>(START);
  const [layers, setLayers] = useState<readonly HomeLayer[]>(START_LAYERS);
  const [areaLayer, setAreaLayer] = useState<AreaLayer | null>("pricePerSqft");
  const [valuationId, setValuationId] = useState<string | null>(null);
  const [list, setList] = useState<ListKey>("homes");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const mapRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const today = localDay(new Date());

  const areas = useMemo(() => areasOf(marketRecords), [marketRecords]);
  const wanted = useMemo(() => buyersOf(clients).flatMap(({ areas: names }) => names), [clients]);
  const { centers, hasFailed } = useZipCenters(useMemo(() => [...areas, ...wanted], [areas, wanted]));
  // An area whose file was removed is not asked for any more.
  const area = areas.find((name) => filters.area !== null && areaKey(name) === areaKey(filters.area)) ?? null;
  const now = useMemo(() => ({ ...filters, area }), [filters, area]);

  const valued = valuations.filter(({ property }) => property.address !== "");
  const valuation = valued.find(({ id }) => id === valuationId) ?? valued[0] ?? null;
  const comparables = useMemo(() => (valuation === null ? null : { ids: new Set(matchingSales(valuation, marketRecords, today).map(({ id }) => id)), title: valuation.property.address }), [valuation, marketRecords, today]);
  // The sample property's made-up lookup belongs to the sample alone.
  const looked = isSample || market.source !== "demo" ? market.data : undefined;
  const lookedUp = useMemo(() => (looked === undefined ? null : { homes: looked.comparables, source: isSample ? "Sample lookup" : lookupSourceText(looked.current_avm_as_of), asOf: looked.current_avm_as_of ?? null }), [looked, isSample]);

  const homes = useMemo(() => mapHomes({ records: marketRecords, filters: now, ownership, comparables, lookedUp, today }), [marketRecords, now, ownership, comparables, lookedUp, today]);
  const shownHomes = useMemo(() => homesIn(homes, layers), [homes, layers]);
  const shownAreas = useMemo(() => (areaLayer === null ? [] : mapAreas(areaLayer, { records: marketRecords, filters: now, ownership, clients, centers, today })), [areaLayer, marketRecords, now, ownership, clients, centers, today]);
  const placedAreas = useMemo(() => {
    const values = shownAreas.flatMap(({ value }) => value ?? []);
    return shownAreas.filter(isPlaced).map((item): ShownArea => ({ ...item, strength: item.value === null ? null : strengthOf(item.value, values) }));
  }, [shownAreas]);
  const placedHomes = useMemo(() => shownHomes.filter(isPlaced), [shownHomes]);
  const coverage = useMemo(() => coverageOf(marketRecords, today), [marketRecords, today]);
  const listKey: ListKey = areaLayer === null ? "homes" : list;
  const { shown, more } = useShowMore(shownHomes);

  // A mark on the map can be of a home further down than the list is drawn.
  const chosenHome = shownHomes.find(({ id }) => id === selectedId);
  const rows = chosenHome === undefined || shown.includes(chosenHome) ? shown : [chosenHome, ...shown];
  const marks = chosenHome !== undefined && isPlaced(chosenHome) && !placedHomes.slice(0, MOST_MARKS).includes(chosenHome) ? [chosenHome, ...placedHomes.slice(0, MOST_MARKS)] : placedHomes.slice(0, MOST_MARKS);

  useEffect(() => {
    const row = selectedId === null ? null : listRef.current?.querySelector<HTMLElement>(`[data-item-id="${CSS.escape(selectedId)}"]`);
    // On a phone the list is under the map and does not scroll by itself.
    if (row) listRef.current?.scrollTo({ top: row.offsetTop, behavior: scrollBehaviorFor(prefersReducedMotion()) });
  }, [selectedId, listKey]);

  if (!isReady) return <WaitingForAccount what="market map" />;

  const select = (id: string) => { setList(id.startsWith("area:") ? "areas" : "homes"); setSelectedId(id); };
  const toggle = (id: string) => setSelectedId(id === selectedId ? null : id);
  const narrow = (change: Partial<MapFilters>) => { setFilters((current) => ({ ...current, ...change })); setSelectedId(null); };
  const ways: Ways = {
    openListing: ({ record }) => {
      const listing = record === null ? null : ownership.listingOf(record);
      return listing === null ? null : () => { setChosenListingId(listing.id); onNavigate("listings"); };
    },
    openValuation: valuation === null ? null : () => { setChosenValuationId(valuation.id); onNavigate("valuations"); },
    openArea: (view, name) => { setMarketChoice({ ...marketChoice, area: name }); onNavigate(view); },
    openLocalMarket: () => onNavigate("market_intelligence"),
    showMap: () => mapRef.current?.scrollIntoView({ block: "start", behavior: scrollBehaviorFor(prefersReducedMotion()) }),
  };
  const isNarrowed = area !== null || filters.type !== null || filters.minPrice !== null || filters.maxPrice !== null || filters.months !== START.months;
  const hasNothing = marketRecords.length === 0 && lookedUp === null && wanted.length === 0;
  const fitKey = JSON.stringify([now, layers, areaLayer, comparables?.title, placedAreas.length, marketRecords.length]);
  const offMap = shownHomes.length - placedHomes.length;
  const chosen = chosenHome === undefined ? shownAreas.find((item) => areaId(item.area) === selectedId) : undefined;

  return (
    <div className="flex flex-col gap-5">
      <SectionHeader level="view" className="" title="Market map" description="Listings, sales and areas from your files, with the evidence behind each." action={marketRecords.length > 0 ? <SecondaryButton size="md" onClick={() => onNavigate("competitors")}>Compare offices</SecondaryButton> : undefined} />
      {isSample && <DemoNotice>These homes, offices and buyers are made up, and placed around a city center to show how the map works. None is a real listing or address.</DemoNotice>}
      {hasNothing ? (
        <EmptyState title="Nothing to map yet" action={<PrimaryButton onClick={() => onNavigate("market_records")}>Go to market records</PrimaryButton>}>Import homes from your MLS. With the latitude, longitude, listing office and property type in the file, every layer of the map works.</EmptyState>
      ) : (
        <>
          <Card>
            <div className="flex flex-col gap-4">
              <div className="grid gap-x-5 gap-y-4 sm:grid-cols-2 lg:grid-cols-5">
                <SelectField label="Area" value={area ?? ""} onChange={(value) => narrow({ area: value || null })} options={areas.map((name) => ({ value: name, label: name }))} emptyLabel="All areas" />
                <TypeField type={filters.type} onChange={(type) => narrow({ type })} />
                <PeriodField months={filters.months} onChange={(months) => narrow({ months })} />
                <TextField label="Lowest price ($)" value={filters.minPrice === null ? "" : String(filters.minPrice)} onChange={(text) => narrow({ minPrice: digitsOf(text) })} inputMode="numeric" />
                <TextField label="Highest price ($)" value={filters.maxPrice === null ? "" : String(filters.maxPrice)} onChange={(text) => narrow({ maxPrice: digitsOf(text) })} inputMode="numeric" />
              </div>
              <LayerChoice homes={homes} layers={layers} onChange={(next) => { setLayers(next); setList("homes"); setSelectedId(null); }} />
              <div className="grid items-end gap-x-5 gap-y-4 sm:grid-cols-2">
                <SelectField label="Areas on the map" value={areaLayer ?? ""} onChange={(value) => { const next = AREA_LAYER_KEYS.find((key) => key === value) ?? null; setAreaLayer(next); setList(next === null ? "homes" : "areas"); setSelectedId(null); }} options={AREA_LAYER_KEYS.map((key) => ({ value: key, label: AREA_LAYERS[key].label }))} emptyLabel="None" hint={areaLayer === null ? undefined : `${AREA_LAYERS[areaLayer].rule}${filters.minPrice !== null || filters.maxPrice !== null ? " The price filter is for homes only." : ""}`} />
                {layers.includes("comparables") && (valued.length === 0 ? <p style={REFERENCE}>Start a valuation to see its comparable sales here.</p> : <SelectField label="Comparable sales for" value={valuation?.id ?? ""} onChange={(id) => { setValuationId(id); setSelectedId(null); }} options={valued.map(({ id, property }) => ({ value: id, label: property.address }))} hint={HOME_LAYERS.comparables.rule} />)}
              </div>
              {isNarrowed && <TextAction className="min-h-[44px] self-start" onClick={() => { setFilters(START); setSelectedId(null); }}>Clear filters</TextAction>}
            </div>
          </Card>
          <div className="grid gap-3 lg:grid-cols-2 lg:gap-4 xl:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
            <div className="flex min-w-0 flex-col gap-2">
              {marks.length + placedAreas.length > 0 ? (
                <div ref={mapRef} className={`ws-anchor h-[340px] sm:h-[420px] lg:h-[600px] ${MAP_FRAME.className}`} style={MAP_FRAME.style}>
                  <LazyMarketMap homes={marks} layers={layers} areas={placedAreas} selectedId={selectedId} onSelect={select} fitKey={fitKey} />
                </div>
              ) : <UnavailableState what="Map of these homes">Nothing chosen here has a place on the map. Areas named by ZIP code always do; homes need latitude and longitude in your file. The list has all of them.</UnavailableState>}
              {areaLayer !== null && <Scale areas={shownAreas} layer={areaLayer} />}
              {hasFailed && <p role="alert" style={{ ...TYPE.body, color: COLORS.ochre }}>The places of ZIP codes could not be read, so some areas are missing on the map. Reload the page to try again.</p>}
            </div>
            <div className="flex min-w-0 flex-col overflow-hidden lg:h-[600px] print:!h-auto" style={{ border: MAP_FRAME.style.border, borderRadius: MAP_FRAME.style.borderRadius, backgroundColor: COLORS.inset }}>
              <div className="flex shrink-0 flex-col gap-2 px-4 py-3" style={{ borderBottom: `1px solid ${COLORS.hairline}` }}>
                {areaLayer !== null && <SlidingTabs label="List" options={[{ key: "homes", label: `Homes (${shownHomes.length.toLocaleString("en-US")})` }, { key: "areas", label: `Areas (${shownAreas.length.toLocaleString("en-US")})` }]} active={listKey} onChange={setList} />}
                <p role="status" style={REFERENCE}>
                  {listKey === "homes"
                    ? `${shownHomes.length.toLocaleString("en-US")} ${shownHomes.length === 1 ? "home" : "homes"}${offMap > 0 ? `, ${offMap.toLocaleString("en-US")} without a place on the map` : ""}${placedHomes.length > MOST_MARKS ? `. The map shows the first ${MOST_MARKS}: choose an area to see all of it` : ""}`
                    : `${AREA_LAYERS[areaLayer ?? "days"].label}, highest first`}
                  <span className="sr-only">{chosenHome ? `. Selected ${chosenHome.address}, ${amountText(chosenHome)}.` : chosen ? `. Selected ${chosen.area}, ${chosen.text}.` : ""}</span>
                </p>
              </div>
              {listKey === "homes" && shownHomes.length === 0 && <p className="p-4" style={REFERENCE}>{layers.length === 0 ? "Choose what to show above." : "No home in your files fits these choices."}</p>}
              <ul ref={listRef} className="ws-scroll relative min-h-0 flex-1 overflow-y-auto print:!overflow-visible" aria-label={listKey === "homes" ? "Homes" : "Areas"}>
                {listKey === "homes" ? rows.map((home) => (
                  <Item key={home.id} id={home.id} isSelected={home.id === selectedId} onToggle={() => toggle(home.id)} title={home.address} subtitle={[home.area, home.layers.filter((layer) => layers.includes(layer)).map((layer) => HOME_LAYERS[layer].label).join(", ")].filter((part) => part !== "").join(" · ")} figure={amountText(home)} mark={<ListingMark kind={markOf(home, layers)} size={18} />} isPlacedOnMap={home.place !== null}>
                    <HomeDetail home={home} ways={ways} />
                  </Item>
                )) : shownAreas.map((item) => (
                  <Item key={item.area} id={areaId(item.area)} isSelected={areaId(item.area) === selectedId} onToggle={() => toggle(areaId(item.area))} title={item.area} subtitle={item.value === null ? item.text : AREA_LAYERS[areaLayer ?? "days"].label} figure={item.value === null ? "" : item.text} mark={AREA_DOT} isPlacedOnMap={item.place !== null}>
                    <AreaDetail area={item} layer={areaLayer ?? "days"} isListed={areas.some((name) => areaKey(name) === areaKey(item.area))} ways={ways} onOnly={() => narrow({ area: item.area })} />
                  </Item>
                ))}
                {listKey === "homes" && <li className="p-2 empty:hidden">{more}</li>}
              </ul>
            </div>
          </div>
          <TypeTrends records={marketRecords} area={area} months={filters.months} today={today} isSample={isSample} />
          {marketRecords.length > 0 && <CoverageCard coverage={coverage} isSample={isSample} />}
          <SourceNote>Buyer demand counts only your own open clients who want to buy or invest and have an area on their page. It is not the demand of the whole market.</SourceNote>
        </>
      )}
    </div>
  );
}
