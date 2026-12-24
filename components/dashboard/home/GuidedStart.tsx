"use client";

/**
 * components/dashboard/home/GuidedStart.tsx
 *
 * The decision tools on the dashboard home: one question, and a row for each
 * answer to it, right under the home they are about.
 */

import { GUIDE_OPTIONS, GUIDE_QUESTION, guideTarget, markGuideSeen, type GuideOption } from "../../../lib/decisionGuide";
import DecisionRows from "../decisions/DecisionRows";
import type { PanelProps } from "../PremiumDashboard";
import { COLORS, TYPE } from "../theme";
import { TextAction } from "../ui";
import { browserStore } from "../usePersistedAssumptions";

const EXPLORE_ALL = GUIDE_OPTIONS.find((option) => option.choice === "all");
/** Where the same link leads on Pro, which has no page with all four decisions. */
const FULL_ANALYSIS = "See the full analysis";

export default function GuidedStart({ tier, onNavigate }: Pick<PanelProps, "tier" | "onNavigate">) {
  const open = (option: GuideOption) => {
    markGuideSeen(browserStore);
    const { view, decision } = guideTarget(option, tier);
    onNavigate(view, decision ?? undefined);
  };
  return (
    <section aria-labelledby="guided-start-title" className="ws-glass ws-stage-card ws-stage-tools no-print">
      <div className="mb-1 flex flex-wrap items-center justify-between gap-x-6">
        <h2 id="guided-start-title" style={{ ...TYPE.subTitle, color: COLORS.ink }}>{GUIDE_QUESTION}</h2>
        {EXPLORE_ALL && <TextAction className="min-h-[44px]" onClick={() => open(EXPLORE_ALL)}>{tier === "max" ? EXPLORE_ALL.label : FULL_ANALYSIS}</TextAction>}
      </div>
      <DecisionRows tier={tier} onChoose={open} />
    </section>
  );
}
