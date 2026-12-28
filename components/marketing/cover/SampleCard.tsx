"use client";

import { useRef, useState, type ComponentType, type CSSProperties } from "react";
import type { NumberFlowProps } from "@number-flow/react";
import { SAMPLE_PRICES, SAMPLE_RANGE, SAMPLE_VALUATION, type SamplePrice, type SamplePriceKey } from "../../../lib/marketingValuation";

/**
 * components/marketing/cover/SampleCard.tsx
 *
 * The cover's one glass card: the sample valuation of 18 Sample Lane. Three
 * tabs set the list price, and the card shows where that price stands beside
 * the value range. Every figure comes from lib/marketingValuation.ts, which
 * runs the dashboard's own formulas.
 *
 * The price rolls to its new value with NumberFlow (MIT). It is loaded when
 * someone comes near the card; until then, and for screen readers, it is text.
 */

type Flow = ComponentType<NumberFlowProps>;

const FIRST_PRICE: SamplePriceKey = "middle";
/** Free room at both ends of the drawn bar, as a share of what it shows. */
const BAR_MARGIN = 0.1;

const amounts = [SAMPLE_RANGE.low, SAMPLE_RANGE.high, ...SAMPLE_PRICES.map(({ amount }) => amount)];
const lowest = Math.min(...amounts);
const highest = Math.max(...amounts);
const margin = (highest - lowest) * BAR_MARGIN;
/** Where an amount stands on the bar, "42.5%". */
const at = (amount: number): string => `${(((amount - lowest + margin) / (highest - lowest + 2 * margin)) * 100).toFixed(2)}%`;
const RANGE_STYLE = { "--low": at(SAMPLE_RANGE.low), "--mid": at(SAMPLE_RANGE.midpoint), "--high": at(SAMPLE_RANGE.high) } as CSSProperties;

/** Screen readers get the sr-only text, which stays put when the rolling digits arrive (it sits in a live region). */
function Price({ price, flow: NumberFlow }: { price: SamplePrice; flow: Flow | null }) {
  return (
    <p className="cover-card__price">
      <span className="sr-only">{`${price.label}: ${price.price}`}</span>
      {NumberFlow ? <NumberFlow aria-hidden="true" value={price.amount} prefix="$" locales="en-US" /> : <span aria-hidden="true">{price.price}</span>}
    </p>
  );
}

/** The value range with its midpoint, and the chosen price beside it. The text says the same. */
function RangeBar({ amount }: { amount: number }) {
  return (
    <div aria-hidden="true" className="cover-card__bar" style={RANGE_STYLE}>
      <span className="cover-card__range" />
      <span className="cover-card__mid" />
      <span className="cover-card__mark" style={{ left: at(amount) }} />
    </div>
  );
}

function Tabs({ chosen, onChoose }: { chosen: SamplePriceKey; onChoose: (key: SamplePriceKey) => void }) {
  return (
    <fieldset className="cover-card__tabs">
      <legend className="sr-only">Pick a list price</legend>
      {SAMPLE_PRICES.map(({ key, label }) => (
        <label key={key} htmlFor={`cover-price-${key}`}>
          <input id={`cover-price-${key}`} type="radio" name="cover-price" value={key} checked={chosen === key} onChange={() => onChoose(key)} className="sr-only" />
          <span>{label}</span>
        </label>
      ))}
    </fieldset>
  );
}

export default function SampleCard() {
  const [chosen, setChosen] = useState<SamplePriceKey>(FIRST_PRICE);
  const [flow, setFlow] = useState<Flow | null>(null);
  const price = SAMPLE_PRICES.find(({ key }) => key === chosen) ?? SAMPLE_PRICES[0];

  // The rolling digits come when someone comes near the card, not into the first scroll.
  const near = useRef(false);
  const fetchFlow = () => {
    if (near.current) return;
    near.current = true;
    import("@number-flow/react").then((m) => setFlow(() => m.default as Flow)).catch(() => {
      near.current = false; // plain text stays, until the next time
    });
  };
  const choose = (key: SamplePriceKey) => {
    fetchFlow(); // on Apple's touch screens a tap gives no focus
    setChosen(key);
  };

  return (
    <div role="group" aria-label="Sample valuation" className="cover-card" data-quiet="" onPointerEnter={(e) => e.pointerType === "mouse" && fetchFlow()} onFocusCapture={fetchFlow}>
      <p className="cover-card__top">
        <span>Sample valuation</span>
        <span>{SAMPLE_VALUATION.address}</span>
      </p>
      <Tabs chosen={chosen} onChoose={choose} />
      <div aria-live="polite" aria-atomic="true">
        <Price price={price} flow={flow} />
        <p className="cover-card__place">{price.place}</p>
      </div>
      <RangeBar amount={price.amount} />
      <dl className="cover-card__rows">
        <div>
          <dt>Value range</dt>
          <dd>{SAMPLE_VALUATION.range}</dd>
        </div>
        <div>
          <dt>Evidence</dt>
          <dd>{`${SAMPLE_VALUATION.evidence}, ${SAMPLE_VALUATION.saleCount} sales`}</dd>
        </div>
      </dl>
    </div>
  );
}
