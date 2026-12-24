"use client";

/**
 * components/dashboard/YieldLadder.tsx
 *
 * The rental yield, step by step: gross yield, each cost taken off, and the
 * cap rate left over -- all as a share of the purchase price, set against
 * what the loan costs a year. Figures come from the shared assumptions via
 * lib/yieldLadder.ts; nothing here is market data.
 */

import { buildYieldLadder, type LeverageReading, type YieldStep } from "../../lib/yieldLadder";
import { useAssumptions } from "./AssumptionsContext";
import { Notice, type Tone } from "./cards";
import { COLORS, FONT_FAMILY, inkFill } from "./theme";
import { SourceNote, formatCurrency } from "./ui";
import type { WorkspaceMetrics } from "./useWorkspaceMetrics";

const STEP_LABEL: Record<YieldStep["key"], string> = {
  gross: "Return before costs",
  vacancy: "Empty months",
  management: "Management",
  running: "Tax, insurance, HOA and upkeep",
  capRate: "Return without a loan",
};

const STEP_NOTE: Partial<Record<YieldStep["key"], string>> = {
  gross: "A full year's rent, before any cost",
  capRate: "What is left before the mortgage",
};

const LEVERAGE_COPY: Record<LeverageReading, { headline: string; body: string; tone: Tone }> = {
  positive: {
    headline: "The property earns more than the loan costs.",
    body: "Borrowing raises the return on the cash you put in.",
    tone: "positive",
  },
  neutral: {
    headline: "The property earns about what the loan costs.",
    body: "Borrowing neither helps nor hurts the return on your cash by much.",
    tone: "warning",
  },
  negative: {
    headline: "The property earns less than the loan costs.",
    body: "Borrowing lowers the return on the cash you put in; you would depend on the home gaining value, not on the rent.",
    tone: "negative",
  },
};

const AXIS_HEADROOM = 1.08;
const formatPoints = (value: number) => `${value < 0 ? "−" : ""}${Math.abs(value).toFixed(1)}%`;

export default function YieldLadder({ metrics }: { metrics: WorkspaceMetrics }) {
  const { assumptions } = useAssumptions();
  const { yields, financing } = metrics;
  const ladder = buildYieldLadder({
    purchasePrice: assumptions.homeValue,
    annualRent: yields.annualRent,
    vacancyLossAnnual: yields.vacancyLossAnnual,
    managementAnnual: yields.managementAnnual,
    annualOperatingCosts: yields.annualOperatingCosts,
    noiAnnual: yields.noiAnnual,
    annualDebtService: yields.annualDebtService,
    loanAmount: financing.loanAmount,
  });

  if (!ladder) {
    return (
      <p className="text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
        Enter a purchase price and a monthly rent to see where the rent goes.
      </p>
    );
  }

  const capRate = ladder.steps[ladder.steps.length - 1].end;
  const axisMin = Math.min(0, capRate) * AXIS_HEADROOM;
  const axisMax = Math.max(ladder.steps[0].end, ladder.loanCostPercent ?? 0) * AXIS_HEADROOM;
  const position = (value: number) => ((value - axisMin) / (axisMax - axisMin)) * 100;
  const loanLeft = ladder.loanCostPercent !== null ? position(ladder.loanCostPercent) : null;
  const leverage = ladder.leverage !== null ? LEVERAGE_COPY[ladder.leverage] : null;

  return (
    <div className="grid lg:grid-cols-12 gap-x-10 gap-y-6">
      <div className="lg:col-span-8">
        <ol aria-label="Return, step by step, as a percentage of the purchase price">
          {ladder.steps.map((step) => {
            const isTotal = step.kind === "total";
            const low = Math.min(step.start, step.end);
            const high = Math.max(step.start, step.end);
            const barColor = isTotal ? (step.key === "capRate" ? COLORS.accent : COLORS.ink) : COLORS.clay;
            return (
              <li key={step.key} className="py-3" style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
                <div className="flex items-baseline justify-between gap-4">
                  <span className="text-sm" style={{ fontFamily: FONT_FAMILY.body, color: isTotal ? COLORS.ink : COLORS.inkMuted, fontWeight: isTotal ? 500 : 400 }}>
                    {isTotal ? STEP_LABEL[step.key] : `Less ${STEP_LABEL[step.key].toLowerCase().replace("hoa", "HOA")}`}
                    {STEP_NOTE[step.key] && <span className="hidden sm:inline text-[14px] font-normal" style={{ color: COLORS.inkFaint }}> · {STEP_NOTE[step.key]}</span>}
                  </span>
                  <span className="tabular-nums whitespace-nowrap shrink-0" style={{ fontFamily: isTotal ? FONT_FAMILY.display : FONT_FAMILY.mono, fontSize: isTotal ? "1.25rem" : "0.875rem", color: isTotal ? COLORS.ink : COLORS.inkMuted }}>
                    {isTotal ? formatPoints(step.percent) : `−${step.percent.toFixed(1)} pts`}
                  </span>
                </div>
                <div className="ws-print-band relative mt-2" style={{ height: isTotal ? 10 : 6, borderRadius: 3, backgroundColor: COLORS.raised }} aria-hidden="true">
                  <div className="ws-grow-clip ws-print-ink absolute inset-0" style={{ ...inkFill(barColor, isTotal ? "#444" : "#888"), clipPath: `inset(0 ${100 - Math.max(position(high), position(low) + 0.4)}% 0 ${position(low)}% round 3px)`, opacity: isTotal ? 1 : 0.75 }} />
                  {loanLeft !== null && <div className="ws-print-ink absolute" style={{ left: `${loanLeft}%`, top: -4, bottom: -4, width: 1, ...inkFill(COLORS.ochre, "#000") }} />}
                </div>
              </li>
            );
          })}
        </ol>
        {ladder.loanCostPercent !== null && (
          <p className="mt-3 flex items-center gap-2 text-[14px]" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
            <span aria-hidden="true" className="ws-print-ink inline-block" style={{ width: 1, height: 12, ...inkFill(COLORS.ochre, "#000") }} />
            Loan cost {formatPoints(ladder.loanCostPercent)}: a year of mortgage payments as a share of the {formatCurrency(financing.loanAmount)} borrowed.
          </p>
        )}
      </div>

      <div className="lg:col-span-4">
        {leverage && ladder.loanCostPercent !== null ? (
          <Notice tone={leverage.tone} title={leverage.headline}>
            <p>{leverage.body}</p>
            <p className="mt-1.5 tabular-nums">Return without a loan {formatPoints(capRate)} · loan cost {formatPoints(ladder.loanCostPercent)}</p>
          </Notice>
        ) : (
          <p className="text-sm leading-relaxed" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
            With no loan in the model there is no borrowing cost to set the return without a loan against.
          </p>
        )}
        <div className="mt-5">
          <SourceNote>
            Every step is a share of the {formatCurrency(assumptions.homeValue)} purchase price, from the rent, empty months, management and cost
            figures used here. The return after costs above uses the total cost to buy instead, so it can sit slightly below the return without a loan.
          </SourceNote>
        </div>
      </div>
    </div>
  );
}
