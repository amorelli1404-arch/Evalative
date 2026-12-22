"use client";

/**
 * components/dashboard/kitchen/KitchenEstimate.tsx
 *
 * Stage 4: the estimate. Low / expected / high totals, where the money
 * goes, an itemised breakdown in which every quantity and unit price can be
 * replaced with the user's own, and a confidence reading that says what is
 * missing. All arithmetic lives in lib/kitchenRenovation/estimate.ts.
 * The budget panel sets that total against what the user wants to spend.
 */

import type { ReactNode } from "react";
import type { EstimateAdjustments, EstimateLine, KitchenEstimate as Estimate, LineOverride } from "../../../lib/kitchenRenovation/estimate";
import { PRICE_REGION, RETRIEVED_ON, type PriceId } from "../../../lib/kitchenRenovation/pricing";
import { STATE_CODES, STATE_TRADE_WAGES, STATE_WAGE_SOURCE, isStateCode, stateLaborAdjustmentPercent, type StateCode } from "../../../lib/kitchenRenovation/stateLabor";
import { formatAsOf } from "../../../lib/sourceMeta";
import { Card, ChangingFigure, StatGrid, StatTile } from "../cards";
import { COLORS, TYPE } from "../theme";
import { INPUT_STYLE, Meter, RangeField, SourceNote, StatRow, TextAction, formatCurrency, signedPercent } from "../ui";
import { UseAction } from "./OptionComparison";
import styles from "./breakdown.module.css";
import { OptionalNumber, StageHeading, Warning } from "./controls";

const CONFIDENCE_LABEL = { moderate: "Moderate", low: "Low", very_low: "Very low" } as const;
const CONFIDENCE_COLOR = { moderate: COLORS.moss, low: COLORS.ochre, very_low: COLORS.clay } as const;
const QUANTITY_SOURCE_LABEL: Record<EstimateLine["quantitySource"], string> = {
  measured: "you measured", estimated: "estimated", fixed: "one job", override: "your figure", missing: "not measured",
};

function unitPrice(value: number): string {
  return value.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: value % 1 === 0 ? 0 : 2 });
}

interface LineRowProps {
  line: EstimateLine;
  override: LineOverride | undefined;
  onOverride: (next: LineOverride | undefined) => void;
}

function LineRow({ line, override, onOverride }: LineRowProps) {
  const isMissing = line.quantity === null;
  const hasOverride = override?.quantity !== undefined || override?.unitPrice !== undefined;
  const update = (patch: LineOverride) => {
    const next = { ...override, ...patch };
    onOverride(next.quantity === undefined && next.unitPrice === undefined ? undefined : next);
  };
  const priceRange = line.priceSource === "override" ? unitPrice(line.unitExpected) : `${unitPrice(line.unitLow)}–${unitPrice(line.unitHigh)}`;
  const perUnit = line.unit === "job" ? "job" : line.unit;
  const small = { ...TYPE.source, color: COLORS.inkMuted };

  return (
    <li className="py-3 grid lg:grid-cols-[minmax(0,1fr)_auto_7.5rem] gap-x-6 gap-y-2 items-start" style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
      <div className="min-w-0">
        <span className="block" style={{ ...TYPE.caption, fontWeight: 600, color: COLORS.ink }}>{line.label}</span>
        <p className="mt-0.5 tabular-nums" style={small}>
          {isMissing ? "–" : line.quantity?.toLocaleString("en-US")} {line.unit} ({QUANTITY_SOURCE_LABEL[line.quantitySource]}) × {priceRange} per {perUnit}
          {!isMissing && <> · materials {formatCurrency(line.material)} · labor {formatCurrency(line.labor)}</>}
        </p>
        {line.quantityBasis && <p style={small}>Quantity: {line.quantityBasis}.</p>}
        <p style={small}>
          {line.priceSource === "override" ? "Price: your own figure." : (
            <>
              Price:{" "}
              {line.sourceUrl
                ? <a href={line.sourceUrl} target="_blank" rel="noopener noreferrer" className="underline underline-offset-[3px]" style={{ color: COLORS.inkMuted, textDecorationColor: COLORS.lineStrong }}>{line.sourceName}</a>
                : line.sourceName}
              {" "}({line.sourceDate})
              {line.verification === "search" && <span style={{ color: COLORS.ochre }}> · reported by a search summary, source page not confirmed</span>}
              {line.laborShareBasis === "assumption" && line.labor > 0 && " · materials/labor split is Evalative's assumption"}
              {line.note && ` · ${line.note}`}
            </>
          )}
        </p>
      </div>
      <div className="no-print flex flex-wrap items-end gap-x-3 gap-y-2">
        {line.unit !== "job" && (
          <div>
            <span className="block mb-1" style={small}>Your quantity</span>
            <OptionalNumber compact label={`${line.label}: your quantity`} value={override?.quantity} onChange={(quantity) => update({ quantity })} />
          </div>
        )}
        <div>
          <span className="block mb-1" style={small}>Your price per {perUnit}</span>
          <OptionalNumber compact allowZero label={`${line.label}: your price`} value={override?.unitPrice} onChange={(price) => update({ unitPrice: price })} />
        </div>
        {hasOverride && <span className="flex items-center min-h-[40px]"><TextAction onClick={() => onOverride(undefined)}>Reset<span className="sr-only"> {line.label}</span></TextAction></span>}
      </div>
      <span className="lg:text-right tabular-nums" style={{ ...TYPE.figure, fontSize: "15px", fontWeight: 600, color: isMissing ? COLORS.ochre : COLORS.ink }}>
        {isMissing ? "Needs a measurement" : formatCurrency(line.expected)}
      </span>
    </li>
  );
}

