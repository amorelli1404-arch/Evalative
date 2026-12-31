"use client";

/**
 * components/dashboard/valuations/StartPrices.tsx
 *
 * Fills the three list prices from the value range, on a press only. A price
 * that is there already is never replaced without asking, and which price to
 * recommend stays the agent's choice.
 */

import { useRef, useState } from "react";
import { PRICE_OPTION_KEYS } from "../../../lib/listings";
import { pricesFromRange, type ValueRange } from "../../../lib/valuationRange";
import type { Valuation, ValuationChange } from "../../../lib/valuations";
import { Notice, SecondaryButton } from "../cards";
import { COLORS, TYPE } from "../theme";
import type { PatchValuation } from "./useValuationDesk";

const BODY = { ...TYPE.body, color: COLORS.ink } as const;

/** The change that fills the prices. A price that moves can no longer be the one the agent recommended. */
export function filledPrices(current: Valuation, range: ValueRange, isReplacing: boolean): ValuationChange {
  const start = pricesFromRange(range);
  const prices = isReplacing ? start : { low: current.prices.low ?? start.low, middle: current.prices.middle ?? start.middle, high: current.prices.high ?? start.high };
  const isMoved = current.recommended !== null && prices[current.recommended] !== current.prices[current.recommended];
  return { prices, ...(isMoved && { recommended: null }) };
}

export default function StartPrices({ valuation, range, onPatch }: { valuation: Valuation; range: ValueRange; onPatch: PatchValuation }) {
  const [isAsking, setIsAsking] = useState(false);
  const [said, setSaid] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const start = pricesFromRange(range);
  const { prices, recommended } = valuation;
  const others = PRICE_OPTION_KEYS.filter((key) => prices[key] !== null && prices[key] !== start[key]);
  const hasEmpty = PRICE_OPTION_KEYS.some((key) => prices[key] === null);
  const isNarrow = start.low === start.middle || start.middle === start.high;

  const settle = (text: string) => {
    setIsAsking(false);
    setSaid(text);
    window.requestAnimationFrame(() => boxRef.current?.querySelector("button")?.focus());
  };
  const fill = (isReplacing: boolean) => {
    const isMoved = isReplacing && recommended !== null && prices[recommended] !== start[recommended];
    const wrong = onPatch((current) => filledPrices(current, range, isReplacing), "List prices filled from the value range.");
    setProblem(wrong);
    if (wrong === null) settle(`Filled from the value range. Change any of them.${isNarrow ? " The range is narrow, so some of the prices are the same." : ""}${isMoved ? " Choose the price you recommend again." : ""}`);
  };
  const press = () => {
    setSaid("");
    if (others.length > 0) setIsAsking(true);
    else if (!hasEmpty) setSaid("The three prices are those of the value range already.");
    else fill(false);
  };
  return (
    <div ref={boxRef} className="no-print flex flex-col items-start gap-3">
      <SecondaryButton size="md" onClick={press}>Start from the value range</SecondaryButton>
      <p className="max-w-3xl" style={{ ...TYPE.body, color: COLORS.inkMuted }}>Lower price: the lowest adjusted sale, rounded up. Middle price: the midpoint, rounded. Higher price: the highest adjusted sale, rounded down. A place to start, not advice on the price.</p>
      <p role="status" className={said === "" ? "sr-only" : ""} style={BODY}>{said}</p>
      {problem && <p role="alert" style={{ ...TYPE.body, color: COLORS.clay }}>{problem}</p>}
      {isAsking && (
        <Notice
          tone="warning" role="alert" title={others.length === 1 ? "You entered a price already" : `You entered ${others.length} prices already`}
          actions={(
            <>
              {hasEmpty && <SecondaryButton size="md" onClick={() => fill(false)}>Fill the empty ones only</SecondaryButton>}
              <SecondaryButton size="md" onClick={() => fill(true)}>Replace what I entered</SecondaryButton>
              <SecondaryButton size="md" onClick={() => settle("Nothing was changed.")}>Keep my prices</SecondaryButton>
            </>
          )}
        >
          <p style={BODY}>Your reasons stay either way. Check that they still fit the prices.</p>
        </Notice>
      )}
    </div>
  );
}
