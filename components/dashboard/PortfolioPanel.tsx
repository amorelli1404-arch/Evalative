"use client";

/**
 * components/dashboard/PortfolioPanel.tsx
 *
 * The account's portfolio in one card: the combined estimated value (counting
 * up) and how it splits across the properties, equity against the loan, and
 * where a month's rent goes. All of it is drawn from the portfolio endpoint's own
 * figures (lib/portfolioVisuals.ts); a graphic whose figures are missing
 * says so instead of drawing a guess. Bars grow in once, from the left.
 */

import { motion } from "framer-motion";
import type { CSSProperties } from "react";
import type { PortfolioSummary } from "../../lib/api/client";
import { equitySplit, monthlyFlow, valueShares } from "../../lib/portfolioVisuals";
import { DRAW_MS, STAGGER_STEP_MS } from "../../lib/motion";
import AnimatedNumber from "./AnimatedNumber";
import { Card } from "./cards";
import { EASE_EDITORIAL, seconds } from "./motion";
import Term from "./Term";
import { COLORS, METRIC_COLOR, TYPE, alpha } from "./theme";
import { formatCurrency, formatEstimate, formatSignedCurrency } from "./ui";

/** Value slices take the accent at falling strength, so the largest property reads first. */
const SLICE_OPACITY = [1, 0.84, 0.72, 0.63, 0.57, 0.52];
const sliceColor = (index: number) => alpha(COLORS.accent, SLICE_OPACITY[Math.min(index, SLICE_OPACITY.length - 1)]);

/** The same marks on white paper, where the screen colors are too pale. */
const PRINT_SLICES = ["#1f4e79", "#4f81ad", "#86abc9", "#5f6b76", "#8b959e", "#b3bac0"];
const PRINT_INK = { accent: "#1f4e79", gain: "#2f6b4f", loss: "#a3452f", loan: "#8b959e", cost: "#5f6b76" };
const printSlice = (index: number) => PRINT_SLICES[Math.min(index, PRINT_SLICES.length - 1)];
const inkStyle = (color: string, ink: string) => ({ backgroundColor: color, "--ws-print-ink": ink }) as CSSProperties;

const GROW = { duration: seconds(DRAW_MS), ease: EASE_EDITORIAL };
/** Each bar starts one step after the one before it. */
const staggered = (index: number) => seconds(index * STAGGER_STEP_MS);

/** A bar segment that grows from zero to its share of the track, when the track says so. */
function Segment({ share, color, ink, delay = 0, label }: { share: number; color: string; ink: string; delay?: number; label?: string }) {
  return (
    <motion.span
      className="ws-print-ink block h-full origin-left"
      style={{ width: `${share * 100}%`, ...inkStyle(color, ink) }}
      variants={{ waiting: { scaleX: 0 }, seen: { scaleX: 1, transition: { ...GROW, delay }, transitionEnd: { transform: "none" } } }}
      title={label}
    />
  );
}

/** The track is what is watched for coming into view: a segment still at zero width can go unnoticed there and never grow. */
function Track({ children, height = 10, label }: { children: React.ReactNode; height?: number; label: string }) {
  return (
    <motion.div role="img" aria-label={label} initial="waiting" whileInView="seen" viewport={{ once: true }} className="ws-print-band flex w-full overflow-hidden" style={{ height, backgroundColor: COLORS.raised, borderRadius: 2 }}>
      {children}
    </motion.div>
  );
}

function Swatch({ color, ink }: { color: string; ink: string }) {
  return <span aria-hidden="true" className="ws-print-ink inline-block shrink-0" style={{ width: 8, height: 8, borderRadius: 1, ...inkStyle(color, ink) }} />;
}

function coverageNote(count: number, total: number): string {
  return count < total ? `From ${count} of ${total} properties` : `Across ${total} ${total === 1 ? "property" : "properties"}`;
}

