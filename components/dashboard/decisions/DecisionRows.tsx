/**
 * components/dashboard/decisions/DecisionRows.tsx
 *
 * The four decisions as compact rows: one under the other on a phone, side by
 * side where there is room.
 */

import { GUIDE_OPTIONS, type GuideOption } from "../../../lib/decisionGuide";
import type { DashboardTier } from "../PremiumDashboard";
import { COLORS, TYPE } from "../theme";
import { Icon } from "../workspace/icons";

const DECISIONS = GUIDE_OPTIONS.filter((option) => option.choice !== "all");

interface DecisionRowsProps {
  tier: DashboardTier;
  onChoose: (option: GuideOption) => void;
}

export default function DecisionRows({ tier, onChoose }: DecisionRowsProps) {
  return (
    <ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
      {DECISIONS.map((option) => (
        <li key={option.choice} className="flex min-w-0">
          <button type="button" onClick={() => onChoose(option)} className="ws-card ws-stage-well flex min-h-[56px] w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left">
            <span className="min-w-0">
              <span className="block" style={{ ...TYPE.body, lineHeight: 1.35, fontWeight: 600, color: COLORS.ink }}>{option.label}</span>
              <span className="mt-0.5 block" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{option.detail[tier]}</span>
            </span>
            <span aria-hidden="true" className="ws-card-arrow shrink-0" style={{ color: COLORS.accent }}><Icon name="chevron" size={16} /></span>
          </button>
        </li>
      ))}
    </ul>
  );
}
