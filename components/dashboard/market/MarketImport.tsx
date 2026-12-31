"use client";

/**
 * components/dashboard/market/MarketImport.tsx
 *
 * The agency's sales records from a CSV file: confirm the right to use them,
 * match the columns, look at every row, then add the chosen ones. The file is
 * read in this browser only.
 */

import { useId, useState } from "react";
import { isBlankStatus, type CheckedRow } from "../../../lib/csvImport";
import { MARKET_FIELDS, checkMarketRows, fileKeyOf, guessMarketMapping, stillListed, type MarketMapping } from "../../../lib/marketImport";
import { MAX_AREA_LENGTH, MAX_MARKET_RECORDS, addMarketRecords, type MarketRecord, type NewMarketRecord } from "../../../lib/marketRecords";
import { MAX_SOURCE_LENGTH } from "../../../lib/valuations";
import KeptWhere from "../agency/KeptWhere";
import { SelectField, TextField } from "../personal/fields";
import { COLORS, TYPE } from "../theme";
import { dayText } from "../listings/listingText";
import { PrimaryButton, TextAction, type DataTableColumn } from "../ui";
import { KIND_OPTIONS } from "../valuations/ComparableEntry";
import CsvPreview from "../valuations/CsvPreview";
import { ColumnMapping, FilePicker, Part, type OpenFile } from "../valuations/csvParts";

const TEMPLATE = { headers: "Address,Unit,ZIP,Status,Sold Price,Sale Date,Days on Market,Sq Ft,Beds,Baths,Property Type,List Price,Original List Price,List Date,Off Market Date,List Office Name,Latitude,Longitude", fileName: "market-records-template.csv" };
const EXTRA_COLUMNS: readonly DataTableColumn<CheckedRow<NewMarketRecord>>[] = [
  { key: "area", label: "Area", cell: ({ comparable }) => comparable?.area ?? "Not read" },
  { key: "days", label: "Days on market", isNumeric: true, cell: ({ comparable }) => (comparable === null ? "Not read" : comparable.daysOnMarket ?? "Not given") },
];

interface MarketImportProps {
  /** The agency's own records; none while the sample is shown. */
  existing: readonly MarketRecord[];
  today: string;
  /** Returns what went wrong, or null. `fileKey` tells the file when it is imported again, `confirmed` which homes on record it has for sale unchanged. */
  onAdd: (homes: readonly NewMarketRecord[], fileKey: string, confirmed: ReadonlySet<string>) => string | null;
  onClose: () => void;
}

const homesText = (count: number): string => `${count.toLocaleString("en-US")} ${count === 1 ? "home" : "homes"} for sale`;

function buttonText(added: number, confirmed: number): string {
  if (added > 0) return `Add ${added} ${added === 1 ? "record" : "records"}`;
  return confirmed > 0 ? `Confirm ${homesText(confirmed)}` : "Add records";
}

function DataRights({ isConfirmed, onChange }: { isConfirmed: boolean; onChange: (isConfirmed: boolean) => void }) {
  return (
    <label className="flex min-h-[44px] items-start gap-3 max-w-3xl" style={{ ...TYPE.body, color: COLORS.ink }}>
      <input type="checkbox" checked={isConfirmed} onChange={(event) => onChange(event.target.checked)} className="mt-0.5 shrink-0" style={{ width: 20, height: 20, accentColor: COLORS.accent }} />
      I have the right to use this data and to show figures from it to my clients, for example under my MLS agreement.
    </label>
  );
}

