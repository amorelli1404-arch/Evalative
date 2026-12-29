"use client";

/** components/dashboard/valuations/ValuationList.tsx: every valuation, the last one worked on first, with how far each one is. */

import { missingClient } from "../../../lib/agency/workScope";
import type { Client } from "../../../lib/clients";
import { formatMoment } from "../../../lib/sourceMeta";
import { VALUATION_STEPS, sortValuations, stepIndex, type Valuation } from "../../../lib/valuations";
import { EVIDENCE_LEVELS, evidenceOf, valueRange } from "../../../lib/valuationRange";
import { useWorkScope } from "../agency/useWorkScope";
import { dayText } from "../listings/listingText";
import { COLORS, TYPE } from "../theme";
import { DataTable, formatCurrency, type DataTableColumn } from "../ui";

/** Where the focus returns to when the valuation is closed again. */
export const valuationButtonId = (id: string): string => `valuation-row-${id}`;

/** "Step 4 of 7, Value range", the day it was approved, or that it was changed since. */
export function progressText({ approval, approvedOn, step }: Valuation): string {
  if (approvedOn !== null) return `Approved ${dayText(approvedOn)}`;
  if (approval !== null) return "Changed after approval, approve it again";
  const index = stepIndex(step);
  return `Step ${index + 1} of ${VALUATION_STEPS.length}, ${VALUATION_STEPS[index].label.toLowerCase()}`;
}

/** The range in words, or how many sales it still needs. */
export function rangeText(valuation: Valuation): string {
  const result = valueRange(valuation);
  if (result.status !== "ok") return `No range yet, ${result.count} ${result.count === 1 ? "sale" : "sales"}`;
  return `${formatCurrency(result.range.low)} to ${formatCurrency(result.range.high)}`;
}

const midpointOf = (valuation: Valuation): number | null => {
  const result = valueRange(valuation);
  return result.status === "ok" ? result.range.midpoint : null;
};

const allColumns = (clients: ReadonlyMap<string, string>, today: string, onOpen: (id: string) => void, gone: string): DataTableColumn<Valuation>[] => [
  {
    key: "property", label: "Property", isRowHeader: true, minWidth: 170, sortValue: ({ property }) => property.address,
    cell: ({ id, property }) => (
      <span className="block min-w-0">
        <button type="button" id={valuationButtonId(id)} onClick={() => onOpen(id)} className="ws-link min-h-[44px] max-w-full text-left break-words" style={{ ...TYPE.body, fontWeight: 600, color: COLORS.ink }}>{property.address}</button>
        {property.locality && <span className="block" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{property.locality}</span>}
      </span>
    ),
  },
  { key: "client", label: "Client", cell: ({ clientId }) => (clientId === null ? "None chosen" : clients.get(clientId) ?? gone) },
  { key: "agent", label: "Agent", cell: ({ agent }) => agent || "Not entered" },
  { key: "progress", label: "Step", minWidth: 150, cell: progressText, sortValue: ({ approvedOn, step }) => (approvedOn === null ? stepIndex(step) : VALUATION_STEPS.length) },
  { key: "range", label: "Estimated value range", minWidth: 170, color: COLORS.ink, cell: rangeText, sortValue: midpointOf },
  { key: "evidence", label: "Evidence", cell: (valuation) => { const evidence = evidenceOf(valuation, today); return evidence === null ? "Not rated yet" : EVIDENCE_LEVELS[evidence.level]; } },
  { key: "updated", label: "Last change", sortFirstDirection: "descending", cell: ({ updatedAt }) => formatMoment(updatedAt) ?? "Not recorded", sortValue: ({ updatedAt }) => updatedAt },
];

const LIST_COLUMNS: readonly string[] = ["property", "client", "progress", "range", "evidence", "updated"];

/** The columns a table asks for, in the order they are kept here. `gone` stands for a client who is not on the list. */
export const valuationColumns = (clients: readonly Client[], today: string, onOpen: (id: string) => void, gone: string, keys: readonly string[] = LIST_COLUMNS): DataTableColumn<Valuation>[] =>
  allColumns(new Map(clients.map(({ id, name }) => [id, name])), today, onOpen, gone).filter(({ key }) => keys.includes(key));

export default function ValuationList({ valuations, clients, today, onOpen }: { valuations: readonly Valuation[]; clients: readonly Client[]; today: string; onOpen: (id: string) => void }) {
  const gone = missingClient(useWorkScope());
  return (
    <div className="ws-panel min-w-0 p-4 md:p-5">
      <div className="min-w-0 overflow-x-auto"><DataTable caption="Valuations" isLong mobile="stack" columns={valuationColumns(clients, today, onOpen, gone)} rows={sortValuations(valuations)} rowKey={({ id }) => id} /></div>
    </div>
  );
}