function ValueBlock({ portfolio }: { portfolio: PortfolioSummary }) {
  const total = portfolio.properties.length;
  const shares = valueShares(portfolio.properties);
  const value = portfolio.total_portfolio_value;
  return (
    <div>
      <p style={{ ...TYPE.eyebrow, color: COLORS.inkMuted }}>Estimated portfolio value</p>
      <p className="mt-2" style={{ ...TYPE.heroFigure, color: COLORS.ink }}>
        {value === null ? <span style={{ color: COLORS.inkMuted }}>Not available</span> : <AnimatedNumber value={value} format={formatEstimate} />}
      </p>
      <p className="mt-2" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>
        {value === null ? "None of your properties has a loaded value yet." : `${coverageNote(portfolio.total_portfolio_value_property_count, total)} · computer estimates, not appraisals`}
      </p>

      {shares.length > 1 && (
        <div className="mt-4">
          {/* A new set of slices is a new bar: one added to a bar already drawn would stay at zero width. */}
          <Track key={shares.map((slice) => slice.id).join("|")} label={`How the value splits: ${shares.map((s) => `${s.label} ${Math.round(s.share * 100)}%`).join(", ")}`}>
            {shares.map((slice, index) => <Segment key={slice.id} share={slice.share} color={sliceColor(index)} ink={printSlice(index)} delay={staggered(index)} label={`${slice.label}: ${formatEstimate(slice.value)}`} />)}
          </Track>
          <ul className="mt-3 flex flex-col gap-1.5">
            {shares.map((slice, index) => (
              <li key={slice.id} className="flex items-center gap-2.5 min-w-0" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>
                <Swatch color={sliceColor(index)} ink={printSlice(index)} />
                <span className="truncate" style={{ color: COLORS.ink }}>{slice.label}</span>
                <span className="ml-auto shrink-0" style={TYPE.figure}>{formatEstimate(slice.value)} · {Math.round(slice.share * 100)}%</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function EquityBlock({ portfolio }: { portfolio: PortfolioSummary }) {
  const split = equitySplit(portfolio);
  return (
    <div>
      <div className="flex items-baseline justify-between gap-4">
        <p style={{ ...TYPE.eyebrow, color: COLORS.inkMuted }}><Term term="equity">Equity</Term> and loan</p>
        {split && <p style={{ ...TYPE.caption, color: COLORS.inkMuted }}><span style={{ ...TYPE.figure, color: COLORS.ink }}>{split.loanToValuePercent}%</span> borrowed</p>}
      </div>
      {split ? (
        <>
          <div className="mt-3">
            <Track label={`Equity ${formatEstimate(split.equity)}, loan ${formatEstimate(split.loan)}`}>
              <Segment share={split.equityShare} color={COLORS.moss} ink={PRINT_INK.gain} delay={staggered(1)} />
              <Segment share={split.loanShare} color={COLORS.slate} ink={PRINT_INK.loan} delay={0} />
            </Track>
          </div>
          <dl className="mt-3 grid grid-cols-2 gap-4">
            <div><dt className="flex items-center gap-2" style={{ ...TYPE.caption, color: COLORS.inkMuted }}><Swatch color={COLORS.moss} ink={PRINT_INK.gain} />Equity</dt><dd className="mt-1" style={{ ...TYPE.stat, color: COLORS.ink }}>{formatEstimate(split.equity)}</dd></div>
            <div><dt className="flex items-center gap-2" style={{ ...TYPE.caption, color: COLORS.inkMuted }}><Swatch color={COLORS.slate} ink={PRINT_INK.loan} />Loan</dt><dd className="mt-1" style={{ ...TYPE.stat, color: COLORS.ink }}>{formatEstimate(split.loan)}</dd></div>
          </dl>
        </>
      ) : (
        <p className="mt-3" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>Shown once every property has a value and a loan balance, so the two parts add up.</p>
      )}
    </div>
  );
}

function FlowRow({ label, amount, share, color, ink, delay, sign }: { label: string; amount: number; share: number; color: string; ink: string; delay: number; sign: "+" | "−" | "=" }) {
  return (
    <li className="grid grid-cols-[minmax(0,6.75rem)_minmax(0,1fr)_minmax(5rem,auto)] items-center gap-3">
      <span className="truncate" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{label}</span>
      <Track label={`${label}: ${formatCurrency(amount)} a month`} height={6}>
        <Segment share={Math.min(1, Math.max(0, share))} color={color} ink={ink} delay={delay} />
      </Track>
      <span className="text-right" style={{ ...TYPE.figure, fontSize: "14px", color: sign === "=" ? (amount < 0 ? COLORS.clay : COLORS.moss) : COLORS.ink }}>
        {sign === "=" ? formatSignedCurrency(amount) : `${sign}${formatCurrency(amount)}`}
      </span>
    </li>
  );
}

function FlowBlock({ portfolio }: { portfolio: PortfolioSummary }) {
  const flow = monthlyFlow(portfolio.properties);
  const total = portfolio.properties.length;
  return (
    <div>
      <p style={{ ...TYPE.eyebrow, color: COLORS.inkMuted }}>A month&apos;s rent, and where it goes</p>
      {flow && flow.rent > 0 ? (
        <>
          <ul className="mt-3 flex flex-col gap-2.5">
            <FlowRow label="Rent in" amount={flow.rent} share={1} color={METRIC_COLOR.rent} ink={PRINT_INK.accent} delay={0} sign="+" />
            <FlowRow label="Mortgage" amount={flow.mortgage} share={flow.mortgage / flow.rent} color={COLORS.slate} ink={PRINT_INK.loan} delay={staggered(1)} sign="−" />
            {flow.otherCosts !== null && <FlowRow label="Running costs" amount={flow.otherCosts} share={flow.otherCosts / flow.rent} color={COLORS.slate} ink={PRINT_INK.cost} delay={staggered(2)} sign="−" />}
            <FlowRow label="Left over" amount={flow.net} share={Math.abs(flow.net) / flow.rent} color={flow.net < 0 ? COLORS.clay : COLORS.moss} ink={flow.net < 0 ? PRINT_INK.loss : PRINT_INK.gain} delay={staggered(3)} sign="=" />
          </ul>
          <p className="mt-3" style={{ ...TYPE.source, color: COLORS.inkMuted }}>
            {flow.propertyCount < total ? `From ${flow.propertyCount} of ${total} properties with rent, mortgage and cash flow.` : "All properties, per month."}
            {flow.net < 0 && " A negative figure is topped up from your own pocket."}
          </p>
        </>
      ) : (
        <p className="mt-3" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>Shown once a property reports its rent, mortgage payment and cash flow.</p>
      )}
    </div>
  );
}

/** The opening panel of the dashboard home. */
export default function PortfolioPanel({ portfolio }: { portfolio: PortfolioSummary }) {
  return (
    <Card titleId="portfolio-glance-title" title="Portfolio at a glance">
      <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-x-8 gap-y-6">
        <ValueBlock portfolio={portfolio} />
        <EquityBlock portfolio={portfolio} />
        <FlowBlock portfolio={portfolio} />
      </div>
    </Card>
  );
}
