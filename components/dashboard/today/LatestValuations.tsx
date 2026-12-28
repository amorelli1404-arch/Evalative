"use client";

/** components/dashboard/today/LatestValuations.tsx: the valuations worked on last, each opening where the agent left off. */

import type { Client } from "../../../lib/clients";
import { sortValuations, type Valuation } from "../../../lib/valuations";
import { Card } from "../cards";
import { COLORS, TYPE } from "../theme";
import { DataTable, TextAction } from "../ui";
import { valuationColumns } from "../valuations/ValuationList";
import type { TodayActions } from "./useTodayActions";

const SHOWN = 5;
const COLUMN_KEYS = ["property", "client", "agent", "progress", "range", "updated"] as const;

interface LatestValuationsProps {
  valuations: readonly Valuation[];
  clients: readonly Client[];
  today: string;
  isSample: boolean;
  actions: TodayActions;
}

export default function LatestValuations({ valuations, clients, today, isSample, actions }: LatestValuationsProps) {
  const columns = valuationColumns(clients, today, actions.openValuation, COLUMN_KEYS).map((column) => ({ ...column, sortValue: undefined }));
  return (
    <Card
      headingLevel={2}
      titleId="valuations-title"
      title="Valuations"
      tag={isSample ? "Sample data" : undefined}
      action={valuations.length > 0 ? <TextAction className="no-print" onClick={() => actions.openValuation(null)}>All valuations ({valuations.length})</TextAction> : undefined}
    >
      {valuations.length === 0
        ? <p style={{ ...TYPE.body, color: COLORS.inkMuted }}>No valuations yet. The ones you start appear here with their step and value range.</p>
        : <DataTable caption="Valuations worked on last" mobile="stack" columns={columns} rows={sortValuations(valuations).slice(0, SHOWN)} rowKey={({ id }) => id} />}
    </Card>
  );
}
