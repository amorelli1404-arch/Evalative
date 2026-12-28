"use client";

/**
 * components/dashboard/clients/PastDealImport.tsx
 *
 * Past deals from a CSV file: match the columns, look at every row, then add
 * the chosen ones. The file is read in this browser only.
 */

import { useId, useState } from "react";
import type { Client } from "../../../lib/clients";
import type { CheckedRow } from "../../../lib/csvImport";
import { DEAL_FIELDS, checkDealRows, guessDealMapping, type DealMapping, type NewDeal } from "../../../lib/pastDealImport";
import KeptWhere from "../agency/KeptWhere";
import { dayText } from "../listings/listingText";
import { COLORS, TYPE } from "../theme";
import { PrimaryButton, TextAction, type DataTableColumn } from "../ui";
import { RowsPreview } from "../valuations/CsvPreview";
import { ColumnMapping, FilePicker, Part, type OpenFile } from "../valuations/csvParts";

const TEMPLATE = { headers: "Client,Address,Closing Date,Agent,Email,Phone", fileName: "past-deals-template.csv" };
const NOT_READ = "Not read";
const COLUMNS: readonly DataTableColumn<CheckedRow<NewDeal>>[] = [
  { key: "client", label: "Client", minWidth: 140, cell: ({ comparable }) => (comparable === null ? NOT_READ : comparable.client?.name ?? `${comparable.clientName} (new)`) },
  { key: "closed", label: "Closing date", cell: ({ comparable }) => (comparable === null ? NOT_READ : dayText(comparable.deal.closedOn)) },
  { key: "agent", label: "Agent", cell: ({ comparable }) => (comparable === null ? NOT_READ : comparable.deal.agent || "Not given") },
];

interface PastDealImportProps {
  clients: readonly Client[];
  today: string;
  /** Returns what went wrong, or null. */
  onAdd: (deals: readonly NewDeal[]) => string | null;
  onClose: () => void;
}

export default function PastDealImport({ clients, today, onAdd, onClose }: PastDealImportProps) {
  const [file, setFile] = useState<OpenFile | null>(null);
  const [mapping, setMapping] = useState<DealMapping | null>(null);
  /** Null until the agent ticks something: every row that is ready is chosen until then. */
  const [ticked, setTicked] = useState<readonly number[] | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const problemId = useId();

  const rows = file === null || mapping === null ? [] : checkDealRows(file.table, { mapping, clients, today });
  const chosen = ticked ?? rows.filter(({ status }) => status === "ready").map(({ line }) => line);
  const deals = rows.flatMap(({ line, status, comparable }) => (comparable !== null && status === "ready" && chosen.includes(line) ? [comparable] : []));
  const isNothingNew = rows.some(({ status }) => status === "duplicate") && !rows.some(({ status }) => status === "ready");
  const isMapped = mapping !== null && DEAL_FIELDS.every(({ key, isRequired }) => !isRequired || mapping[key] !== null);

  const change = (update: () => void) => {
    update();
    setTicked(null);
    setProblem(null);
  };
  const add = () => {
    const wrong = deals.length === 0 ? (isNothingNew ? "Everything in this file is in your past deals already. Nothing changed." : "No row is chosen.") : onAdd(deals);
    setProblem(wrong);
    if (wrong === null) onClose();
  };

  return (
    <div className="flex flex-col gap-5" data-unsaved={file === null ? undefined : ""}>
      <div className="flex flex-col gap-3">
        <p className="max-w-2xl" style={{ ...TYPE.body, color: COLORS.inkMuted }}>Use a CSV file with column names in the first row, one row for each home a client bought with you. You then get a reminder when there is a reason to be in touch. <KeptWhere shared="The file itself is not sent anywhere. The deals you add are saved with your agency." here="The file is read in this browser and is not sent anywhere." /></p>
        <FilePicker
          file={file}
          template={TEMPLATE}
          onOpen={(next) => change(() => { setFile(next); setMapping(guessDealMapping(next.table)); })}
          onProblem={(text) => { setFile(null); setMapping(null); setProblem(text); }}
        />
      </div>
      {file !== null && mapping !== null && (
        <>
          <Part title="1. Check the columns">
            <ColumnMapping fields={DEAL_FIELDS} table={file.table} mapping={mapping} onChange={(next) => change(() => setMapping(next))} />
          </Part>
          <Part title="2. Check the rows">
            {isMapped
              ? <RowsPreview rows={rows} chosen={chosen} onChoose={setTicked} dataColumns={COLUMNS} canAddDuplicates={false} duplicateNote="A duplicate is not added. A client who is not in your list yet is added with the stage Closed." />
              : <p style={{ ...TYPE.body, color: COLORS.inkMuted }}>The rows appear here once the client, the address and the closing date have a column.</p>}
          </Part>
        </>
      )}
      {problem && <p id={problemId} role="alert" style={{ ...TYPE.body, color: COLORS.clay }}>{problem}</p>}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        {isMapped && <PrimaryButton onClick={add}>{deals.length === 0 ? "Add past deals" : `Add ${deals.length} past ${deals.length === 1 ? "deal" : "deals"}`}</PrimaryButton>}
        <TextAction className="min-h-[44px]" onClick={onClose}>Cancel</TextAction>
      </div>
    </div>
  );
}
