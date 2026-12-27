"use client";

/**
 * components/dashboard/market/MarketChanges.tsx
 *
 * What the last imported file brought that the ones before did not have
 * (lib/marketChanges.ts), for every area or for the watched ones.
 */

import { useState } from "react";
import { changeCount, marketChanges, type MarketChanges as Changes, type MovedMedian } from "../../../lib/marketChanges";
import { OFF_STATUSES, TYPICAL_MONTHS, type MarketRecord } from "../../../lib/marketRecords";
import { useAgency } from "../agency/AgencyProvider";
import { Card } from "../cards";
import { dayText, daysText } from "../listings/listingText";
import SlidingTabs from "../SlidingTabs";
import { COLORS, TYPE } from "../theme";
import { DataTable, SourceNote, TextAction, formatCurrency, type DataTableColumn } from "../ui";

const SHOWN = 5;
const MEDIAN_LABELS = { price: "Median sold price", pricePerSqft: "Median price per sq ft", days: "Median days on market" } as const;
const medianText = ({ key }: MovedMedian, value: number): string => (key === "days" ? daysText(value) : formatCurrency(value));

const MEDIAN_COLUMNS: DataTableColumn<MovedMedian>[] = [
  { key: "median", label: "Median", isRowHeader: true, cell: ({ key }) => MEDIAN_LABELS[key] },
  { key: "area", label: "Area", cell: ({ area }) => area },
  { key: "before", label: "Before this file", isNumeric: true, cell: (row) => `${medianText(row, row.before.value)} (${row.before.count} sales)` },
  { key: "now", label: "Now", isNumeric: true, color: COLORS.ink, cell: (row) => `${medianText(row, row.now.value)} (${row.now.count} sales)` },
];
const HOME: DataTableColumn<MarketRecord>[] = [
  { key: "address", label: "Home", isRowHeader: true, minWidth: 180, cell: ({ address }) => address },
  { key: "area", label: "Area", cell: ({ area }) => area },
];
const daysColumn: DataTableColumn<MarketRecord> = { key: "days", label: "Days on market", isNumeric: true, cell: ({ daysOnMarket }) => daysOnMarket ?? "Not given" };
const priceColumn = (label: string): DataTableColumn<MarketRecord> => ({ key: "price", label, isNumeric: true, color: COLORS.ink, cell: ({ price }) => formatCurrency(price) });
const SALE_COLUMNS = [...HOME, priceColumn("Sold for"), { key: "soldOn", label: "Sold on", cell: ({ soldOn }: MarketRecord) => dayText(soldOn ?? "") }, daysColumn];
const LISTING_COLUMNS = [...HOME, priceColumn("Asking price"), daysColumn];
const PRICE_COLUMNS = [...HOME, { key: "before", label: "Price before", isNumeric: true, cell: ({ previousPrice }: MarketRecord) => (previousPrice === undefined ? "" : formatCurrency(previousPrice)) }, priceColumn("Price now")];
const ENDED_COLUMNS = [...HOME, { key: "status", label: "Status", cell: ({ offStatus, offOn }: MarketRecord) => `${offStatus === undefined ? "" : OFF_STATUSES[offStatus]}${offOn === undefined ? "" : ` ${dayText(offOn)}`}` }, priceColumn("Last asked")];

function Homes({ title, rows, columns }: { title: string; rows: readonly MarketRecord[]; columns: DataTableColumn<MarketRecord>[] }) {
  const [isAll, setIsAll] = useState(false);
  if (rows.length === 0) return null;
  return (
    <section className="flex flex-col gap-2">
      <h4 style={{ ...TYPE.subTitle, color: COLORS.ink }}>{title} ({rows.length.toLocaleString("en-US")})</h4>
      <DataTable caption={title} mobile="stack" columns={columns} rows={isAll ? [...rows] : rows.slice(0, SHOWN)} rowKey={({ id }) => id} />
      {rows.length > SHOWN && <TextAction className="min-h-[44px] self-start" onClick={() => setIsAll(!isAll)}>{isAll ? "Show fewer" : `Show all ${rows.length.toLocaleString("en-US")}`}<span className="sr-only">: {title}</span></TextAction>}
    </section>
  );
}

function Lists({ changes }: { changes: Changes }) {
  const { sales, listings, priceChanges, ended, medians } = changes;
  return (
    <>
      {medians.length > 0 && (
        <section className="flex flex-col gap-2">
          <h4 style={{ ...TYPE.subTitle, color: COLORS.ink }}>Medians that moved</h4>
          <DataTable caption={`Medians of the last ${TYPICAL_MONTHS} months, without and with this file`} mobile="stack" columns={MEDIAN_COLUMNS} rows={medians} rowKey={({ area, key }) => `${area}|${key}`} />
        </section>
      )}
      <Homes title="Price changes" rows={priceChanges} columns={PRICE_COLUMNS} />
      <Homes title="New listings" rows={listings} columns={LISTING_COLUMNS} />
      <Homes title="New sales" rows={sales} columns={SALE_COLUMNS} />
      <Homes title="Listings that ended" rows={ended} columns={ENDED_COLUMNS} />
    </>
  );
}

const SCOPES = [{ key: "watched", label: "Areas you watch" }, { key: "all", label: "All areas" }] as const;

export default function MarketChanges({ records, today, isSample }: { records: readonly MarketRecord[]; today: string; isSample: boolean }) {
  const { watchedAreas } = useAgency();
  const [scope, setScope] = useState<"watched" | "all">("watched");
  const isWatched = scope === "watched" && watchedAreas.length > 0;
  const changes = marketChanges(records, isWatched ? watchedAreas.map(({ area }) => area) : null, today);
  if (changes === null) return null;
  const { file, previousFile } = changes;
  // A home that has a price from before was in a file that is gone by now.
  const isFirst = previousFile === null && !records.some(({ previousPrice }) => previousPrice !== undefined);
  return (
    <Card
      title="What changed since the previous file" titleId="market-changes-title" tag={isSample ? "Sample data" : undefined}
      description={isFirst ? undefined : `${file.source}, imported ${dayText(file.importedOn)}${previousFile === null ? "" : `. The file before it came in ${dayText(previousFile.importedOn)}`}.`}
    >
      {isFirst ? <p style={{ ...TYPE.body, color: COLORS.inkMuted }}>This is your first file. After the next import, new sales, new listings, price changes and moved medians appear here.</p> : (
        <div className="flex flex-col gap-5">
          {watchedAreas.length > 0 && <SlidingTabs label="Areas" options={SCOPES} active={scope} onChange={setScope} />}
          {isWatched && <p style={{ ...TYPE.body, color: COLORS.ink }}>Watching {watchedAreas.map(({ area }) => area).join(", ")}.</p>}
          {changeCount(changes) === 0 ? <p style={{ ...TYPE.body, color: COLORS.inkMuted }}>Nothing new{isWatched ? " in the areas you watch" : ""}.</p> : <Lists changes={changes} />}
          <SourceNote>These are the differences between your files, which may not hold every home in the area.</SourceNote>
        </div>
      )}
    </Card>
  );
}
