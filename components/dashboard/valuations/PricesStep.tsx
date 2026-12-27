"use client";

/**
 * components/dashboard/valuations/PricesStep.tsx
 *
 * Step five: three list prices the agent chooses, each beside the value
 * range. The page compares them and never says which one to take.
 */

import { PRICE_OPTIONS, PRICE_OPTION_KEYS } from "../../../lib/listings";
import { comparePrice, type PriceAgainstComparables } from "../../../lib/pricingStrategy";
import type { Valuation, ValuationStep } from "../../../lib/valuations";
import { asPricingComparables, usedSales, valueRange, type ValueRange } from "../../../lib/valuationRange";
import { Card } from "../cards";
import { AmountField, PRICE_RULE } from "../listings/fields";
import { percentAgainst } from "../listings/listingText";
import { isOutOfOrder } from "../listings/PricingStrategy";
import { COLORS, TYPE } from "../theme";
import { SourceNote, formatCurrency } from "../ui";
import RangeChart from "./RangeChart";
import { NoRange } from "./RangeStep";
import type { PatchValuation } from "./useValuationDesk";

const BODY = { ...TYPE.body, color: COLORS.ink } as const;

function place(price: number, { low, high }: ValueRange): string {
  if (price > high) return `${formatCurrency(price - high)} above the highest adjusted sale`;
  if (price < low) return `${formatCurrency(low - price)} below the lowest adjusted sale`;
  return "Inside the value range";
}

function Against({ price, range, result }: { price: number; range: ValueRange; result: PriceAgainstComparables | null }) {
  return (
    <ul className="flex flex-col gap-2" style={BODY}>
      <li style={{ fontWeight: 600 }}>{place(price, range)}.</li>
      <li>{percentAgainst(((price - range.midpoint) / range.midpoint) * 100, `the midpoint of ${formatCurrency(range.midpoint)}`)}.</li>
      {result !== null && <li>{result.belowCount} of {result.count} adjusted sales are below it.</li>}
      {result?.pricePerSqft != null && (
        <li>
          {formatCurrency(result.pricePerSqft)} per sq ft
          {result.medianPricePerSqft !== null && `. The sales' median is ${formatCurrency(result.medianPricePerSqft)}`}.
        </li>
      )}
    </ul>
  );
}

export default function PricesStep({ valuation, onPatch, onOpen }: { valuation: Valuation; onPatch: PatchValuation; onOpen: (step: ValuationStep) => void }) {
  const { prices, property } = valuation;
  const found = valueRange(valuation);
  const range = found.status === "ok" ? found.range : null;
  const sales = asPricingComparables(usedSales(valuation));
  const rows = PRICE_OPTION_KEYS.flatMap((key) => { const price = prices[key]; return price === null ? [] : [{ id: key, label: PRICE_OPTIONS[key], value: price }]; });
  return (
    <div className="flex flex-col gap-5">
      {range === null && <NoRange valuation={valuation} onOpen={onOpen} />}
      <Card title="Three list prices" titleId="three-prices-title" description="You choose all three. Each is set beside the sales at their adjusted prices.">
        <div className="flex flex-col gap-4">
          <div className="grid gap-4 md:grid-cols-3">
            {PRICE_OPTION_KEYS.map((key) => {
              const price = prices[key];
              return (
                <div key={key} className="min-w-0 flex flex-col gap-3 p-4" style={{ backgroundColor: COLORS.inset, border: `1px solid ${COLORS.hairline}`, borderRadius: "var(--ws-radius)" }}>
                  <AmountField label={`${PRICE_OPTIONS[key]} ($)`} value={price} rule={PRICE_RULE} onCommit={(next) => onPatch((current) => ({ prices: { ...current.prices, [key]: next } }), `${PRICE_OPTIONS[key]} saved.`)} />
                  {price === null ? <p style={{ ...TYPE.body, color: COLORS.inkMuted }}>No price entered.</p> : range !== null && <Against price={price} range={range} result={comparePrice(price, property.sqft, sales)} />}
                </div>
              );
            })}
          </div>
          {isOutOfOrder(prices) && <p role="status" style={{ ...TYPE.body, color: COLORS.ochre }}>The prices are not in order from lower to higher. Check them.</p>}
        </div>
      </Card>
      {range !== null && rows.length > 0 && (
        <Card title="Beside the value range" titleId="prices-chart-title">
          <RangeChart range={range} rows={rows} label="The list prices against the value range" dotLabel="List price" />
        </Card>
      )}
      <SourceNote>A comparison with the sales you entered, not an appraisal and not a forecast of the sale price.</SourceNote>
    </div>
  );
}