function GroupTitle({ children }: { children: ReactNode }) {
  return <h4 className="mb-2" style={{ ...TYPE.body, fontWeight: 600, color: COLORS.ink }}>{children}</h4>;
}

interface KitchenEstimateProps {
  estimate: Estimate;
  adjustments: EstimateAdjustments;
  onAdjustments: (next: EstimateAdjustments) => void;
  overrides: Partial<Record<PriceId, LineOverride>>;
  onOverride: (id: PriceId, next: LineOverride | undefined) => void;
  stateCode: StateCode | null;
  /** Picking a state also sets the labor adjustment to that state's wage level. */
  onState: (state: StateCode | null) => void;
}

function StatePicker({ stateCode, onState, laborPercent }: { stateCode: StateCode | null; onState: (state: StateCode | null) => void; laborPercent: number }) {
  const stateLevel = stateCode ? stateLaborAdjustmentPercent(stateCode) : null;
  const isMoved = stateLevel !== null && stateLevel !== laborPercent;
  return (
    <div className="mb-4">
      <label className="block">
        <span className="block mb-1.5" style={{ ...TYPE.fieldLabel, fontWeight: 400, color: COLORS.inkMuted }}>State</span>
        <select
          value={stateCode ?? ""}
          onChange={(event) => onState(isStateCode(event.target.value) ? event.target.value : null)}
          className="ws-input w-full h-11 border px-3 text-[15px]"
          style={INPUT_STYLE}
        >
          <option value="">National average (no state)</option>
          {STATE_CODES.map((code) => <option key={code} value={code}>{STATE_TRADE_WAGES[code].name}</option>)}
        </select>
      </label>
      {stateCode && stateLevel !== null && (
        <p className="mt-1.5" style={{ ...TYPE.source, color: COLORS.inkMuted }}>
          Construction wages in {STATE_TRADE_WAGES[stateCode].name} are {signedPercent(stateLevel)} against the national average (carpenters, electricians and plumbers; {STATE_WAGE_SOURCE}).
          {isMoved && " You have moved the labor adjustment away from this level."}
        </p>
      )}
    </div>
  );
}

function TotalFigures({ estimate }: { estimate: Estimate }) {
  return (
    <div aria-live="polite">
      <StatGrid label="Cost estimate" minWidth={150} className={styles.range}>
        <StatTile label="Low"><ChangingFigure value={estimate.low.total} format={formatCurrency} /></StatTile>
        <StatTile label="Expected" isMain><ChangingFigure value={estimate.expected.total} format={formatCurrency} /></StatTile>
        <StatTile label="High"><ChangingFigure value={estimate.high.total} format={formatCurrency} /></StatTile>
      </StatGrid>
      <div className="mt-2">
        <SourceNote>Low and high use the bottom and top of each price band for the chosen finish quality; expected uses the middle. All three include tax and contingency as set below.</SourceNote>
      </div>
    </div>
  );
}

function CostParts({ estimate, adjustments }: Pick<KitchenEstimateProps, "estimate" | "adjustments">) {
  return (
    <div>
      <GroupTitle>Where the expected cost goes</GroupTitle>
      <StatRow label="Materials" value={formatCurrency(estimate.materials)} />
      <StatRow label="Labor" value={formatCurrency(estimate.labor)} />
      <StatRow label="Of which demolition and disposal" value={formatCurrency(estimate.demolition)} />
      <StatRow label={`Sales tax on materials (${adjustments.salesTaxPercent}%)`} value={formatCurrency(estimate.expected.salesTax)} />
      <StatRow label={`Contingency (${adjustments.contingencyPercent}%)`} value={formatCurrency(estimate.expected.contingency)} />
      <StatRow label="Expected total" value={formatCurrency(estimate.expected.total)} strong />
      <div className="mt-2">
        <SourceNote>Materials and labor together equal the sum of the lines in the breakdown. A general contractor&apos;s management fee is not included: no reliable published rate was found.</SourceNote>
      </div>
    </div>
  );
}

