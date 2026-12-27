"use client";

/**
 * components/dashboard/listings/PricingStrategy.tsx
 *
 * Three list prices the agent sets, each beside what the comparables ask or
 * sold for. The page compares them; it never says which one to take.
 */

import { useState } from "react";
import { PRICE_OPTIONS, PRICE_OPTION_KEYS, type Listing, type PriceOption } from "../../../lib/listings";
import { comparePrice, type PriceAgainstComparables } from "../../../lib/pricingStrategy";
import type { PropertyRecord } from "../../../lib/propertyRecords";
import type { ListingMarket } from "../agency/useListingMarket";
import { Card, SecondaryButton } from "../cards";
import { COLORS, TYPE } from "../theme";
import { formatCurrency } from "../ui";
import { MarketFailed, MarketSource, missingComparables } from "./MarketSource";
import { AmountField, PRICE_RULE } from "./fields";
import { percentAgainst, sqftText } from "./listingText";
import type { PatchListing } from "./useListingDesk";

const MUTED = { ...TYPE.caption, color: COLORS.inkMuted } as const;
const LINE = { ...TYPE.body, color: COLORS.ink } as const;

function Comparison({ result }: { result: PriceAgainstComparables }) {
  const { belowCount, count, medianPrice, versusMedianPercent, pricePerSqft, medianPricePerSqft, versusMedianPerSqftPercent } = result;
  return (
    <ul className="flex flex-col gap-2" style={LINE}>
      <li>{count === 1 ? `The one comparable is ${belowCount === 1 ? "" : "not "}priced below it.` : `${belowCount} of ${count} comparables are priced below it.`}</li>
      <li>{percentAgainst(versusMedianPercent, `the middle comparable price of ${formatCurrency(medianPrice)}`)}.</li>
      {pricePerSqft !== null && (
        <li>
          {formatCurrency(pricePerSqft)} per sq ft
          {medianPricePerSqft !== null && versusMedianPerSqftPercent !== null && `. ${percentAgainst(versusMedianPerSqftPercent, `the comparables' ${formatCurrency(medianPricePerSqft)}`)}`}.
        </li>
      )}
    </ul>
  );
}

interface OptionProps {
  option: PriceOption;
  listing: Listing;
  result: PriceAgainstComparables | null;
  onPatch: PatchListing;
}

function OptionCard({ option, listing, result, onPatch }: OptionProps) {
  const [problem, setProblem] = useState<string | null>(null);
  const price = listing.prices[option];
  const label = PRICE_OPTIONS[option];
  const isListPrice = price !== null && price === listing.listPrice;
  const use = () => {
    if (price === null) setProblem("Enter this price first.");
    else setProblem(onPatch(() => ({ listPrice: price }), `The list price is now ${formatCurrency(price)}.`));
  };
  return (
    <div className="min-w-0 flex flex-col gap-3 p-4" style={{ backgroundColor: COLORS.inset, border: `1px solid ${COLORS.hairline}`, borderRadius: "var(--ws-radius)" }}>
      <AmountField
        label={`${label} ($)`}
        value={price}
        rule={PRICE_RULE}
        onCommit={(next) => {
          setProblem(null);
          return onPatch((current) => ({ prices: { ...current.prices, [option]: next } }), `${label} saved.`);
        }}
      />
      {/* Right under the field: what follows changes height when a price is saved, and this must not move under the pointer. */}
      <div className="no-print">
        <SecondaryButton onClick={use} isBusy={isListPrice}>{isListPrice ? "This is the list price" : "Use as list price"}<span className="sr-only">: {label}</span></SecondaryButton>
        {problem && <p role="alert" className="mt-1.5" style={{ ...TYPE.caption, color: COLORS.clay }}>{problem}</p>}
      </div>
      {result !== null ? <Comparison result={result} /> : price === null && <p style={MUTED}>No price entered.</p>}
    </div>
  );
}

/** Two entered prices the wrong way round, which is nearly always a slip. */
export function isOutOfOrder(prices: Listing["prices"]): boolean {
  const entered = PRICE_OPTION_KEYS.map((key) => prices[key]).filter((price): price is number => price !== null);
  return entered.some((price, index) => index > 0 && price < entered[index - 1]);
}

/** Why the price per square foot is missing, when it is. */
function missingSize(record: PropertyRecord | null, market: ListingMarket): string | null {
  if (record === null || market.comparables.length === 0) return null;
  if (record.livingAreaSqft === null) return `The size of ${record.title} is not known, so there is no price per square foot.${record.status === "own" ? " Open its analysis and enter the living area under Comparables." : ""}`;
  if (market.comparables.every((comp) => comp.sqft === null)) return "None of the comparables has a size, so their price per square foot is not known.";
  const sized = market.comparables.filter((comp) => comp.sqft !== null).length;
  if (sized < market.comparables.length) return `The price per square foot is compared with the comparables whose size is known: ${sized} of ${market.comparables.length}.`;
  return null;
}

interface PricingStrategyProps {
  listing: Listing;
  record: PropertyRecord | null;
  market: ListingMarket;
  onPatch: PatchListing;
}

export default function PricingStrategy({ listing, record, market, onPatch }: PricingStrategyProps) {
  const size = record?.livingAreaSqft ?? null;
  const sizeNote = missingSize(record, market);
  return (
    <Card title="Pricing strategy" titleId="pricing-strategy-title" description={`Three prices you set, each beside the comparables${size === null ? "" : ` for this ${sqftText(size)} property`}. The middle comparable price has half of the comparables above it and half below.`}>
      <div className="flex flex-col gap-4">
        <div className="grid gap-4 md:grid-cols-3">
          {PRICE_OPTION_KEYS.map((option) => <OptionCard key={option} option={option} listing={listing} result={comparePrice(listing.prices[option], size, market.comparables)} onPatch={onPatch} />)}
        </div>
        {isOutOfOrder(listing.prices) && <p role="status" style={{ ...TYPE.body, color: COLORS.ochre }}>The prices are not in order from lower to higher. Check them.</p>}
        {market.hasFailed && <MarketFailed />}
        {market.isLoading && <p role="status" style={LINE}>Loading comparables.</p>}
        {market.comparables.length === 0 && !market.isLoading && !market.hasFailed && <p style={LINE}>{missingComparables(record)}</p>}
        {sizeNote && <p style={MUTED}>{sizeNote}</p>}
        <MarketSource market={market} />
        <p style={MUTED}>A comparison with other properties, not an appraisal.</p>
      </div>
    </Card>
  );
}
