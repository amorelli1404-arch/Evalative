"use client";

/**
 * components/dashboard/home/GuidedStart.tsx
 *
 * The decision tools on the dashboard home: one question, and a card for each
 * decision, right under the home they are about. A card leads with its answer
 * only when that answer is about the home on screen, or is marked a sample.
 */

import { GUIDE_OPTIONS, GUIDE_QUESTION, guideTarget, markGuideSeen, type GuideOption } from "../../../lib/decisionGuide";
import DecisionRows from "../decisions/DecisionRows";
import DecisionAnswers from "./DecisionAnswers";
import type { PanelProps } from "../PremiumDashboard";
import { COLORS, TYPE } from "../theme";
import { TextAction } from "../ui";
import { browserStore } from "../usePersistedAssumptions";

const EXPLORE_ALL = GUIDE_OPTIONS.find((option) => option.choice === "all");
/** Where the same link leads on Pro, which has no page with all four decisions. */
const FULL_ANALYSIS = "See the full analysis";

const INTRO = {
  home: "Estimates for this home. Choose one for the full analysis.",
  sample: "Answers for a sample home, not yours. Choose one for the full analysis.",
} as const;

interface GuidedStartProps extends Pick<PanelProps, "tier" | "onNavigate"> {
  /** Whose answers there are to show. Null when the home on screen is not the one open. */
  answersFor: "home" | "sample" | null;
}

export default function GuidedStart({ tier, onNavigate, answersFor }: GuidedStartProps) {
  // Pro has no comparison to give an answer from.
  const intro = tier === "max" && answersFor !== null ? INTRO[answersFor] : null;
  const open = (option: GuideOption) => {
    markGuideSeen(browserStore);
    const { view, decision } = guideTarget(option, tier);
    onNavigate(view, decision ?? undefined);
  };
  return (
    <section aria-labelledby="guided-start-title" className="ws-glass ws-stage-card ws-stage-tools no-print">
      <div className="ws-sheet-head flex flex-wrap items-center justify-between gap-x-6">
        <div className="flex flex-wrap items-baseline gap-x-4">
          <h2 id="guided-start-title" style={{ ...TYPE.subTitle, color: COLORS.ink }}>{GUIDE_QUESTION}</h2>
          {intro && <p style={{ ...TYPE.body, color: COLORS.inkMuted }}>{intro}</p>}
        </div>
        {EXPLORE_ALL && <TextAction className="!text-base min-h-[44px]" onClick={() => open(EXPLORE_ALL)}>{tier === "max" ? EXPLORE_ALL.label : FULL_ANALYSIS}</TextAction>}
      </div>
      {intro === null ? <DecisionRows tier={tier} onChoose={open} /> : <DecisionAnswers tier={tier} onChoose={open} />}
    </section>
  );
}
