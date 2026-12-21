"use client";

/**
 * components/dashboard/ValuationComparables.tsx
 *
 * The valuation view's comparable listings: the shared table with the map
 * beside it on wide screens and under it on narrow ones. Choosing "Show on
 * the map" in a row enlarges that listing's marker and brings it into view;
 * clicking a marker picks out its row. A listing with no coordinates is in
 * the table and says it is not on the map -- it is never placed at a guess.
 */

import { useRef, useState } from "react";
import type { ComparableSale } from "../../lib/api/client";
import { describeRelevanceRules, explainComparable } from "../../lib/comparableRelevance";
import { rowsFromComparableSales, type ComparableRow } from "../../lib/comparableRows";
import { prefersReducedMotion, scrollBehaviorFor } from "../../lib/motion";
import ComparablesTable from "./ComparablesTable";
import { buildMapListings, listingsKey } from "../../lib/mapListings";
import { DEMO_SUBJECT_LABEL, LazyComparableSalesMap, MAP_HEIGHT_PX } from "./MarketMapExplorer";
import { SourceLine, StatusDot, UnavailableState } from "./states";
import { COLORS, TYPE } from "./theme";
import { Disclosure } from "./ui";
import { useRelevanceContext } from "./usePropertyData";

interface ValuationComparablesProps {
  comparables: ComparableSale[];
  subjectLatitude: number | null;
  subjectLongitude: number | null;
  isDemo: boolean;
}

interface ComparablesMapProps {
  comparables: ComparableSale[];
  latitude: number;
  longitude: number;
  selectedId: string | null;
  isDemo: boolean;
  onSelect: (id: string) => void;
}

function ComparablesMap({ comparables, latitude, longitude, selectedId, isDemo, onSelect }: ComparablesMapProps) {
  return (
    <div className="xl:sticky" style={{ top: "calc(var(--ws-header-h) + 24px)" }}>
      <LazyComparableSalesMap
        subjectLatitude={latitude}
        subjectLongitude={longitude}
        saleComparables={comparables}
        rentalComparables={[]}
        height={MAP_HEIGHT_PX}
        selectedId={selectedId}
        onSelect={onSelect}
        subjectLabel={isDemo ? DEMO_SUBJECT_LABEL : undefined}
      />
      <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>
        <span className="inline-flex items-center gap-1.5"><StatusDot color={COLORS.accent} size={9} />{isDemo ? DEMO_SUBJECT_LABEL : "This home"}</span>
        <span className="inline-flex items-center gap-1.5"><StatusDot color={COLORS.moss} />Comparable listing</span>
        <span>The listing you pick is drawn larger, with a light outline.</span>
      </p>
      {isDemo && (
        <p className="mt-2" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>
          Demo location. The pins are placed around a city center to show how the map works; none is a real listing or address.
        </p>
      )}
    </div>
  );
}

export default function ValuationComparables({ comparables, subjectLatitude, subjectLongitude, isDemo }: ValuationComparablesProps) {
  // Ids are positions in the returned list, so the choice only counts for the listings it was made from.
  const [selection, setSelection] = useState<{ id: string; key: string } | null>(null);
  const key = listingsKey(buildMapListings(comparables, []));
  const selectedId = selection?.key === key ? selection.id : null;
  const setSelectedId = (id: string | null) => setSelection(id === null ? null : { id, key });
  const tableRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<HTMLDivElement>(null);
  const relevance = useRelevanceContext();
  const rows = rowsFromComparableSales(comparables);
  const sourceById = new Map(rows.map((row, index) => [row.id, comparables[index]]));
  const hasMap = subjectLatitude !== null && subjectLongitude !== null && comparables.length > 0;

  // Below the wide layout the map sits under the table, so bring it into view when a row asks to be shown on it.
  const handleRowSelect = (id: string | null) => {
    setSelectedId(id);
    if (id === null) return;
    window.requestAnimationFrame(() => mapRef.current?.scrollIntoView({ block: "nearest", behavior: scrollBehaviorFor(prefersReducedMotion()) }));
  };

  const handleMarkerSelect = (id: string) => {
    setSelectedId(id);
    // The row may be off screen once the table is sorted; bring it into view without jumping further than needed.
    window.requestAnimationFrame(() => {
      const row = tableRef.current?.querySelector<HTMLElement>(`[data-comparable-id="${id}"]`);
      row?.scrollIntoView({ block: "nearest", behavior: scrollBehaviorFor(prefersReducedMotion()) });
    });
  };

  const renderNote = (row: ComparableRow) => {
    const comparable = sourceById.get(row.id);
    if (!comparable) return null;
    const { summary, cautions } = explainComparable(comparable, relevance.subject, relevance.today, relevance.options);
    return (
      <>
        <span className="block mt-0.5" style={{ ...TYPE.source, color: COLORS.inkMuted }}>{summary}</span>
        {cautions.length > 0 && (
          <span className="block mt-0.5" style={{ ...TYPE.source, color: COLORS.ochre }}>Check: {cautions.map((caution) => caution.text).join(" · ")}</span>
        )}
      </>
    );
  };

  const table = (
    <ComparablesTable
      caption="Comparable listings near this home"
      rows={rows}
      renderNote={renderNote}
      selectedId={selectedId}
      onSelect={hasMap ? handleRowSelect : undefined}
      footer={
        <div>
          <SourceLine source="RentCast valuation response" limitation="Prices are listing prices, not confirmed sale prices" isDemo={isDemo} />
          <Disclosure summary="How a listing's relevance is described">
            <ul className="list-disc pl-5 flex flex-col gap-1">
              {describeRelevanceRules(relevance.options).map((rule) => <li key={rule}>{rule}</li>)}
            </ul>
          </Disclosure>
        </div>
      }
    />
  );

  if (comparables.length === 0) return table;
  if (subjectLatitude === null || subjectLongitude === null) {
    return (
      <div className="flex flex-col gap-6">
        {table}
        <UnavailableState what="Map of these listings">
          No coordinates have been returned for this property yet, so the listings cannot be placed around it. The next sync adds them.
        </UnavailableState>
      </div>
    );
  }
  return (
    <div className="grid xl:grid-cols-12 gap-8">
      <div ref={tableRef} className="xl:col-span-7 min-w-0">{table}</div>
      <div ref={mapRef} className="xl:col-span-5 min-w-0 ws-anchor">
        <ComparablesMap comparables={comparables} latitude={subjectLatitude} longitude={subjectLongitude} selectedId={selectedId} isDemo={isDemo} onSelect={handleMarkerSelect} />
      </div>
    </div>
  );
}