export default function MarketImport({ existing, today, onAdd, onClose }: MarketImportProps) {
  const [file, setFile] = useState<OpenFile | null>(null);
  const [mapping, setMapping] = useState<MarketMapping | null>(null);
  const [source, setSource] = useState(existing[existing.length - 1]?.source ?? "");
  const [defaultKind, setDefaultKind] = useState("");
  const [defaultArea, setDefaultArea] = useState("");
  const [hasRights, setHasRights] = useState(false);
  /** Null until the agent ticks something: every row that is ready is chosen until then. */
  const [ticked, setTicked] = useState<readonly number[] | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const problemId = useId();

  const rows = file === null || mapping === null ? [] : checkMarketRows(file.table, {
    mapping, defaultArea, source: source.trim(), existing, today, defaultKind: defaultKind === "sold" || defaultKind === "asking" ? defaultKind : null,
  });
  const chosen = ticked ?? rows.filter(({ status }) => status === "ready").map(({ line }) => line);
  const homes = rows.flatMap(({ line, status, comparable }) => (comparable !== null && status === "ready" && chosen.includes(line) ? [comparable] : []));
  const confirmed = file === null ? new Set<string>() : stillListed(rows, existing, fileKeyOf(file.table));
  const isNothingNew = rows.some(({ status }) => status === "duplicate") && !rows.some(({ status }) => status === "ready");
  const isBlankIn = (column: number | null): boolean => file !== null && (column === null || file.table.rows.some(({ cells }) => (cells[column] ?? "").trim() === ""));
  const statusColumn = mapping?.status ?? null;
  const hasBlankStatus = file !== null && (statusColumn === null || file.table.rows.some(({ cells }) => isBlankStatus(cells[statusColumn])));
  const isMapped = mapping !== null && mapping.address !== null && (mapping.price !== null || mapping.askingPrice !== null);

  const change = (update: () => void) => {
    update();
    setTicked(null);
    setProblem(null);
  };
  const add = () => {
    if (file === null) return;
    const wrong = !hasRights ? "Confirm that you have the right to use this data first."
      : source.trim() === "" ? "Enter where the data comes from first."
      : homes.length === 0 && confirmed.size === 0 ? (isNothingNew ? "Everything in this file is in your records already. Nothing changed." : "No row is chosen.")
      : addMarketRecords(existing, homes, "check", today).length > MAX_MARKET_RECORDS ? `You can keep up to ${MAX_MARKET_RECORDS.toLocaleString("en-US")} records. Remove an older file first.`
      : onAdd(homes, fileKeyOf(file.table), confirmed);
    setProblem(wrong);
    if (wrong === null) onClose();
  };

  return (
    <div className="flex flex-col gap-5" data-unsaved={file === null ? undefined : ""}>
      <div className="flex flex-col gap-3">
        <p className="max-w-2xl" style={{ ...TYPE.body, color: COLORS.inkMuted }}>Export sold homes from your MLS as a CSV file with column names in the first row. Homes for sale or under contract and expired or withdrawn listings can be in it too. With the listing office, the property type, the latitude and the longitude, homes also appear on the market map and competitors can be compared. <KeptWhere shared="The file itself is not sent anywhere. The homes you add are saved with your agency." here="The file is read in this browser and is not sent anywhere." /></p>
        <FilePicker
          file={file}
          template={TEMPLATE}
          onOpen={(next) => change(() => { setFile(next); setMapping(guessMarketMapping(next.table.headers)); })}
          onProblem={(text) => { setFile(null); setMapping(null); setProblem(text); }}
        />
      </div>
      {file !== null && mapping !== null && (
        <>
          <Part title="1. Check the columns">
            <ColumnMapping fields={MARKET_FIELDS} table={file.table} mapping={mapping} onChange={(next) => change(() => setMapping(next))} />
            <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-x-6 gap-y-5">
              <TextField label="Source of this data" value={source} onChange={setSource} maxLength={MAX_SOURCE_LENGTH} hint="Such as the name of your MLS. Shown with every median." />
              {isBlankIn(mapping.area) && <TextField label="Area of rows without one" value={defaultArea} onChange={(value) => change(() => setDefaultArea(value))} maxLength={MAX_AREA_LENGTH} hint="A ZIP code or a town." />}
              {hasBlankStatus && <SelectField label="Rows without a status are" value={defaultKind} onChange={(value) => change(() => setDefaultKind(value))} options={KIND_OPTIONS} emptyLabel="Choose one" hint="Some rows do not say whether the home sold." />}
            </div>
          </Part>
          <Part title="2. Check the rows">
            {isMapped ? <CsvPreview rows={rows} chosen={chosen} onChoose={setTicked} extraColumns={EXTRA_COLUMNS} canAddDuplicates={false} /> : <p style={{ ...TYPE.body, color: COLORS.inkMuted }}>The rows appear here once the address and the price have a column.</p>}
          </Part>
          {confirmed.size > 0 && <p className="max-w-3xl" style={{ ...TYPE.body, color: COLORS.ink }}>This file has {homesText(confirmed.size)} just as your records do. Importing it notes that {confirmed.size === 1 ? "it was" : "they were"} still for sale on {dayText(today)}. If you exported the file earlier, export a new one first.</p>}
          <DataRights isConfirmed={hasRights} onChange={(isConfirmed) => { setHasRights(isConfirmed); setProblem(null); }} />
        </>
      )}
      {problem && <p id={problemId} role="alert" style={{ ...TYPE.body, color: COLORS.clay }}>{problem}</p>}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        {isMapped && <PrimaryButton onClick={add}>{buttonText(homes.length, confirmed.size)}</PrimaryButton>}
        <TextAction className="min-h-[44px]" onClick={onClose}>Cancel</TextAction>
      </div>
    </div>
  );
}
