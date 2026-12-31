"use client";

/**
 * components/dashboard/market/CompetitorsView.tsx
 *
 * Market -> Competitors: the listing offices of one area side by side, from
 * the agency's files (lib/marketOffices.ts): homes for sale, prices, price
 * reductions, sales, days on market and shares, then what the newest file
 * changed and the latest sales, each with its office.
 */

import { useMemo, useState } from "react";
import { localDay } from "../../../lib/followUps";
import { marketChanges } from "../../../lib/marketChanges";
import { coverageOf, filtered } from "../../../lib/marketMap";
import { MIN_SHARE_SALES, areaOffices, shareChange, shareOf, forSaleNow, type OfficeFigure, type OfficeRow } from "../../../lib/marketOffices";
import { MIN_SAMPLE, OFF_STATUSES, areasOf, salesIn, type MarketPeriod, type MarketRecord } from "../../../lib/marketRecords";
import { shownMarket } from "../../../lib/marketSnapshot";
import type { PropertyType } from "../../../lib/propertyTypes";
import { useAgency } from "../agency/AgencyProvider";
import WaitingForAccount from "../agency/WaitingForAccount";
import { Card, SecondaryButton, StatGrid, StatTile } from "../cards";
import { dayText } from "../listings/listingText";
import { SelectField } from "../personal/fields";
import type { PanelProps } from "../PremiumDashboard";
import { DemoNotice, EmptyState } from "../states";
import { COLORS, TYPE } from "../theme";
import { DataTable, Disclosure, PrimaryButton, SectionHeader, SourceNote, formatCurrency, type DataTableColumn } from "../ui";
import { CoverageCard, PeriodField, TypeField } from "./marketFields";
import OwnOfficeFields from "./OwnOfficeFields";
import { useOwnOffices } from "./useOwnOffices";

const RECENT_SALES = 10;
const CHANGES_SHOWN = 20;
const percent = (value: number | null): string => (value === null ? "Too few" : `${Math.round(value)}%`);
const median = ({ value, count }: OfficeFigure, format: (value: number) => string): string => (value === null ? (count === 0 ? "None" : `Too few (${count})`) : format(value));

const OFFICE: DataTableColumn<OfficeRow> = { key: "office", label: "Listing office", isRowHeader: true, minWidth: 190, sortValue: ({ office }) => office, cell: ({ office, isOurs }) => <>{office}{isOurs && <strong style={{ fontWeight: 600, color: COLORS.moss }}> (yours)</strong>}</> };
const LISTING_COLUMNS: DataTableColumn<OfficeRow>[] = [
  OFFICE,
  { key: "forSale", label: "For sale now", isNumeric: true, color: COLORS.ink, sortValue: ({ forSale }) => forSale, sortFirstDirection: "descending", cell: ({ forSale }) => forSale },
  { key: "share", label: "Part of the homes for sale", isNumeric: true, sortValue: ({ forSaleShare }) => forSaleShare, sortFirstDirection: "descending", cell: ({ forSaleShare }) => percent(forSaleShare) },
  { key: "asking", label: "Median asking price", isNumeric: true, sortValue: ({ asking }) => asking.value, cell: ({ asking }) => median(asking, formatCurrency) },
  { key: "sqft", label: "Asking per sq ft", isNumeric: true, sortValue: ({ askingPerSqft }) => askingPerSqft.value, cell: ({ askingPerSqft }) => median(askingPerSqft, formatCurrency) },
  { key: "reduced", label: "With a lower price", isNumeric: true, sortValue: ({ reduced }) => reduced, sortFirstDirection: "descending", cell: ({ reduced, forSale }) => (forSale === 0 ? "None" : `${reduced} of ${forSale}`) },
];
const saleColumns = (hasTrend: boolean): DataTableColumn<OfficeRow>[] => [
  OFFICE,
  { key: "sales", label: "Sales", isNumeric: true, color: COLORS.ink, sortValue: ({ sales }) => sales, sortFirstDirection: "descending", cell: ({ sales, salesBefore }) => `${sales} (${salesBefore} before)` },
  { key: "share", label: "Market share", isNumeric: true, sortValue: ({ salesShare }) => salesShare, sortFirstDirection: "descending", cell: ({ salesShare }) => percent(salesShare) },
  { key: "before", label: "Share before", isNumeric: true, cell: ({ salesShareBefore }) => (hasTrend ? percent(salesShareBefore) : "Too few") },
  { key: "price", label: "Median sold price", isNumeric: true, sortValue: ({ soldPrice }) => soldPrice.value, cell: ({ soldPrice }) => median(soldPrice, formatCurrency) },
  { key: "days", label: "Median days on market", isNumeric: true, sortValue: ({ days }) => days.value, cell: ({ days }) => median(days, String) },
];

