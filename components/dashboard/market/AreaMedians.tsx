"use client";

/**
 * components/dashboard/market/AreaMedians.tsx
 *
 * The three medians of an area from the agency's own records, each with how
 * many sales it is made of and when they closed. One made of too few is not
 * shown.
 */

import { useMemo, useState } from "react";
import { MARKET_PERIODS, MIN_SAMPLE, areaFigures, areasOf, listPriceFigures, salesIn, sampleText, type AreaFigures, type MarketFigure, type MarketPeriod, type MarketRecord } from "../../../lib/marketRecords";
import { shownMarket } from "../../../lib/marketSnapshot";
import { isWatched, toggleWatched } from "../../../lib/opportunityDecisions";
import { useAgency } from "../agency/AgencyProvider";
import { Card, SecondaryButton, StatGrid, StatTile } from "../cards";
import { daysText } from "../listings/listingText";
import { SelectField } from "../personal/fields";
import SlidingTabs from "../SlidingTabs";
import { COLORS, TYPE } from "../theme";
import { DataTable, SourceNote, formatCurrency, type DataTableColumn } from "../ui";

const PERIOD_TABS = MARKET_PERIODS.map((months) => ({ key: String(months), label: `${months} months` }));
const TOO_FEW = "Too few sales";
const percent = (value: number): string => `${value.toLocaleString("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`;
const perSqft = (value: number): string => `${formatCurrency(value)} per sq ft`;
const shown = ({ value }: MarketFigure, format: (value: number) => string): string => (value === null ? TOO_FEW : format(value));
/** Where there are enough sales, what is missing is the figure on them. */
const withReason = (sales: MarketFigure, figure: MarketFigure, format: (value: number) => string, reason: string): string => (figure.value === null && sales.value !== null ? reason : shown(figure, format));

function Median({ label, figure, format, missing }: { label: string; figure: MarketFigure; format: (value: number) => string; missing: string }) {
  const isHidden = figure.value === null;
  return (
    <StatTile label={label} detail={isHidden ? `${sampleText(figure)}${missing}. It takes ${MIN_SAMPLE} to show a median.` : sampleText(figure)}>
      {isHidden ? <span style={{ ...TYPE.subTitle, color: COLORS.inkMuted }}>{TOO_FEW}</span> : shown(figure, format)}
    </StatTile>
  );
}

const COLUMNS: DataTableColumn<AreaFigures>[] = [
  { key: "area", label: "Area", isRowHeader: true, cell: ({ area }) => area },
  { key: "sales", label: "Sales", isNumeric: true, cell: ({ price }) => price.count },
  { key: "price", label: "Median price", isNumeric: true, color: COLORS.ink, cell: ({ price }) => shown(price, formatCurrency) },
  { key: "sqft", label: "Median per sq ft", isNumeric: true, cell: ({ price, pricePerSqft }) => withReason(price, pricePerSqft, formatCurrency, "Too few with a size") },
  { key: "days", label: "Median days on market", isNumeric: true, cell: ({ price, days }) => withReason(price, days, String, "Too few with days") },
];

export default function AreaMedians({ records, today, isSample }: { records: readonly MarketRecord[]; today: string; isSample: boolean }) {
  const areas = useMemo(() => areasOf(records), [records]);
  const { marketChoice, setMarketChoice, watchedAreas, updateWatchedAreas } = useAgency();
  const [hasFailed, setHasFailed] = useState(false);
  const shownNow = shownMarket(records, marketChoice, today);
  const months: MarketPeriod = shownNow?.months ?? 12;
  const all = useMemo(() => areas.map((area) => areaFigures(records, area, months, today)), [areas, records, months, today]);
  const figures = all.find(({ area }) => area === shownNow?.area);
  if (figures === undefined) return null;
  const { saleToList, priceCuts } = listPriceFigures(records, figures.area, months, today);
  const isOn = isWatched(watchedAreas, figures.area);
  const sources = Array.from(new Set(salesIn(records, figures.area, months, today).map(({ source }) => source))).join(", ");
  return (
    <Card title={`Homes sold in ${figures.area}`} titleId="area-medians-title" tag={isSample ? "Sample data" : undefined} action={<SecondaryButton size="md" className="no-print" onClick={() => setHasFailed(!updateWatchedAreas((list) => toggleWatched(list, figures.area)))}>{isOn ? "Stop watching" : "Watch"} {figures.area}</SecondaryButton>}>
      <div className="flex flex-col gap-5">
        {hasFailed && <p role="alert" style={{ ...TYPE.body, color: COLORS.clay }}>This browser refused to keep the change, so nothing was saved.</p>}
        <div className="grid sm:grid-cols-2 gap-x-6 gap-y-4 items-end max-w-2xl">
          <SelectField label="Area" value={figures.area} onChange={(area) => setMarketChoice({ ...marketChoice, area })} options={areas.map((area) => ({ value: area, label: area }))} />
          <SlidingTabs label="Sold in the last" options={PERIOD_TABS} active={String(months)} onChange={(key) => setMarketChoice({ area: figures.area, months: Number(key) as MarketPeriod })} />
        </div>
        <StatGrid label={`Medians for ${figures.area}`} minWidth={240}>
          <Median label="Median sold price" figure={figures.price} format={formatCurrency} missing="" />
          <Median label="Median price per square foot" figure={figures.pricePerSqft} format={perSqft} missing=" with a size" />
          <Median label="Median days on market" figure={figures.days} format={daysText} missing=" with days on market" />
          {/* Only where the files have the columns for them. */}
          {saleToList.value !== null && <Median label="Sold price against list price" figure={saleToList} format={percent} missing="" />}
          {priceCuts.value !== null && <StatTile label="Sold after a price reduction" detail={sampleText(priceCuts)}>{priceCuts.cut} of {priceCuts.count}</StatTile>}
        </StatGrid>
        <SourceNote>{sources === "" ? "" : `Source: ${sources}. `}Medians of the sales in your files, which may not be every sale in the area.</SourceNote>
        {all.length > 1 && <DataTable caption={`Every area, last ${months} months`} mobile="stack" columns={COLUMNS} rows={all} rowKey={({ area }) => area} isRowEmphasised={({ area }) => area === figures.area} />}
      </div>
    </Card>
  );
}
