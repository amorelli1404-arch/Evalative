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

import type { EstimateAdjustments, EstimateLine, KitchenEstimate as Estimate, LineOverride } from "../../../lib/kitchenRenovation/estimate";
import { PRICE_REGION, RETRIEVED_ON, type PriceId } from "../../../lib/kitchenRenovation/pricing";
import { STATE_CODES, STATE_TRADE_WAGES, STATE_WAGE_SOURCE, isStateCode, stateLaborAdjustmentPercent, type StateCode } from "../../../lib/kitchenRenovation/stateLabor";
import { COLORS, FONT_FAMILY } from "../theme";
import { Eyebrow, Figure, INPUT_STYLE, Meter, RangeField, SourceNote, StatRow, TextAction, formatCurrency, signedPercent } from "../ui";
import { UseAction } from "./OptionComparison";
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
  const small = { fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted };

  return (
    <li className="py-4" style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <span className="text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink }}>{line.label}</span>
        <span className="text-sm tabular-nums" style={{ fontFamily: FONT_FAMILY.mono, color: isMissing ? COLORS.ochre : COLORS.ink }}>
          {isMissing ? "needs a measurement" : formatCurrency(line.expected)}
        </span>
      </div>
      <p className="mt-1 text-xs tabular-nums" style={{ fontFamily: FONT_FAMILY.mono, color: COLORS.inkMuted }}>
        {isMissing ? "—" : line.quantity?.toLocaleString("en-US")} {line.unit} ({QUANTITY_SOURCE_LABEL[line.quantitySource]}) × {priceRange} per {perUnit}
        {!isMissing && <> · materials {formatCurrency(line.material)} · labor {formatCurrency(line.labor)}</>}
      </p>
      {line.quantityBasis && <p className="mt-1 text-[11px]" style={small}>Quantity: {line.quantityBasis}.</p>}
      <p className="mt-1 text-[11px] leading-snug" style={small}>
        {line.priceSource === "override" ? "Price: your own figure." : (
          <>
            Price:{" "}
            {line.sourceUrl
              ? <a href={line.sourceUrl} target="_blank" rel="noopener noreferrer" className="ws-link" style={{ color: COLORS.inkMuted }}>{line.sourceName}</a>
              : line.sourceName}
            {" "}({line.sourceDate})
            {line.verification === "search" && <span style={{ color: COLORS.ochre }}> · reported by a search summary, source page not confirmed</span>}
            {line.laborShareBasis === "assumption" && line.labor > 0 && " · materials/labor split is Evalative's assumption"}
            {line.note && ` · ${line.note}`}
          </>
        )}
      </p>
      <div className="no-print mt-2.5 flex flex-wrap items-center gap-x-5 gap-y-2">
        {line.unit !== "job" && (
          <span className="flex items-center gap-2 text-[11px]" style={small}>
            Your quantity
            <OptionalNumber compact label={`${line.label}: your quantity`} value={override?.quantity} onChange={(quantity) => update({ quantity })} />
          </span>
        )}
        <span className="flex items-center gap-2 text-[11px]" style={small}>
          Your price per {perUnit}
          <OptionalNumber compact allowZero label={`${line.label}: your price`} value={override?.unitPrice} onChange={(price) => update({ unitPrice: price })} />
        </span>
        {hasOverride && <TextAction onClick={() => onOverride(undefined)} className="!text-xs">Reset</TextAction>}
      </div>
    </li>
  );
}

function ScenarioColumn({ label, total, emphasised = false }: { label: string; total: number; emphasised?: boolean }) {
  return (
    <div className="py-5 md:pr-6" style={{ borderTop: `1px solid ${emphasised ? COLORS.moss : COLORS.hairline}` }}>
      <Eyebrow>{label}</Eyebrow>
      <Figure size={emphasised ? "xl" : "lg"} color={emphasised ? COLORS.ink : COLORS.inkMuted}>{formatCurrency(total)}</Figure>
    </div>
  );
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
    <div className="mb-5">
      <label className="block">
        <span className="text-[11px] uppercase block mb-1.5" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted, letterSpacing: "0.08em", fontWeight: 500 }}>State</span>
        <select
          value={stateCode ?? ""}
          onChange={(event) => onState(isStateCode(event.target.value) ? event.target.value : null)}
          className="ws-input w-full border px-2.5 py-2 text-sm"
          style={{ ...INPUT_STYLE, fontFamily: FONT_FAMILY.body }}
        >
          <option value="">National average (no state)</option>
          {STATE_CODES.map((code) => <option key={code} value={code}>{STATE_TRADE_WAGES[code].name}</option>)}
        </select>
      </label>
      {stateCode && stateLevel !== null && (
        <p className="mt-1.5 text-[11px] leading-snug" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
          Construction wages in {STATE_TRADE_WAGES[stateCode].name} are {signedPercent(stateLevel)} against the national average (carpenters, electricians and plumbers; {STATE_WAGE_SOURCE}).
          {isMoved && " You have moved the labor adjustment away from this level."}
        </p>
      )}
    </div>
  );
}