function AreaAdjustments({ adjustments, onAdjustments, stateCode, onState }: Pick<KitchenEstimateProps, "adjustments" | "onAdjustments" | "stateCode" | "onState">) {
  return (
    <div className="no-print">
      <GroupTitle>Adjust for your area and budget</GroupTitle>
      <StatePicker stateCode={stateCode} onState={onState} laborPercent={adjustments.localLaborPercent} />
      <RangeField label="Local labor vs national" display={signedPercent(adjustments.localLaborPercent)} value={adjustments.localLaborPercent} min={-30} max={60} step={1} onChange={(value) => onAdjustments({ ...adjustments, localLaborPercent: value })} />
      <RangeField label="Sales tax on materials" display={`${adjustments.salesTaxPercent}%`} value={adjustments.salesTaxPercent} min={0} max={12} step={0.25} onChange={(value) => onAdjustments({ ...adjustments, salesTaxPercent: value })} />
      <RangeField label="Contingency" display={`${adjustments.contingencyPercent}%`} value={adjustments.contingencyPercent} min={0} max={25} step={1} onChange={(value) => onAdjustments({ ...adjustments, contingencyPercent: value })} />
      <SourceNote>Choosing a state sets labor to that state&apos;s wage level. A wage is not a contractor&apos;s price and cities differ within a state, so move the slider if you know local rates. Material prices stay national. Sales tax and contingency are your inputs; contingency starts at 10% as a planning assumption.</SourceNote>
    </div>
  );
}

function Confidence({ estimate }: { estimate: Estimate }) {
  const { confidence } = estimate;
  return (
    <div>
      <GroupTitle>How sure is this: {CONFIDENCE_LABEL[confidence.level].toLowerCase()} ({confidence.score}/100)</GroupTitle>
      <Meter percent={confidence.score} thin color={CONFIDENCE_COLOR[confidence.level]} />
      <ul className="mt-3 space-y-1" style={{ ...TYPE.source, color: COLORS.inkMuted }}>
        {confidence.reasons.map((reason) => <li key={reason}>{reason}</li>)}
        {estimate.missing.map((missing) => <li key={missing} style={{ color: COLORS.ochre }}>Not priced: {missing}</li>)}
        {estimate.notes.map((note) => <li key={note} style={{ color: COLORS.ochre }}>{note}</li>)}
      </ul>
    </div>
  );
}

function budgetSentence(estimate: Estimate, budget: number): string {
  const { low, expected, high } = estimate;
  if (budget >= high.total) return `Your budget covers the high end of this estimate, with ${formatCurrency(budget - high.total)} left.`;
  if (budget >= expected.total) return `The expected cost is ${formatCurrency(budget - expected.total)} under your budget. The high end is ${formatCurrency(high.total - budget)} over it.`;
  const over = `The expected cost is ${formatCurrency(expected.total - budget)} over your budget.`;
  return budget >= low.total ? `${over} The low end fits within it.` : `${over} Even the low end is ${formatCurrency(low.total - budget)} over.`;
}

interface BudgetPanelProps {
  estimate: Estimate;
  budget: number | undefined;
  onBudget: (budget: number | undefined) => void;
  /** The renovation budget the investment figures use now. */
  renovationBudget: number;
  onUseCost: (cost: number) => void;
  /** Said of the home that is open: what still has to be saved, or that this is the sample. */
  useNote: string;
}

export function BudgetPanel({ estimate, budget, onBudget, renovationBudget, onUseCost, useNote }: BudgetPanelProps) {
  const cost = estimate.expected.total;
  const isPriced = cost > 0;
  const color = budget !== undefined && isPriced && cost > budget ? COLORS.ochre : COLORS.ink;
  return (
    <Card titleId="kitchen-budget-title" title="Your budget">
      <div className="grid gap-x-10 gap-y-6 md:grid-cols-2">
        <div>
          <div className="max-w-[16rem]"><OptionalNumber label="What you want to spend" unit="USD" value={budget} onChange={onBudget} /></div>
          <p role="status" className="mt-3" style={{ ...TYPE.body, color: budget === undefined || !isPriced ? COLORS.inkMuted : color }}>
            {budget === undefined ? "Enter a budget to compare it with the estimate." : isPriced ? budgetSentence(estimate, budget) : "The comparison appears once the estimate has a cost."}
          </p>
          {budget !== undefined && isPriced && estimate.missing.length > 0 && (
            <p className="mt-1" style={{ ...TYPE.source, color: COLORS.ochre }}>The estimate leaves out work that still needs a measurement, so the real cost is higher.</p>
          )}
        </div>
        {isPriced && (
          <div className="no-print">
            <GroupTitle>In the investment figures</GroupTitle>
            <StatRow label="Renovation budget used there now" value={formatCurrency(renovationBudget)} />
            <StatRow label="Expected cost here" value={formatCurrency(cost)} />
            <div className="mt-3 min-h-[40px] flex items-center">
              <UseAction isButton isInUse={renovationBudget === cost} inUseLabel="This cost is the renovation budget now." label="Use this cost as the renovation budget" onUse={() => onUseCost(cost)} />
            </div>
            <div className="mt-2"><SourceNote>It replaces the renovation budget and adds to the cash needed. It does not follow later changes here. {useNote}</SourceNote></div>
          </div>
        )}
      </div>
    </Card>
  );
}

