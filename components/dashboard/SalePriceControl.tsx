"use client";

/**
 * components/dashboard/SalePriceControl.tsx
 *
 * The selling price at the end of the hold, as something to set. The model
 * stores only yearly appreciation, so a chosen price is turned into the rate
 * that reaches it (lib/salePrice.ts). The chosen price is held while the
 * purchase price or holding period changes, and is let go as soon as
 * appreciation is edited directly.
 */

import { useEffect, useId, useState } from "react";
import { formatNumberDraft, readNumberDraft, syncNumberDraft } from "../../lib/numberDraft";
import { followSalePrice, salePriceLimits, salePriceSlider, solveSalePrice, type SalePriceTarget } from "../../lib/salePrice";
import { ASSUMPTION_FIELDS, useAssumptionsModel } from "./AssumptionsContext";
import { FieldRow, UnitInput } from "./Lever";
import { COLORS, TYPE } from "./theme";
import { formatCurrency, formatSignedPercent, rangeFill } from "./ui";

const RATE_FIELD = ASSUMPTION_FIELDS.annualAppreciationPercent;
const RATE_LIMITS = { min: RATE_FIELD.min, max: RATE_FIELD.max ?? Infinity };
const PRICE_BOX_STEP = 1000;

function useSalePrice(projectedValue: number) {
  const { assumptions, setAssumption } = useAssumptionsModel();
  const { homeValue: purchasePrice, holdingYears, annualAppreciationPercent: appreciationPercent } = assumptions;
  const [target, setTarget] = useState<SalePriceTarget | null>(null);

  // Settles in one step: the rate it applies is the one it next compares with (see followSalePrice).
  useEffect(() => {
    if (target === null) return;
    const step = followSalePrice(target, { purchasePrice, holdingYears, appreciationPercent }, RATE_LIMITS);
    if (step.kind === "release") setTarget(null);
    if (step.kind !== "solve") return;
    setTarget(step.target);
    setAssumption("annualAppreciationPercent", step.target.rate);
  }, [target, purchasePrice, holdingYears, appreciationPercent, setAssumption]);

  /** False when no allowed rate reaches the price; nothing changes then. */
  const choose = (salePrice: number): boolean => {
    const solved = solveSalePrice(salePrice, purchasePrice, holdingYears, RATE_LIMITS);
    if (solved === null) return false;
    setTarget(solved);
    setAssumption("annualAppreciationPercent", solved.rate);
    return true;
  };

  // A price out of reach is kept, not dropped: the purchase price passes through odd values while it is typed.
  const isOutOfReach = target !== null && solveSalePrice(target.salePrice, purchasePrice, holdingYears, RATE_LIMITS) === null;
  return {
    salePrice: target !== null && !isOutOfReach ? target.salePrice : Math.round(projectedValue),
    unreachablePrice: isOutOfReach ? target.salePrice : null,
    appreciationPercent,
    limits: salePriceLimits(purchasePrice, holdingYears, RATE_LIMITS),
    slider: salePriceSlider(purchasePrice, holdingYears),
    choose,
  };
}

/** `projectedValue`: the home's value at the end of the hold on the user's own inputs. */
export default function SalePriceControl({ projectedValue }: { projectedValue: number }) {
  const { salePrice, unreachablePrice, appreciationPercent, limits, slider, choose } = useSalePrice(projectedValue);
  const [draft, setDraft] = useState(() => formatNumberDraft(salePrice));
  const [refusal, setRefusal] = useState<string | null>(null);
  const id = useId();

  // A change from elsewhere replaces the text; the price being typed is left alone.
  useEffect(() => {
    setDraft((current) => syncNumberDraft(current, salePrice));
  }, [salePrice]);

  // A refusal names a range, so it goes once the figures behind that range change.
  useEffect(() => setRefusal(null), [salePrice, limits?.min, limits?.max]);

  const apply = (value: number): boolean => {
    const isApplied = choose(value);
    if (isApplied) setRefusal(null);
    return isApplied;
  };

  const settle = () => {
    const typed = readNumberDraft(draft);
    if (typed === salePrice || (typed !== null && apply(typed))) return;
    if (typed !== null && limits !== null) {
      setRefusal(`${formatCurrency(typed)} was not used. Enter a price from ${formatCurrency(limits.min)} to ${formatCurrency(limits.max)} for this purchase price and number of years.`);
    }
    setDraft(formatNumberDraft(salePrice));
  };

  if (limits === null || slider === null) {
    return (
      <div>
        <p style={{ ...TYPE.caption, fontWeight: 500, color: COLORS.ink }}>Selling price</p>
        <p className="mt-0.5" style={{ ...TYPE.source, color: COLORS.inkMuted }}>Enter a purchase price first.</p>
      </div>
    );
  }

  const message = refusal ?? (unreachablePrice === null
    ? null
    : `${formatCurrency(unreachablePrice)} is out of reach at this purchase price and number of years, so value growth has not been changed to match it.`);
  const shown = Math.min(slider.max, Math.max(slider.min, salePrice));

  return (
    <FieldRow
      boxId={id}
      label="Selling price"
      caption={<span className="tabular-nums" style={{ color: COLORS.ink }}>{formatCurrency(salePrice)}</span>}
      box={
        <UnitInput
          id={id}
          prefix="$"
          aria-label="Selling price ($) exact value"
          aria-describedby={`${id}-note`}
          // Whole steps are counted from here; settle() enforces the exact range.
          min={0}
          max={limits.max}
          step={PRICE_BOX_STEP}
          value={draft}
          onChange={(event) => {
            setDraft(event.target.value);
            const typed = readNumberDraft(event.target.value);
            if (typed !== null && typed !== salePrice) apply(typed);
          }}
          onBlur={settle}
          onKeyDown={(event) => { if (event.key === "Enter") settle(); }}
        />
      }
      slider={
        <input
          type="range"
          min={slider.min}
          max={slider.max}
          step={slider.step}
          value={shown}
          aria-label="Selling price"
          aria-valuetext={formatCurrency(salePrice)}
          aria-describedby={`${id}-note`}
          onChange={(event) => apply(parseFloat(event.target.value))}
          className="ws-range w-full"
          style={rangeFill(shown, slider.min, slider.max)}
        />
      }
    >
      <p id={`${id}-note`} className="mt-1" style={{ ...TYPE.source, color: COLORS.inkMuted }}>
        Equals {formatSignedPercent(appreciationPercent, 2)} a year in value growth; this also changes the other views.
      </p>
      <p role="status" className={message ? "mt-1" : ""} style={{ ...TYPE.caption, color: COLORS.ochre }}>{message}</p>
    </FieldRow>
  );
}
