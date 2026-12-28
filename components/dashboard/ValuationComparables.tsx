"use client";

/**
 * components/dashboard/ValuationComparables.tsx
 *
 * The valuation view's comparable listings: the map, and the shared table
 * under it at its full width. Choosing "Show on the map" in a row enlarges
 * that listing's marker and brings it into view; clicking a marker picks out
 * its row. A listing with no coordinates is in
 * the table and says it is not on the map -- it is never placed at a guess.
 */

import { useRef, useState } from "react";
import type { ComparableSale } from "../../lib/api/client";
import { describeRelevanceRules, explainComparable } from "../../lib/comparableRelevance";
import { rowsFromComparableSales, type ComparableRow } from "../../lib/comparableRows";
import { prefersReducedMotion, scrollBehaviorFor } from "../../lib/motion";
import { buildMapListings, listingsKey } from "../../lib/mapListings";
import ComparablesTable from "./ComparablesTable";
import LookupLine from "./LookupLine";
import { DEMO_MAP_NOTE, DEMO_SUBJECT_LABEL, LazyComparableSalesMap, MAP_FRAME } from "./MarketMapExplorer";
import { MapKey } from "./marketParts";
import { UnavailableState } from "./states";
import { COLORS, TYPE } from "./theme";
import { Disclosure } from "./ui";
import { useRelevanceContext } from "./usePropertyData";

interface ValuationComparablesProps {
  comparables: ComparableSale[];
  subjectLatitude: number | null;
  subjectLongitude: number | null;
  /** The day the listings were looked up. */
  asOf: string | null;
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
    <div className="flex flex-col gap-2">
      <div className={`h-[260px] sm:h-[320px] ${MAP_FRAME.className}`} style={MAP_FRAME.style}>
        <LazyComparableSalesMap
          subjectLatitude={latitude}
          subjectLongitude={longitude}
          saleComparables={comparables}
          rentalComparables={[]}
          height="100%"
          isFitted
          selectedId={selectedId}
          onSelect={onSelect}
          subjectLabel={isDemo ? DEMO_SUBJECT_LABEL : undefined}
        />
      </div>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-1">
        <MapKey items={[{ kind: "home", label: isDemo ? DEMO_SUBJECT_LABEL : "This property" }, { kind: "sale", label: "Sale listing" }]} />
        <p style={{ ...TYPE.source, color: COLORS.inkMuted }}>The listing you pick is drawn larger, with a light outline and its asking price.</p>
      </div>
      {isDemo && <p style={{ ...TYPE.caption, color: COLORS.ochre }}>{DEMO_MAP_NOTE}</p>}
    </div>
  );
}

/** The table and the narrow-screen rows are both in the page; only one of them is shown. */
function shownRow(container: HTMLElement | null, id: string): HTMLElement | undefined {
  return Array.from(container?.querySelectorAll<HTMLElement>(`[data-comparable-id="${id}"]`) ?? []).find((element) => element.offsetParent !== null);
}

export default function ValuationComparables({ comparables, subjectLatitude, subjectLongitude, asOf, isDemo }: ValuationComparablesProps) {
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

  // The map is above the list, so bring it into view when a row asks to be shown on it.
  const handleRowSelect = (id: string | null) => {
    setSelectedId(id);
    if (id === null) return;
    window.requestAnimationFrame(() => mapRef.current?.scrollIntoView({ block: "nearest", behavior: scrollBehaviorFor(prefersReducedMotion()) }));
  };

  const handleMarkerSelect = (id: string) => {
    setSelectedId(id);
    // The row may be off screen once the table is sorted; bring it into view without jumping further than needed.
    window.requestAnimationFrame(() => shownRow(tableRef.current, id)?.scrollIntoView({ block: "nearest", behavior: scrollBehaviorFor(prefersReducedMotion()) }));
  };

  const explain = (row: ComparableRow) => {
    const comparable = sourceById.get(row.id);
    return comparable ? explainComparable(comparable, relevance.subject, relevance.today, relevance.options) : null;
  };
  const renderNote = (row: ComparableRow) => <span className="block mt-0.5" style={{ ...TYPE.source, color: COLORS.inkMuted }}>{explain(row)?.summary}</span>;
  const renderCaution = (row: ComparableRow) => {
    const cautions = explain(row)?.cautions ?? [];
    return cautions.length > 0 && <span className="block mt-0.5" style={{ ...TYPE.source, color: COLORS.ochre }}>Check: {cautions.map((caution) => caution.text).join(" · ")}</span>;
  };

  const table = (
    <ComparablesTable
      caption="Comparable listings near this property"
      rows={rows}
      renderNote={renderNote}
      renderCaution={renderCaution}
      selectedId={selectedId}
      onSelect={hasMap ? handleRowSelect : undefined}
      footer={
        <div>
          <LookupLine source="RentCast comparable listings" asOf={asOf} limitation="Asking prices, not confirmed sale prices" isDemo={isDemo} />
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
  return (
    <div className="flex flex-col gap-5">
      {subjectLatitude === null || subjectLongitude === null ? (
        <UnavailableState what="Map of these listings">
          No coordinates have been returned for this property yet, so the listings cannot be placed around it. The next update adds them.
        </UnavailableState>
      ) : (
        <div ref={mapRef} className="min-w-0 ws-anchor">
          <ComparablesMap comparables={comparables} latitude={subjectLatitude} longitude={subjectLongitude} selectedId={selectedId} isDemo={isDemo} onSelect={handleMarkerSelect} />
        </div>
      )}
      <div ref={tableRef} className="min-w-0">{table}</div>
    </div>
  );
}