interface Change { record: MarketRecord; what: string }
const HOME_CELLS = { office: ({ office }: MarketRecord): string => office ?? "Not in the file" };
const CHANGE_COLUMNS: DataTableColumn<Change>[] = [
  { key: "address", label: "Home", isRowHeader: true, minWidth: 170, cell: ({ record }) => record.address },
  { key: "what", label: "What changed", minWidth: 180, cell: ({ what }) => what },
  { key: "price", label: "Price", isNumeric: true, color: COLORS.ink, cell: ({ record }) => formatCurrency(record.price) },
  { key: "office", label: "Listing office", cell: ({ record }) => HOME_CELLS.office(record) },
];
const SALE_COLUMNS: DataTableColumn<MarketRecord>[] = [
  { key: "address", label: "Home", isRowHeader: true, minWidth: 170, cell: ({ address }) => address },
  { key: "sold", label: "Sold on", cell: ({ soldOn }) => dayText(soldOn ?? "") },
  { key: "price", label: "Sold for", isNumeric: true, color: COLORS.ink, cell: ({ price }) => formatCurrency(price) },
  { key: "days", label: "Days on market", isNumeric: true, cell: ({ daysOnMarket }) => daysOnMarket ?? "Not given" },
  { key: "office", label: "Listing office", cell: HOME_CELLS.office },
];

/** What the newest file brought for this area. Null when there is no file before it. */
function changesIn(records: readonly MarketRecord[], everything: readonly MarketRecord[], area: string, today: string): { rows: Change[]; importedOn: string } | null {
  const isFirst = new Set(everything.map(({ importId }) => importId)).size < 2 && !everything.some(({ previousPrice }) => previousPrice !== undefined);
  const newest = marketChanges(everything, [area], today);
  if (isFirst || newest === null) return null;
  const isShown = new Set(records.map(({ id }) => id));
  const rows: Change[] = [
    ...newest.priceChanges.map((record) => ({ record, what: `${record.price < record.previousPrice ? "Price lowered" : "Price raised"} from ${formatCurrency(record.previousPrice)}` })),
    ...newest.listings.map((record) => ({ record, what: "New in this file, for sale" })),
    ...newest.ended.map((record) => ({ record, what: `${record.offStatus === undefined ? "Ended" : OFF_STATUSES[record.offStatus]}${record.offOn === undefined ? "" : ` ${dayText(record.offOn)}`}` })),
  ];
  return { rows: rows.filter(({ record }) => isShown.has(record.id)), importedOn: newest.file.importedOn };
}

