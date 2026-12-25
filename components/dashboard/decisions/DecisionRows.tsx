/**
 * components/dashboard/decisions/DecisionRows.tsx
 *
 * The four decisions as cards: one under the other on a phone, side by side
 * where there is room, line for line level with each other. Each says what it answers, or leads with the answer
 * itself where the caller has one.
 */

import type { CSSProperties, ReactNode } from "react";
import { GUIDE_OPTIONS, type GuideOption } from "../../../lib/decisionGuide";
import type { DashboardTier } from "../PremiumDashboard";
import { COLORS, TYPE } from "../theme";
import { Icon } from "../workspace/icons";

/** The lines of a card: its name and answer, how far ahead, the figures, their tag. Without an answer, its name and a sentence. */
const ANSWER_ROWS = 5;
const DETAIL_ROWS = 2;

const DECISIONS = GUIDE_OPTIONS.filter((option) => option.choice !== "all");

interface DecisionRowsProps {
  tier: DashboardTier;
  onChoose: (option: GuideOption) => void;
  /** What a card says instead of what it answers. Null leaves it as it is. */
  resultOf?: (option: GuideOption) => ReactNode;
}

export default function DecisionRows({ tier, onChoose, resultOf }: DecisionRowsProps) {
  return (
    <ul className="ws-decision-rows grid gap-2 sm:grid-cols-2 xl:grid-cols-4" style={{ "--ws-card-rows": resultOf ? ANSWER_ROWS : DETAIL_ROWS } as CSSProperties}>
      {DECISIONS.map((option) => (
        <li key={option.choice} className="flex min-w-0">
          <button type="button" onClick={() => onChoose(option)} className="ws-card ws-stage-well flex min-h-[56px] w-full flex-col justify-start px-3.5 py-2.5 text-left sm:py-3">
            <span className="flex w-full items-start justify-between gap-2">
              <span className="min-w-0" style={{ ...TYPE.body, lineHeight: 1.35, fontWeight: 600, color: COLORS.ink }}>{option.label}</span>
              <span aria-hidden="true" className="ws-card-arrow mt-0.5 shrink-0" style={{ color: COLORS.accent }}><Icon name="chevron" size={16} /></span>
            </span>
            {resultOf?.(option) ?? <span className="mt-0.5 block" style={{ ...TYPE.body, lineHeight: 1.4, color: COLORS.inkMuted }}>{option.detail[tier]}</span>}
          </button>
        </li>
      ))}
    </ul>
  );
}
