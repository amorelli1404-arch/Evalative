"use client";

/**
 * components/dashboard/valuations/PricesStep.tsx
 *
 * Step five: three list prices the agent chooses, each beside the value
 * range, and which of them they recommend. The page compares them and never
 * says which one to take.
 */

import { useId, useState } from "react";
import { PRICE_OPTIONS, PRICE_OPTION_KEYS } from "../../../lib/listings";
import { comparePrice, type PriceAgainstComparables } from "../../../lib/pricingStrategy";
import { MAX_PRICE_NOTE_LENGTH, type Valuation, type ValuationStep } from "../../../lib/valuations";
import { asPricingComparables, placeInRange, usedAsking, usedSales, valueRange, type ValueRange } from "../../../lib/valuationRange";
import { Card } from "../cards";
import { AmountField, PRICE_RULE } from "../listings/fields";
import { percentAgainst } from "../listings/listingText";
import { isOutOfOrder } from "../listings/PricingStrategy";
import { COLORS, TYPE } from "../theme";
import { SourceNote, formatCurrency } from "../ui";
import ClientText from "./ClientText";
import RangeChart from "./RangeChart";
import { NoRange } from "./RangeStep";
import StartPrices from "./StartPrices";
import type { PatchValuation } from "./useValuationDesk";

const BODY = { ...TYPE.body, color: COLORS.ink } as const;

function Against({ price, range, result }: { price: number; range: ValueRange; result: PriceAgainstComparables | null }) {
  return (
    <ul className="flex flex-col gap-2" style={BODY}>
      <li style={{ fontWeight: 600 }}>{placeInRange(price, range)}.</li>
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

/** How many of the homes for sale in the valuation ask less. The number alone: what it does to a sale is not said. */
function AskingLess({ price, homes }: { price: number; homes: ReturnType<typeof asPricingComparables> }) {
  const result = comparePrice(price, null, homes);
  if (result === null) return null;
  return <p style={BODY}>{result.belowCount} of {result.count} {result.count === 1 ? "home" : "homes"} for sale in this valuation {result.belowCount === 1 ? "asks" : "ask"} less.</p>;
}

/** Which price the agent recommends. Nothing is chosen for them. */
function Recommendation({ valuation, onPatch }: { valuation: Valuation; onPatch: PatchValuation }) {
  const [problem, setProblem] = useState<string | null>(null);
  const name = useId();
  return (
    <Card title="The list price you recommend" titleId="recommended-price-title" description="Page one of your client's presentation shows this price.">
      <fieldset>
        <legend className="sr-only">The list price you recommend</legend>
        <div className="flex flex-wrap gap-3">
          {PRICE_OPTION_KEYS.map((key) => {
            const price = valuation.prices[key];
            const isOn = valuation.recommended === key;
            if (price === null) return null;
            return (
              <label key={key} className="ws-quick inline-flex min-h-[44px] cursor-pointer items-center gap-3 px-4 py-2" style={{ ...TYPE.body, fontWeight: isOn ? 600 : 400, color: COLORS.ink, border: `1px solid ${isOn ? COLORS.accent : COLORS.inkFaint}`, backgroundColor: isOn ? COLORS.accentSoft : undefined, borderRadius: "var(--ws-radius)" }}>
                <input type="radio" name={name} checked={isOn} onChange={() => setProblem(onPatch(() => ({ recommended: key }), `${PRICE_OPTIONS[key]} recommended.`))} style={{ width: 18, height: 18, accentColor: COLORS.accent }} />
                {PRICE_OPTIONS[key]}, {formatCurrency(price)}
              </label>
            );
          })}
        </div>
      </fieldset>
      {problem && <p role="alert" className="mt-2" style={{ ...TYPE.body, color: COLORS.clay }}>{problem}</p>}
    </Card>
  );
}

export default function PricesStep({ valuation, onPatch, onOpen }: { valuation: Valuation; onPatch: PatchValuation; onOpen: (step: ValuationStep) => void }) {
  const { prices, property } = valuation;
  const found = valueRange(valuation);
  const range = found.status === "ok" ? found.range : null;
  const sales = asPricingComparables(usedSales(valuation));
  const asking = asPricingComparables(usedAsking(valuation));
  const rows = PRICE_OPTION_KEYS.flatMap((key) => { const price = prices[key]; return price === null ? [] : [{ id: key, label: PRICE_OPTIONS[key], value: price }]; });
  return (
    <div className="flex flex-col gap-5">
      {range === null && <NoRange valuation={valuation} onOpen={onOpen} />}
      <Card title="Three list prices" titleId="three-prices-title" description="You choose all three. Each is set beside the sales at their adjusted prices.">
        <div className="flex flex-col gap-4">
          {range !== null && <StartPrices valuation={valuation} range={range} onPatch={onPatch} />}
          <div className="grid gap-4 md:grid-cols-3">
            {PRICE_OPTION_KEYS.map((key) => {
              const price = prices[key];
              return (
                <div key={key} className="min-w-0 flex flex-col gap-3 p-4" style={{ backgroundColor: COLORS.inset, border: `1px solid ${COLORS.hairline}`, borderRadius: "var(--ws-radius)" }}>
                  <AmountField label={`${PRICE_OPTIONS[key]} ($)`} value={price} rule={PRICE_RULE} onCommit={(next) => onPatch((current) => ({ prices: { ...current.prices, [key]: next } }), `${PRICE_OPTIONS[key]} saved.`)} />
                  {price === null ? <p style={{ ...TYPE.body, color: COLORS.inkMuted }}>No price entered.</p> : range !== null && <Against price={price} range={range} result={comparePrice(price, property.sqft, sales)} />}
                  {price !== null && <AskingLess price={price} homes={asking} />}
                  {price !== null && (
                    <ClientText
                      label={`Why the ${PRICE_OPTIONS[key].toLowerCase()}? (optional)`} value={valuation.priceNotes?.[key] ?? ""} maxLength={MAX_PRICE_NOTE_LENGTH} rows={3} isOneLine
                      onSave={(note) => onPatch((current) => ({ priceNotes: { ...current.priceNotes, [key]: note } }), note === "" ? "Reason taken out." : `Reason for the ${PRICE_OPTIONS[key].toLowerCase()} saved.`)}
                    />
                  )}
                </div>
              );
            })}
          </div>
          {rows.length > 0 && <p className="max-w-3xl" style={{ ...TYPE.body, color: COLORS.inkMuted }}>Your reasons are printed in the presentation.{asking.length === 0 && " No homes for sale are in this valuation. Add some in the comparables step to see how many ask less."}</p>}
          {isOutOfOrder(prices) && <p role="status" style={{ ...TYPE.body, color: COLORS.ochre }}>The prices are not in order from lower to higher. Check them.</p>}
        </div>
      </Card>
      {rows.length > 0 && <Recommendation valuation={valuation} onPatch={onPatch} />}
      {range !== null && rows.length > 0 && (
        <Card title="Beside the value range" titleId="prices-chart-title">
          <RangeChart range={range} rows={rows} label="The list prices against the value range" dotLabel="List price" />
        </Card>
      )}
      <SourceNote>A comparison with the sales you entered, not an appraisal and not a forecast of the sale price.</SourceNote>
    </div>
  );
}
