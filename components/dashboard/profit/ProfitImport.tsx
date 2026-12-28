"use client";

/**
 * components/dashboard/profit/ProfitImport.tsx
 *
 * Closed deals from a CSV file, such as a commission sheet: match the
 * columns, look at every row, then add the chosen ones.
 */

import { useId, useMemo, useRef, useState } from "react";
import { MAX_PROFIT_CHANGES, type DealData } from "../../../lib/api/profit";
import type { CheckedRow } from "../../../lib/csvImport";
import { centsText } from "../../../lib/profit/money";
import { PROFIT_FIELDS, checkProfitRows, guessProfitMapping, type ProfitMapping } from "../../../lib/profit/profitImport";
import { Card } from "../cards";
import { dayText } from "../listings/listingText";
import { COLORS, TYPE } from "../theme";
import { PrimaryButton, TextAction, type DataTableColumn } from "../ui";
import { RowsPreview } from "../valuations/CsvPreview";
import { ColumnMapping, FilePicker, Part, type OpenFile } from "../valuations/csvParts";
import { dealsText } from "./profitText";
import type { ProfitDesk } from "./useProfitDesk";

const TEMPLATE = {
  headers: "Address,Closing Date,Agent,Sale Price,Commission,Split %,Agent Pay,Referral Fee,Franchise Fee,Other Costs,Second Agent,Second Agent Share,Second Agent Split,Second Agent Pay",
  fileName: "closed-deals-template.csv",
};
const NOT_READ = "Not read";
const agentText = ({ name, share, split, pay }: DealData["agents"][number]): string =>
  `${name}${share === 100 ? "" : `, ${share}% of the deal`}: ${pay !== null ? centsText(pay) : split !== null ? `${split}%` : "usual split"}`;
const COLUMNS: readonly DataTableColumn<CheckedRow<DealData>>[] = [
  { key: "closed", label: "Closing date", cell: ({ comparable }) => (comparable === null ? NOT_READ : dayText(comparable.closedOn)) },
  { key: "commission", label: "Commission", isNumeric: true, cell: ({ comparable }) => (comparable === null ? NOT_READ : comparable.commission === null ? "Not given" : centsText(comparable.commission)) },
  { key: "agents", label: "Agents", minWidth: 180, cell: ({ comparable }) => (comparable === null ? NOT_READ : comparable.agents.map(agentText).join("; ")) },
];

interface ProfitImportProps {
  desk: ProfitDesk;
  onAdded: (text: string) => void;
  onClose: () => void;
}

export default function ProfitImport({ desk, onAdded, onClose }: ProfitImportProps) {
  const [file, setFile] = useState<OpenFile | null>(null);
  const [mapping, setMapping] = useState<ProfitMapping | null>(null);
  /** Null until something is ticked: every row that is ready is chosen until then. */
  const [ticked, setTicked] = useState<readonly number[] | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  /** Each row keeps its id, so that sending it again after a lost answer adds it once. */
  const ids = useRef(new Map<number, string>());
  const problemId = useId();
  const { records: { deals: entered }, people, today } = desk;

  const rows = useMemo(() => (file === null || mapping === null ? [] : checkProfitRows(file.table, { mapping, team: people, entered, today })), [file, mapping, people, entered, today]);
  const chosen = ticked ?? rows.filter(({ status }) => status === "ready").map(({ line }) => line);
  const readyOf = (checked: readonly CheckedRow<DealData>[]) => checked.flatMap(({ line, status, comparable }) => (comparable !== null && status === "ready" && chosen.includes(line) ? [{ line, data: comparable }] : []));
  const deals = readyOf(rows);
  const isNothingNew = rows.some(({ status }) => status === "duplicate") && !rows.some(({ status }) => status === "ready");
  const isMapped = mapping !== null && PROFIT_FIELDS.every(({ key, isRequired }) => !isRequired || mapping[key] !== null);

  const change = (update: () => void) => {
    update();
    setTicked(null);
    setProblem(null);
  };
  const idOf = (line: number): string => {
    const id = ids.current.get(line) ?? crypto.randomUUID();
    ids.current.set(line, id);
    return id;
  };
  const add = async () => {
    if (deals.length === 0) return setProblem(isNothingNew ? "Every deal in this file is entered already. Nothing changed." : "No row is chosen.");
    if (file === null || mapping === null) return undefined;
    setProblem(null);
    setIsBusy(true);
    const latest = (await desk.reread())?.deals ?? entered;
    if (readyOf(checkProfitRows(file.table, { mapping, team: people, entered: latest, today })).length < deals.length) {
      setIsBusy(false);
      return setProblem("Some of these deals were entered a moment ago. They are marked as duplicates now. Look at the rows, then add the rest.");
    }
    for (let start = 0; start < deals.length; start += MAX_PROFIT_CHANGES) {
      const wrong = await desk.save(deals.slice(start, start + MAX_PROFIT_CHANGES).map(({ line, data }) => ({ id: idOf(line), kind: "deal" as const, version: null, data })));
      if (wrong !== null) {
        setIsBusy(false);
        return setProblem(start === 0 ? wrong : `${wrong} The first ${start} deals were added before that.`);
      }
    }
    return onAdded(`${dealsText(deals.length)} added.`);
  };

  return (
    <Card title="Import closed deals">
      <div className="flex flex-col gap-5" data-unsaved={file === null ? undefined : ""}>
        <div className="flex flex-col gap-3">
          <p className="max-w-2xl" style={{ ...TYPE.body, color: COLORS.inkMuted }}>Use a CSV file with column names in the first row and one row for each deal. A second agent goes in the same row. The file itself is not sent anywhere. Only owners see the deals you add.</p>
          <FilePicker
            file={file}
            template={TEMPLATE}
            onOpen={(next) => change(() => { ids.current.clear(); setFile(next); setMapping(guessProfitMapping(next.table.headers)); })}
            onProblem={(text) => { setFile(null); setMapping(null); setProblem(text); }}
          />
        </div>
        {file !== null && mapping !== null && (
          <>
            <Part title="1. Check the columns">
              <ColumnMapping fields={PROFIT_FIELDS} table={file.table} mapping={mapping} onChange={(next) => change(() => setMapping(next))} />
            </Part>
            <Part title="2. Check the rows">
              {isMapped
                ? <RowsPreview rows={rows} chosen={chosen} onChoose={setTicked} dataColumns={COLUMNS} canAddDuplicates={false} duplicateNote="A duplicate is not added." />
                : <p style={{ ...TYPE.body, color: COLORS.inkMuted }}>The rows appear here once the address, the closing date and the agent have a column.</p>}
            </Part>
          </>
        )}
        {problem && <p id={problemId} role="alert" style={{ ...TYPE.body, color: COLORS.clay }}>{problem}</p>}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          {isMapped && <PrimaryButton isBusy={isBusy} onClick={() => void add()}>{isBusy ? "Adding…" : deals.length === 0 ? "Add deals" : `Add ${dealsText(deals.length)}`}</PrimaryButton>}
          <TextAction className="min-h-[44px]" disabled={isBusy} onClick={onClose}>Cancel</TextAction>
        </div>
      </div>
    </Card>
  );
}
