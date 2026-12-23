"use client";

/**
 * components/dashboard/home/GuidedStart.tsx
 *
 * The first thing a new user is asked on the dashboard home. It goes away
 * once it has been answered or put aside in this browser; the questions stay
 * in reach under Financial decisions and in the decisions view.
 */

import { useEffect, useState } from "react";
import { GUIDE_QUESTION, guideTarget, hasSeenGuide, markGuideSeen } from "../../../lib/decisionGuide";
import { Card } from "../cards";
import GuideChoices from "../decisions/GuideChoices";
import type { PanelProps } from "../PremiumDashboard";
import { TextAction } from "../ui";
import { browserStore } from "../usePersistedAssumptions";

interface GuidedStartProps extends Pick<PanelProps, "tier" | "onNavigate"> {
  /** Told once it is put aside, so the focus has somewhere to go. */
  onDismiss: () => void;
}

export default function GuidedStart({ tier, onNavigate, onDismiss }: GuidedStartProps) {
  // Only this browser knows, so it is read after the page has been put together.
  const [isNew, setIsNew] = useState(false);
  useEffect(() => setIsNew(!hasSeenGuide(browserStore)), []);
  if (!isNew) return null;

  const dismiss = () => {
    markGuideSeen(browserStore);
    setIsNew(false);
    onDismiss();
  };

  return (
    <Card
      titleId="guided-start-title"
      headingLevel={2}
      title={GUIDE_QUESTION}
      description="Pick one and go straight to it. The rest of the dashboard stays where it is."
      action={<TextAction onClick={dismiss} className="no-print">Not now</TextAction>}
      className="no-print"
    >
      <GuideChoices
        tier={tier}
        onChoose={(option) => {
          markGuideSeen(browserStore);
          const { view, decision } = guideTarget(option, tier);
          onNavigate(view, decision ?? undefined);
        }}
      />
    </Card>
  );
}
