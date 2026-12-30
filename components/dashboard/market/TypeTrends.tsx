"use client";

/** components/dashboard/market/TypeTrends.tsx: how each kind of home sold in a period against the same number of months before, from the agency's files. */

import { useMemo } from "react";
import { MIN_SAMPLE, areaKey, areasOf, type MarketFigure, type MarketPeriod, type MarketRecord } from "../../../lib/marketRecords";
import { marketSnapshot, shownMarket, type MarketSnapshot } from "../../../lib/marketSnapshot";
import { PROPERTY_TYPES, PROPERTY_TYPE_KEYS, type PropertyType } from "../../../lib/propertyTypes";
import { Card } from "../cards";
import { COLORS } from "../theme";
import { DataTable, SourceNote, formatCurrency, type DataTableColumn } from "../ui";

interface Row { type: PropertyType; shown: MarketSnapshot }

const orTooFew = ({ value }: MarketFigure, format: (value: number) => string): string => (value === null ? "Too few" : format(value));
const signed = (percent: number | null): string => (percent === null ? "Too few" : `${percent > 0 ? "+" : ""}${percent.toFixed(1)}%`);

const COLUMNS: DataTableColumn<Row>[] = [
  { key: "type", label: "Property type", isRowHeader: true, cell: ({ type }) => PROPERTY_TYPES[type] },
  { key: "sales", label: "Sales", isNumeric: true, cell: ({ shown }) => `${shown.sales.now} (${shown.sales.before} before)` },
  { key: "price", label: "Median price", isNumeric: true, color: COLORS.ink, cell: ({ shown }) => orTooFew(shown.price.now, formatCurrency) },
  { key: "change", label: "Against before", isNumeric: true, cell: ({ shown }) => signed(shown.price.percent) },
  { key: "sqft", label: "Median per sq ft", isNumeric: true, cell: ({ shown }) => orTooFew(shown.pricePerSqft.now, formatCurrency) },
  { key: "days", label: "Median days on market", isNumeric: true, cell: ({ shown }) => orTooFew(shown.days.now, String) },
];

interface TypeTrendsProps {
  records: readonly MarketRecord[];
  /** Null shows the area with the most sales. */
  area: string | null;
  months: MarketPeriod;
  today: string;
  isSample: boolean;
}

export default function TypeTrends({ records, area, months, today, isSample }: TypeTrendsProps) {
  const shownArea = area ?? shownMarket(records, { area: null, months }, today)?.area ?? null;
  const rows = useMemo(() => {
    if (shownArea === null) return [];
    const here = records.filter((record) => areaKey(record.area) === areaKey(shownArea));
    return PROPERTY_TYPE_KEYS.map((type): Row => ({ type, shown: marketSnapshot(here.filter(({ propertyType }) => propertyType === type), shownArea, months, today) })).filter(({ shown }) => shown.sales.now + shown.sales.before > 0);
  }, [records, shownArea, months, today]);
  if (shownArea === null || rows.length === 0) return null;
  const isOneOfMany = area === null && areasOf(records).length > 1;
  return (
    <Card title={`Trends by property type in ${shownArea}`} titleId="type-trends-title" tag={isSample ? "Sample data" : undefined} description={`Homes sold in the last ${months} months against the ${months} months before.${isOneOfMany ? " This is the area with the most sales. Choose another above." : ""}`}>
      <DataTable caption={`Trends by property type in ${shownArea}`} mobile="stack" columns={COLUMNS} rows={rows} rowKey={({ type }) => type} />
      <SourceNote>Worked out from the sales in your files that name a property type. A median takes {MIN_SAMPLE} sales. Different homes sold in each period, so a change is not one home&apos;s change in value.</SourceNote>
    </Card>
  );
}
