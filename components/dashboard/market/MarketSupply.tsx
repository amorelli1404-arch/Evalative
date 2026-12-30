"use client";

/**
 * components/dashboard/market/MarketSupply.tsx
 *
 * Supply and demand in an area as far as the agency's files show them: homes
 * for sale, sales against the three months before, and lowered prices. The
 * area is the one chosen for the medians above.
 */

import { useMemo } from "react";
import { MIN_SAMPLE, areasOf, type MarketRecord } from "../../../lib/marketRecords";
import { shownMarket } from "../../../lib/marketSnapshot";
import { CONFIRMED_DAYS } from "../../../lib/similarHomes";
import { useAgency } from "../agency/AgencyProvider";
import { Card, StatGrid, StatTile } from "../cards";
import { dayText } from "../listings/listingText";
import { COLORS, TYPE } from "../theme";
import { DataTable, SourceNote, type DataTableColumn } from "../ui";
import { areaSupply, type AreaSupply } from "./supply";

const TOO_FEW = `Fewer than ${MIN_SAMPLE}`;
const countText = (count: number | null): string => (count === null ? TOO_FEW : count.toLocaleString("en-US"));
const loweredText = ({ lowered, loweredOf }: AreaSupply): string => (lowered === null ? "Too few to say" : `${countText(lowered)} of ${countText(loweredOf)}`);

/** Against the three months before, or why the two are not compared. */
function againstText({ sales: { now, before, difference } }: AreaSupply): string {
  if (now === null || before === null) return `${countText(before)} in the 3 months before. It takes ${MIN_SAMPLE} in each to compare them.`;
  if (difference === null) return `${countText(before)} in the 3 months before. Your files do not cover both periods from start to end, so the two are not compared.`;
  if (difference === 0) return `The same as in the 3 months before (${countText(before)}).`;
  return `${Math.abs(difference).toLocaleString("en-US")} ${difference > 0 ? "more" : "fewer"} than in the 3 months before (${countText(before)}).`;
}

const COLUMNS: DataTableColumn<AreaSupply>[] = [
  { key: "area", label: "Area", isRowHeader: true, cell: ({ area }) => area },
  { key: "forSale", label: "For sale", isNumeric: true, color: COLORS.ink, cell: ({ forSale }) => countText(forSale) },
  { key: "now", label: "Sold, last 3 months", isNumeric: true, cell: ({ sales }) => countText(sales.now) },
  { key: "before", label: "Sold, 3 months before", isNumeric: true, cell: ({ sales }) => countText(sales.before) },
  { key: "lowered", label: "Lowered their price", isNumeric: true, cell: loweredText },
];

function Count({ label, count, detail }: { label: string; count: number | null; detail: string }) {
  return <StatTile label={label} detail={detail}>{count === null ? <span style={{ ...TYPE.subTitle, color: COLORS.inkMuted }}>{TOO_FEW}</span> : countText(count)}</StatTile>;
}

export default function MarketSupply({ records, today, isSample }: { records: readonly MarketRecord[]; today: string; isSample: boolean }) {
  const { marketChoice } = useAgency();
  const all = useMemo(() => areasOf(records).map((area) => areaSupply(records, area, today)), [records, today]);
  const chosen = shownMarket(records, marketChoice, today)?.area;
  const supply = all.find(({ area }) => area === chosen);
  if (supply === undefined) return null;
  const { area, forSale, lowered, asOf, sales, periods, sources } = supply;
  return (
    <Card title={`Supply and demand in ${area}`} titleId="market-supply-title" tag={isSample ? "Sample data" : undefined} description="For the area chosen above.">
      <div className="flex flex-col gap-5">
        <StatGrid label={`Supply and demand in ${area}`} minWidth={240}>
          <Count label="Homes for sale" count={forSale} detail={asOf === null ? `No file of the last ${CONFIRMED_DAYS} days has one.` : `In a file of the last ${CONFIRMED_DAYS} days. Newest: ${dayText(asOf)}.`} />
          <Count label="Sold in the last 3 months" count={sales.now} detail={againstText(supply)} />
          <StatTile label="Lowered their price" detail={lowered === null ? `It takes ${MIN_SAMPLE} homes for sale with an earlier price in your files to show this.` : "Of the homes for sale with an earlier price in your files: those that ask less than in an earlier file, or less than their original list price."}>
            {lowered === null ? <span style={{ ...TYPE.subTitle, color: COLORS.inkMuted }}>Too few to say</span> : loweredText(supply)}
          </StatTile>
        </StatGrid>
        <SourceNote>
          {sources.length > 0 && `Source: ${sources.join(", ")}. `}Sales from {dayText(periods.from)} to {dayText(periods.to)}, and from {dayText(periods.beforeFrom)} to {dayText(periods.beforeTo)}. These are the homes in your files. They are not the whole market.
        </SourceNote>
        {all.length > 1 && <DataTable caption="Supply and demand in every area" mobile="stack" columns={COLUMNS} rows={all} rowKey={(row) => row.area} isRowEmphasised={(row) => row.area === area} />}
      </div>
    </Card>
  );
}
