"use client";

/** components/dashboard/today/LatestValuations.tsx: the valuations worked on last, each opening where the agent left off. */

import { missingClient } from "../../../lib/agency/workScope";
import type { Client } from "../../../lib/clients";
import { sortValuations, type Valuation } from "../../../lib/valuations";
import { titled, usePeopleChoice } from "../agency/usePeopleChoice";
import { useWorkScope } from "../agency/useWorkScope";
import { Card } from "../cards";
import { COLORS, TYPE } from "../theme";
import { DataTable, TextAction } from "../ui";
import { valuationColumns } from "../valuations/ValuationList";
import type { TodayActions } from "./useTodayActions";

const SHOWN = 5;
const COLUMN_KEYS = ["property", "client", "agent", "progress", "range", "updated"] as const;

interface LatestValuationsProps {
  valuations: readonly Valuation[];
  /** There are some, whoever looks after them. */
  hasAny: boolean;
  /** Those already named under Opportunities. */
  leftOut: readonly string[];
  clients: readonly Client[];
  today: string;
  isSample: boolean;
  actions: TodayActions;
}

export default function LatestValuations({ valuations, hasAny, leftOut, clients, today, isSample, actions }: LatestValuationsProps) {
  const scope = useWorkScope();
  const { name, nothing } = usePeopleChoice();
  const columns = valuationColumns(clients, today, actions.openValuation, missingClient(scope), COLUMN_KEYS).map((column) => ({ ...column, sortValue: undefined }));
  const rows = sortValuations(valuations.filter(({ id }) => !leftOut.includes(id))).slice(0, SHOWN);
  return (
    <Card
      headingLevel={2}
      titleId="valuations-title"
      title={titled("Valuations", name)}
      tag={isSample ? "Sample data" : undefined}
      action={valuations.length > 0 ? <TextAction className="no-print" onClick={() => actions.openValuation(null)}>All valuations ({valuations.length.toLocaleString("en-US")})</TextAction> : undefined}
    >
      {rows.length === 0
        ? <p style={{ ...TYPE.body, color: COLORS.inkMuted }}>{valuations.length === 0 ? (hasAny ? nothing : null) ?? "No valuations yet. The ones you start appear here with their step and value range." : "Already listed under Opportunities above."}</p>
        : <DataTable caption="Valuations worked on last" mobile="stack" columns={columns} rows={rows} rowKey={({ id }) => id} />}
    </Card>
  );
}