export default function CompetitorsView({ onNavigate }: PanelProps) {
  const { isReady, isSample, marketRecords, marketChoice, setMarketChoice } = useAgency();
  const { offices, own, ownership } = useOwnOffices();
  const [type, setType] = useState<PropertyType | null>(null);
  const today = localDay(new Date());
  const areas = useMemo(() => areasOf(marketRecords), [marketRecords]);
  const market = shownMarket(marketRecords, marketChoice, today);
  const area = market?.area ?? null;
  const months: MarketPeriod = market?.months ?? 6;
  const here = useMemo(() => (area === null ? [] : filtered(marketRecords, { area, type })), [marketRecords, area, type]);
  const table = useMemo(() => (area === null ? null : areaOffices(here, area, months, today, own)), [here, area, months, today, own]);
  const coverage = useMemo(() => coverageOf(here, today), [here, today]);

  if (!isReady) return <WaitingForAccount what="market records" />;
  const header = <SectionHeader level="view" className="" title="Competitors" description="Who lists and sells in each area, from the listing office in your files." action={area === null ? undefined : <SecondaryButton size="md" onClick={() => onNavigate("market_map")}>Open the map</SecondaryButton>} />;
  if (area === null || table === null || offices.length === 0) {
    return (
      <div className="flex flex-col gap-5">
        {header}
        <EmptyState title={area === null ? "No market records yet" : "Your files name no listing office"} action={<PrimaryButton onClick={() => onNavigate("market_records")}>Go to market records</PrimaryButton>}>
          {area === null ? "Import homes from your MLS with the listing office in the file. You then see every office in an area side by side." : "Export the listing office (often “List Office Name”) with your homes and import the file. For sales you have already, remove their file first and import the new one."}
        </EmptyState>
      </div>
    );
  }
  const sales = salesIn(here, area, months, today);
  const [listed, sold] = [shareOf(forSaleNow(here, today), ownership), shareOf(sales, ownership)];
  const moved = shareChange(here, area, months, ownership);
  const changes = changesIn(here, marketRecords, area, today);
  const latest = [...sales].sort((a, b) => (b.soldOn ?? "").localeCompare(a.soldOn ?? "")).slice(0, RECENT_SALES);
  const { rows, forSaleKnown, forSaleTotal, salesKnown, salesTotal, hasTrend, sources, importedOn } = table;
  const shareDetail = (known: number, total: number, ours: number): string => (ownership.isKnown ? `${ours} of ${known} with a known office${known < total ? `; ${total - known} name none` : ""}` : "Choose your office below");
  const unknown = <span style={{ ...TYPE.subTitle, color: COLORS.inkMuted }}>{ownership.isKnown ? "Too few" : "Not known"}</span>;
  const source = <SourceNote>Source: {sources.join(", ") || "not named"}{importedOn === null ? "" : `, newest file ${dayText(importedOn)}`}. Counts are of the homes in your files. Medians and shares are worked out from them, and take {MIN_SAMPLE} homes.</SourceNote>;

  return (
    <div className="flex flex-col gap-5">
      {header}
      {isSample && <DemoNotice>These offices and homes are made up. Your own records replace all sample data.</DemoNotice>}
      <Card>
        <div className="flex flex-col gap-5">
          <div className="grid gap-x-5 gap-y-4 sm:grid-cols-3">
            <SelectField label="Area" value={area} onChange={(next) => setMarketChoice({ ...marketChoice, area: next })} options={areas.map((name) => ({ value: name, label: name }))} />
            <TypeField type={type} onChange={setType} />
            <PeriodField months={months} onChange={(next) => setMarketChoice({ area, months: next })} />
          </div>
          <StatGrid label={`${area} at a glance`} minWidth={200}>
            <StatTile label="Offices with listings or sales">{rows.length}</StatTile>
            <StatTile label="Your part of homes for sale" detail={shareDetail(listed.known, listed.total, listed.ours)}>{listed.percent === null ? unknown : percent(listed.percent)}</StatTile>
            <StatTile label="Your market share" detail={shareDetail(sold.known, sold.total, sold.ours)}>{sold.percent === null ? unknown : percent(sold.percent)}</StatTile>
            <StatTile label="Share against before" tone={moved === null || Math.round(moved.points) === 0 ? "neutral" : moved.points > 0 ? "positive" : "negative"} detail={moved === null ? `It takes ${MIN_SHARE_SALES} sales with an office in both periods` : `${months} months to ${dayText(moved.to)}: ${percent(moved.now.percent)}, before: ${percent(moved.before.percent)}`}>
              {moved === null ? unknown : `${moved.points > 0 ? "+" : ""}${Math.round(moved.points)} points`}
            </StatTile>
          </StatGrid>
          <Disclosure key={String(own.length === 0)} summary={own.length === 0 ? "Choose your office" : `Your office: ${own.join(", ")}`} isOpenAtFirst={own.length === 0}><OwnOfficeFields offices={offices} own={own} /></Disclosure>
        </div>
      </Card>
      <Card title={`Homes for sale in ${area}`} titleId="office-listings-title" tag={isSample ? "Sample data" : undefined} description={`${forSaleKnown} of ${forSaleTotal} homes for sale name their listing office.`}>
        <DataTable caption={`Homes for sale in ${area} by listing office`} mobile="stack" isLong columns={LISTING_COLUMNS} rows={rows.filter(({ forSale }) => forSale > 0)} rowKey={({ key }) => key} isRowEmphasised={({ isOurs }) => isOurs} />
        {source}
      </Card>
      <Card title={`Homes sold in ${area}`} titleId="office-sales-title" tag={isSample ? "Sample data" : undefined} description={`Last ${months} months against the ${months} before. ${salesKnown} of ${salesTotal} sales name their listing office. The buyer's office is not counted.`}>
        <DataTable caption={`Homes sold in ${area} by listing office`} mobile="stack" isLong columns={saleColumns(hasTrend)} rows={rows.filter(({ sales: count, salesBefore }) => count + salesBefore > 0)} rowKey={({ key }) => key} isRowEmphasised={({ isOurs }) => isOurs} />
        {source}
      </Card>
      <Card title="Listing changes in your newest file" titleId="office-changes-title" tag={isSample ? "Sample data" : undefined} description={changes === null ? undefined : `Imported ${dayText(changes.importedOn)}, compared with the files before it.`}>
        {changes === null ? <p style={{ ...TYPE.body, color: COLORS.inkMuted }}>This is your first file. After the next import, new listings, price changes and ended listings appear here.</p>
          : changes.rows.length === 0 ? <p style={{ ...TYPE.body, color: COLORS.inkMuted }}>Nothing changed in {area}.</p>
          : <DataTable caption={`Listing changes in ${area}`} mobile="stack" columns={CHANGE_COLUMNS} rows={changes.rows.slice(0, CHANGES_SHOWN)} rowKey={({ record }) => record.id} />}
        {changes !== null && changes.rows.length > CHANGES_SHOWN && <SourceNote>The first {CHANGES_SHOWN} of {changes.rows.length.toLocaleString("en-US")}. The rest are under Your market records.</SourceNote>}
      </Card>
      {latest.length > 0 && <Card title={`Latest sales in ${area}`} titleId="latest-sales-title" tag={isSample ? "Sample data" : undefined}><DataTable caption={`Latest sales in ${area}`} mobile="stack" columns={SALE_COLUMNS} rows={latest} rowKey={({ id }) => id} /></Card>}
      <CoverageCard coverage={coverage} isSample={isSample} />
    </div>
  );
}