function Breakdown({ estimate, overrides, onOverride }: Pick<KitchenEstimateProps, "estimate" | "overrides" | "onOverride">) {
  return (
    <Card titleId="kitchen-breakdown-title" title="Itemized breakdown" description="Open a category to see each line with its source, and replace any quantity or price with your own.">
      <div>
        {estimate.categories.map((category) => {
          const unpriced = category.lines.filter((line) => line.quantity === null).length;
          return (
            <details key={category.category} data-print-open className="ws-disclosure" style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
              <summary className="cursor-pointer list-none flex flex-wrap items-center justify-between gap-x-6 gap-y-0.5 min-h-[48px] py-2.5 select-none">
                <span className="inline-flex items-center gap-2" style={{ ...TYPE.body, fontWeight: 600, color: COLORS.ink }}>
                  <span className="ws-disclosure-mark no-print" aria-hidden="true" style={{ color: COLORS.inkMuted }}>+</span>
                  {category.label}
                  <span style={{ ...TYPE.source, fontWeight: 400, color: COLORS.inkMuted }}>{category.lines.length} {category.lines.length === 1 ? "line" : "lines"}</span>
                </span>
                <span className="tabular-nums" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>
                  {unpriced > 0 && <span style={{ color: COLORS.ochre }}>{unpriced} not measured · </span>}
                  <span className="hidden sm:inline">materials {formatCurrency(category.material)} · labor {formatCurrency(category.labor)} · </span>
                  <span style={{ fontWeight: 600, color: COLORS.ink }}>{formatCurrency(category.expected)}</span>
                </span>
              </summary>
              <ul className="pb-2">
                {category.lines.map((line) => (
                  <LineRow key={line.id} line={line} override={overrides[line.id]} onOverride={(next) => onOverride(line.id, next)} />
                ))}
              </ul>
            </details>
          );
        })}
      </div>
    </Card>
  );
}

export default function KitchenEstimate({ estimate, adjustments, onAdjustments, overrides, onOverride, stateCode, onState }: KitchenEstimateProps) {
  const hasWork = estimate.lines.length > 0;
  const hasCost = estimate.expected.subtotal > 0;

  return (
    <>
      <section aria-label="Cost estimate" className="ws-panel p-4 md:p-6">
        <StageHeading number="04" title="Cost estimate">
          Each line is a quantity multiplied by a published unit price. Prices are {PRICE_REGION} from consumer cost guides, read on {formatAsOf(RETRIEVED_ON)}. They are provisional: use them to plan, then get contractor quotes.
        </StageHeading>
        <div className="flex flex-col gap-5">
          {!hasWork && <Warning>Nothing is selected to renovate yet. Choose a scope or individual items above.</Warning>}
          {hasWork && !hasCost && <Warning>The selected work cannot be priced yet: enter the kitchen floor area and cabinet run in step 02.</Warning>}
          {hasCost && estimate.missing.length > 0 && (
            <Warning>
              These totals leave out {estimate.missing.length} selected item{estimate.missing.length === 1 ? "" : "s"} that cannot be priced without a measurement. They are listed below; the real cost is higher.
            </Warning>
          )}
          {hasCost && <TotalFigures estimate={estimate} />}
          {hasCost && (
            <div className="grid gap-x-10 gap-y-6 lg:grid-cols-2">
              <div className="flex flex-col gap-6">
                <CostParts estimate={estimate} adjustments={adjustments} />
                <Confidence estimate={estimate} />
              </div>
              <AreaAdjustments adjustments={adjustments} onAdjustments={onAdjustments} stateCode={stateCode} onState={onState} />
            </div>
          )}
          {hasWork && !hasCost && <Confidence estimate={estimate} />}
        </div>
      </section>
      {hasWork && <Breakdown estimate={estimate} overrides={overrides} onOverride={onOverride} />}
    </>
  );
}
