"use client";

/** components/dashboard/market/marketFields.tsx: the area, kind of home and period that the market map and Competitors are narrowed by, and what the files behind them hold. */

import { CURRENT_DAYS } from "../../../lib/marketOffices";
import type { Coverage } from "../../../lib/marketMap";
import { MARKET_PERIODS, type MarketPeriod } from "../../../lib/marketRecords";
import { PROPERTY_TYPES, PROPERTY_TYPE_KEYS, asPropertyType, type PropertyType } from "../../../lib/propertyTypes";
import { Card, StatGrid, StatTile } from "../cards";
import { dayText } from "../listings/listingText";
import { SelectField } from "../personal/fields";
import ProvenanceTag from "../ProvenanceTag";
import { COLORS, TYPE } from "../theme";

const TYPE_OPTIONS = PROPERTY_TYPE_KEYS.map((value) => ({ value, label: PROPERTY_TYPES[value] }));
const PERIOD_OPTIONS = MARKET_PERIODS.map((months) => ({ value: String(months), label: `Last ${months} months` }));

export function TypeField({ type, onChange }: { type: PropertyType | null; onChange: (type: PropertyType | null) => void }) {
  return <SelectField label="Property type" value={type ?? ""} onChange={(value) => onChange(asPropertyType(value))} options={TYPE_OPTIONS} emptyLabel="All types" />;
}

export function PeriodField({ months, onChange }: { months: MarketPeriod; onChange: (months: MarketPeriod) => void }) {
  return <SelectField label="Sold in" value={String(months)} onChange={(value) => onChange(Number(value) as MarketPeriod)} options={PERIOD_OPTIONS} />;
}

const ofAll = (count: number, all: number): string => `${count.toLocaleString("en-US")} of ${all.toLocaleString("en-US")}`;

/** What the files have and lack: nobody should read them as the whole market. */
export function CoverageCard({ coverage, isSample }: { coverage: Coverage; isSample: boolean }) {
  const { records, withPlace, withOffice, withType, stale, newest, oldestSale, newestSale, sources } = coverage;
  return (
    <Card title="Data behind this page" titleId="coverage-title" tag={isSample ? "Sample data" : undefined}>
      <div className="flex flex-col gap-4">
        <StatGrid label="What your files hold" minWidth={190}>
          <StatTile label="Newest file" detail={sources.join(", ") || "Source not named"}>{newest === null ? "None" : dayText(newest)}</StatTile>
          <StatTile label="With coordinates" detail="Homes that can be placed on the map">{ofAll(withPlace, records)}</StatTile>
          <StatTile label="With a listing office" detail="Needed for shares and competitors">{ofAll(withOffice, records)}</StatTile>
          <StatTile label="With a property type" detail="Needed for the type filter">{ofAll(withType, records)}</StatTile>
        </StatGrid>
        <ul className="flex flex-col gap-1.5" style={{ ...TYPE.body, color: COLORS.ink }}>
          <li><ProvenanceTag kind="synced" label="From your files" className="mr-2" />Prices, dates, offices and days on market, as the file has them{oldestSale === null || newestSale === null ? "." : `. Sales from ${dayText(oldestSale)} to ${dayText(newestSale)}.`}</li>
          <li><ProvenanceTag kind="estimate" label="Worked out" className="mr-2" />Medians, shares, trends and counts, from the homes in your files. They may not be every home in the area.</li>
          {stale > 0 && <li>{stale.toLocaleString("en-US")} {stale === 1 ? "home" : "homes"} for sale {stale === 1 ? "is" : "are"} in no file from the last {CURRENT_DAYS} days and left out.</li>}
        </ul>
      </div>
    </Card>
  );
}
