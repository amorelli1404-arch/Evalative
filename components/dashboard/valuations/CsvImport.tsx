"use client";

/**
 * components/dashboard/valuations/CsvImport.tsx
 *
 * Comparable homes from a CSV file: choose it, match its columns, look at
 * every row, then add the chosen ones. Nothing is added before that, and the
 * file is read in this browser only.
 */

import { useState } from "react";
import { CSV_FIELDS, checkRows, isBlankStatus, guessMapping, type CheckedRow, type CsvMapping } from "../../../lib/csvImport";
import { MAX_SOURCE_LENGTH, MAX_VALUATION_COMPARABLES, type NewComparable, type Valuation } from "../../../lib/valuations";
import KeptWhere from "../agency/KeptWhere";
import { Notice } from "../cards";
import { SelectField, TextField } from "../personal/fields";
import { COLORS, TYPE } from "../theme";
import { PrimaryButton, TextAction, type DataTableColumn } from "../ui";
import { KIND_OPTIONS } from "./ComparableEntry";
import CsvPreview from "./CsvPreview";
import { ColumnMapping, FilePicker, Part, type OpenFile } from "./csvParts";

const TEMPLATE = { headers: "Address,Status,Sold Price,List Price,Sale Date,Sq Ft,Beds,Baths,Distance,Property Type", fileName: "comparables-template.csv" };
const MUTED = { ...TYPE.caption, color: COLORS.inkMuted } as const;

/** Shown when the file has a column for it. */
const TYPE_COLUMN: readonly DataTableColumn<CheckedRow>[] = [
  { key: "propertyType", label: "Property type", cell: ({ comparable }) => (comparable === null ? "Not read" : comparable.propertyType ?? "Not known") },
];

interface CsvImportProps {
  valuation: Valuation;
  lastSource: string;
  today: string;
  /** Returns what went wrong, in words for the user, or null. */
  onAdd: (homes: readonly NewComparable[]) => string | null;
  onClose: () => void;
}

/** The rows ticked at first: every one that is ready, as far as there is room. */
const firstChoice = (rows: readonly CheckedRow[], room: number): number[] => rows.filter(({ status }) => status === "ready").slice(0, room).map(({ line }) => line);

export default function CsvImport({ valuation, lastSource, today, onAdd, onClose }: CsvImportProps) {
  const [file, setFile] = useState<OpenFile | null>(null);
  const [mapping, setMapping] = useState<CsvMapping | null>(null);
  const [source, setSource] = useState(lastSource);
  const [defaultKind, setDefaultKind] = useState("");
  /** Null until the agent ticks something: the first choice follows the columns until then. */
  const [ticked, setTicked] = useState<readonly number[] | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  const room = Math.max(0, MAX_VALUATION_COMPARABLES - valuation.comparables.length);
  const rows = file === null || mapping === null ? [] : checkRows(file.table, {
    mapping, source: source.trim(), subjectAddress: valuation.property.address, existing: valuation.comparables, today,
    defaultKind: defaultKind === "sold" || defaultKind === "asking" ? defaultKind : null,
  });
  const chosen = ticked ?? firstChoice(rows, room);
  const homes = rows.flatMap(({ line, comparable }) => (comparable !== null && chosen.includes(line) ? [comparable] : []));
  const statusColumn = mapping?.status ?? null;
  const hasBlankStatus = file !== null && (statusColumn === null || file.table.rows.some(({ cells }) => isBlankStatus(cells[statusColumn])));
  const isMapped = mapping !== null && mapping.address !== null && (mapping.price !== null || mapping.askingPrice !== null);

  const open = (next: OpenFile) => {
    setFile(next);
    setMapping(guessMapping(next.table.headers));
    setTicked(null);
    setProblem(null);
  };
  const change = (update: () => void) => {
    update();
    setTicked(null);
    setProblem(null);
  };
  const add = () => {
    const wrong = source.trim() === "" ? "Enter where the data comes from first."
      : homes.length === 0 ? "No row is chosen."
      : homes.length > room ? `A valuation holds up to ${MAX_VALUATION_COMPARABLES} homes. There is room for ${room}, and ${homes.length} are chosen.`
      : onAdd(homes);
    setProblem(wrong);
    if (wrong === null) onClose();
  };

  return (
    <div className="flex flex-col gap-5" data-unsaved={file === null ? undefined : ""}>
      <div className="flex flex-col gap-3">
        <p className="max-w-2xl" style={{ ...TYPE.body, color: COLORS.inkMuted }}>Export the homes from your MLS as a CSV file with column names in the first row. <KeptWhere shared="The file itself is not sent anywhere. The homes you add are saved with your agency." here="The file is read in this browser and is not sent anywhere." /></p>
        <FilePicker file={file} template={TEMPLATE} onOpen={open} onProblem={(text) => { setFile(null); setMapping(null); setProblem(text); }} />
      </div>
      {file !== null && mapping !== null && (
        <>
          <Part title="1. Check the columns">
            <ColumnMapping fields={CSV_FIELDS} table={file.table} mapping={mapping} onChange={(next) => change(() => setMapping(next))} />
            <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-x-6 gap-y-5">
              <TextField label="Source of this data" value={source} onChange={setSource} maxLength={MAX_SOURCE_LENGTH} hint="Such as the name of your MLS. Printed in the presentation's sources." />
              {hasBlankStatus && <SelectField label="Rows without a status are" value={defaultKind} onChange={(value) => change(() => setDefaultKind(value))} options={KIND_OPTIONS} emptyLabel="Choose one" hint="Some rows do not say whether the home sold." />}
            </div>
          </Part>
          <Part title="2. Check the rows">
            {isMapped ? <CsvPreview rows={rows} chosen={chosen} onChoose={setTicked} extraColumns={mapping.propertyType === null ? undefined : TYPE_COLUMN} /> : <p style={MUTED}>The rows appear here once the address and the price have a column.</p>}
            {ticked === null && rows.filter(({ status }) => status === "ready").length > room && <Notice tone="warning" title={`There is room for ${room} more homes`}>The first {room} are chosen. Untick some to choose others.</Notice>}
          </Part>
        </>
      )}
      {problem && <p role="alert" style={{ ...TYPE.body, color: COLORS.clay }}>{problem}</p>}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        {isMapped && <PrimaryButton onClick={add}>{homes.length === 0 ? "Add homes" : `Add ${homes.length} ${homes.length === 1 ? "home" : "homes"}`}</PrimaryButton>}
        <TextAction className="min-h-[44px]" onClick={onClose}>Cancel</TextAction>
      </div>
    </div>
  );
}