function Totals({ estimate, adjustments, onAdjustments, stateCode, onState }: Pick<KitchenEstimateProps, "estimate" | "adjustments" | "onAdjustments" | "stateCode" | "onState">) {
  return (
    <>
      <div className="grid md:grid-cols-[1fr_1.4fr_1fr] md:gap-x-6" aria-live="polite">
        <ScenarioColumn label="Low" total={estimate.low.total} />
        <ScenarioColumn label="Expected" total={estimate.expected.total} emphasised />
        <ScenarioColumn label="High" total={estimate.high.total} />
      </div>
      <SourceNote>Low and high use the bottom and top of each price band for the chosen finish quality; expected uses the middle. All three include tax and contingency as set below.</SourceNote>

      <div className="grid gap-x-12 gap-y-8 md:grid-cols-2 mt-10">
        <div>
          <Eyebrow>Where the expected cost goes</Eyebrow>
          <StatRow label="Materials" value={formatCurrency(estimate.materials)} />
          <StatRow label="Labor" value={formatCurrency(estimate.labor)} />
          <StatRow label="Of which demolition and disposal" value={formatCurrency(estimate.demolition)} />
          <StatRow label={`Sales tax on materials (${adjustments.salesTaxPercent}%)`} value={formatCurrency(estimate.expected.salesTax)} />
          <StatRow label={`Contingency (${adjustments.contingencyPercent}%)`} value={formatCurrency(estimate.expected.contingency)} />
          <StatRow label="Expected total" value={formatCurrency(estimate.expected.total)} strong />
          <div className="mt-2">
            <SourceNote>Materials and labor together equal the sum of the lines below. A general contractor&apos;s management fee is not included: no reliable published rate was found.</SourceNote>
          </div>
        </div>
        <div className="no-print">
          <Eyebrow className="mb-4">Adjust for your area and budget</Eyebrow>
          <StatePicker stateCode={stateCode} onState={onState} laborPercent={adjustments.localLaborPercent} />
          <RangeField label="Local labor vs national" display={signedPercent(adjustments.localLaborPercent)} value={adjustments.localLaborPercent} min={-30} max={60} step={1} onChange={(value) => onAdjustments({ ...adjustments, localLaborPercent: value })} />
          <RangeField label="Sales tax on materials" display={`${adjustments.salesTaxPercent}%`} value={adjustments.salesTaxPercent} min={0} max={12} step={0.25} onChange={(value) => onAdjustments({ ...adjustments, salesTaxPercent: value })} />
          <RangeField label="Contingency" display={`${adjustments.contingencyPercent}%`} value={adjustments.contingencyPercent} min={0} max={25} step={1} onChange={(value) => onAdjustments({ ...adjustments, contingencyPercent: value })} />
          <SourceNote>Choosing a state sets labor to that state&apos;s wage level. A wage is not a contractor&apos;s price and cities differ within a state, so move the slider if you know local rates. Material prices stay national. Sales tax and contingency are your inputs; contingency starts at 10% as a planning assumption.</SourceNote>
        </div>
      </div>
    </>
  );
}

