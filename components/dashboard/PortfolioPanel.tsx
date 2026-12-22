"use client";

/**
 * components/dashboard/PortfolioPanel.tsx
 *
 * The dashboard's opening panel: the combined estimated value (counting up),
 * how it splits across the properties, equity against the loan, and where a
 * month's rent goes. All of it is drawn from the portfolio endpoint's own
 * figures (lib/portfolioVisuals.ts); a graphic whose figures are missing
 * says so instead of drawing a guess. Bars grow in once, from the left.
 */

import { motion } from "framer-motion";
import type { CSSProperties } from "react";
import type { PortfolioSummary } from "../../lib/api/client";
import { equitySplit, monthlyFlow, valueShares } from "../../lib/portfolioVisuals";
import AnimatedNumber from "./AnimatedNumber";
import { DRAW_MS } from "../../lib/motion";
import { EASE_EDITORIAL, seconds } from "./motion";
import Term from "./Term";
import { COLORS, TYPE, alpha } from "./theme";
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

/** A bar segment that grows from zero to its share of the track, once, when first seen. */
function Segment({ share, color, ink, delay = 0, label }: { share: number; color: string; ink: string; delay?: number; label?: string }) {
  return (
    <motion.span
      className="ws-print-ink block h-full origin-left"
      style={{ width: `${share * 100}%`, ...inkStyle(color, ink) }}
      initial={{ scaleX: 0 }}
      whileInView={{ scaleX: 1, transitionEnd: { transform: "none" } }}
      viewport={{ once: true }}
      transition={{ ...GROW, delay }}
      title={label}
    />
  );
}

function Track({ children, height = 10, label }: { children: React.ReactNode; height?: number; label: string }) {
  return (
    <div role="img" aria-label={label} className="ws-print-band flex w-full overflow-hidden" style={{ height, backgroundColor: COLORS.raised, borderRadius: 2 }}>
      {children}
    </div>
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
    <div className="flex flex-col">
      <p style={{ ...TYPE.eyebrow, color: COLORS.inkMuted }}>Estimated portfolio value</p>
      <p className="mt-3" style={{ ...TYPE.heroFigure, fontSize: "clamp(2.25rem, 1.7rem + 1.8vw, 3.25rem)", color: COLORS.ink }}>
        {value === null ? <span style={{ color: COLORS.inkMuted }}>Not available</span> : <AnimatedNumber value={value} format={formatEstimate} />}
      </p>
      <p className="mt-2" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>
        {value === null ? "None of your properties has a synced value yet." : `${coverageNote(portfolio.total_portfolio_value_property_count, total)} · automated valuations, not appraisals`}
      </p>

      {shares.length > 1 && (
        <div className="mt-8">
          <Track label={`How the value splits: ${shares.map((s) => `${s.label} ${Math.round(s.share * 100)}%`).join(", ")}`}>
            {shares.map((slice, index) => <Segment key={slice.id} share={slice.share} color={sliceColor(index)} ink={printSlice(index)} delay={0.15 + index * 0.08} label={`${slice.label}: ${formatEstimate(slice.value)}`} />)}
          </Track>
          <ul className="mt-4 grid sm:grid-cols-2 gap-x-8 gap-y-2.5">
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
              <Segment share={split.equityShare} color={COLORS.moss} ink={PRINT_INK.gain} delay={0.25} />
              <Segment share={split.loanShare} color={COLORS.slate} ink={PRINT_INK.loan} delay={0.06} />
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
    <li className="grid grid-cols-[minmax(0,7.5rem)_minmax(0,1fr)_auto] items-center gap-3">
      <span className="truncate" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{label}</span>
      <Track label={`${label}: ${formatCurrency(amount)} a month`} height={6}>
        <Segment share={Math.min(1, Math.max(0, share))} color={color} ink={ink} delay={delay} />
      </Track>
      <span className="text-right" style={{ ...TYPE.figure, fontSize: "13px", color: sign === "=" ? (amount < 0 ? COLORS.clay : COLORS.moss) : COLORS.ink }}>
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
          <ul className="mt-4 flex flex-col gap-3">
            <FlowRow label="Rent in" amount={flow.rent} share={1} color={COLORS.accent} ink={PRINT_INK.accent} delay={0} sign="+" />
            <FlowRow label="Mortgage" amount={flow.mortgage} share={flow.mortgage / flow.rent} color={COLORS.slate} ink={PRINT_INK.loan} delay={0.06} sign="−" />
            {flow.otherCosts !== null && <FlowRow label="Running costs" amount={flow.otherCosts} share={flow.otherCosts / flow.rent} color={COLORS.slate} ink={PRINT_INK.cost} delay={0.12} sign="−" />}
            <FlowRow label="Left over" amount={flow.net} share={Math.abs(flow.net) / flow.rent} color={flow.net < 0 ? COLORS.clay : COLORS.moss} ink={flow.net < 0 ? PRINT_INK.loss : PRINT_INK.gain} delay={0.6} sign="=" />
          </ul>
          <p className="mt-3" style={{ ...TYPE.source, color: COLORS.inkFaint }}>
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
    <section aria-label="Portfolio at a glance" className="ws-panel grid lg:grid-cols-12" style={{ backgroundColor: COLORS.paper, border: `1px solid ${COLORS.hairline}` }}>
      <div className="lg:col-span-7 p-6 md:p-8">
        <ValueBlock portfolio={portfolio} />
      </div>
      <div className="lg:col-span-5 p-6 md:p-8 flex flex-col gap-9 lg:border-l border-t lg:border-t-0" style={{ borderColor: COLORS.hairline }}>
        <EquityBlock portfolio={portfolio} />
        <FlowBlock portfolio={portfolio} />
      </div>
    </section>
  );
}
