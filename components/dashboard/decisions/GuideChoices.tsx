/**
 * components/dashboard/decisions/GuideChoices.tsx
 *
 * The answers to "What are you trying to decide?" as large buttons: the four
 * decisions, and all of them together underneath (lib/decisionGuide.ts).
 */

import { GUIDE_OPTIONS, type GuideOption } from "../../../lib/decisionGuide";
import type { DashboardTier } from "../PremiumDashboard";
import { COLORS, TYPE } from "../theme";

interface GuideChoicesProps {
  tier: DashboardTier;
  onChoose: (option: GuideOption) => void;
}

export default function GuideChoices({ tier, onChoose }: GuideChoicesProps) {
  return (
    <ul className="grid gap-3 sm:grid-cols-2 md:gap-4">
      {GUIDE_OPTIONS.map((option) => (
        <li key={option.choice} className={`min-w-0 ${option.choice === "all" ? "sm:col-span-2" : ""}`}>
          <button type="button" onClick={() => onChoose(option)} className="ws-panel ws-lift ws-path-next flex h-full w-full items-center justify-between gap-4 p-4 text-left md:p-5">
            <span className="min-w-0">
              <span className="block" style={{ ...TYPE.subTitle, color: COLORS.ink }}>{option.label}</span>
              <span className="mt-1 block" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{option.detail[tier]}</span>
            </span>
            <span aria-hidden="true" className="ws-path-arrow shrink-0" style={{ ...TYPE.sectionTitle, color: COLORS.accent }}>→</span>
          </button>
        </li>
      ))}
    </ul>
  );
}