function Confidence({ estimate }: { estimate: Estimate }) {
  const { confidence } = estimate;
  const item = "text-xs";
  return (
    <div className="mt-10">
      <Eyebrow>How sure is this · {CONFIDENCE_LABEL[confidence.level]} ({confidence.score}/100)</Eyebrow>
      <Meter percent={confidence.score} thin color={CONFIDENCE_COLOR[confidence.level]} />
      <ul className="mt-3 space-y-1">
        {confidence.reasons.map((reason) => (
          <li key={reason} className={item} style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>{reason}</li>
        ))}
        {estimate.missing.map((missing) => (
          <li key={missing} className={item} style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ochre }}>Not priced — {missing}</li>
        ))}
        {estimate.notes.map((note) => (
          <li key={note} className={item} style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ochre }}>{note}</li>
        ))}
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
  const body = { fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted };
  return (
    <section aria-label="Your budget" className="mt-12 grid gap-x-12 gap-y-6 md:grid-cols-2">
      <div>
        <Eyebrow className="mb-4">Your budget</Eyebrow>
        <div className="max-w-[16rem]"><OptionalNumber label="What you want to spend" unit="USD" value={budget} onChange={onBudget} /></div>
        <p role="status" className="mt-3 text-sm leading-relaxed" style={{ ...body, color: budget === undefined || !isPriced ? COLORS.inkMuted : color }}>
          {budget === undefined ? "Enter a budget to compare it with the estimate." : isPriced ? budgetSentence(estimate, budget) : "The comparison appears once the estimate has a cost."}
        </p>
        {budget !== undefined && isPriced && estimate.missing.length > 0 && (
          <p className="mt-1 text-xs" style={{ ...body, color: COLORS.ochre }}>The estimate leaves out work that still needs a measurement, so the real cost is higher.</p>
        )}
      </div>
      {isPriced && (
        <div className="no-print">
          <Eyebrow className="mb-4">In the investment figures</Eyebrow>
          <StatRow label="Renovation budget used there now" value={formatCurrency(renovationBudget)} />
          <StatRow label="Expected cost here" value={formatCurrency(cost)} />
          <div className="mt-4">
            <UseAction isPrimary isInUse={renovationBudget === cost} inUseLabel="This cost is the renovation budget now." label="Use this cost as the renovation budget" onUse={() => onUseCost(cost)} />
          </div>
          <div className="mt-3"><SourceNote>It replaces the renovation budget and adds to the cash needed. It does not follow later changes here. {useNote}</SourceNote></div>
        </div>
      )}
    </section>
  );
}

export default function KitchenEstimate({ estimate, adjustments, onAdjustments, overrides, onOverride, stateCode, onState }: KitchenEstimateProps) {
  const hasWork = estimate.lines.length > 0;
  const hasCost = estimate.expected.subtotal > 0;

  return (
    <section aria-label="Cost estimate">
      <StageHeading number="04" title="Cost estimate">
        Each line is a quantity multiplied by a published unit price. Prices are {PRICE_REGION} from consumer cost guides, read on {RETRIEVED_ON}. They are provisional: use them to plan, then get contractor quotes.
      </StageHeading>

      {!hasWork && <Warning>Nothing is selected to renovate yet. Choose a scope or individual items above.</Warning>}
      {hasWork && !hasCost && <Warning>The selected work cannot be priced yet: enter the kitchen floor area and cabinet run in step 02.</Warning>}
      {hasCost && estimate.missing.length > 0 && (
        <div className="mb-6">
          <Warning>
            These totals leave out {estimate.missing.length} selected item{estimate.missing.length === 1 ? "" : "s"} that cannot be priced without a measurement. They are listed below; the real cost is higher.
          </Warning>
        </div>
      )}
      {hasCost && <Totals estimate={estimate} adjustments={adjustments} onAdjustments={onAdjustments} stateCode={stateCode} onState={onState} />}
      {hasWork && <Confidence estimate={estimate} />}

      {hasWork && (
        <div className="mt-10">
          <Eyebrow>Itemized breakdown · replace any quantity or price with your own</Eyebrow>
          {estimate.categories.map((category) => (
            <details key={category.category} open className="ws-disclosure" style={{ borderTop: `1px solid ${COLORS.lineStrong}` }}>
              <summary className="cursor-pointer list-none flex flex-wrap items-baseline justify-between gap-x-6 py-3.5 select-none">
                <span className="text-base inline-flex items-center gap-2" style={{ fontFamily: FONT_FAMILY.display, fontWeight: 600, color: COLORS.ink }}>
                  <span className="ws-disclosure-mark no-print" aria-hidden="true" style={{ color: COLORS.inkMuted }}>+</span>
                  {category.label}
                </span>
                <span className="text-sm tabular-nums" style={{ fontFamily: FONT_FAMILY.mono, color: COLORS.ink }}>
                  {formatCurrency(category.expected)}
                  <span className="hidden sm:inline" style={{ color: COLORS.inkMuted }}> · materials {formatCurrency(category.material)} · labor {formatCurrency(category.labor)}</span>
                </span>
              </summary>
              <ul>
                {category.lines.map((line) => (
                  <LineRow key={line.id} line={line} override={overrides[line.id]} onOverride={(next) => onOverride(line.id, next)} />
                ))}
              </ul>
            </details>
          ))}
        </div>
      )}
    </section>
  );
}
