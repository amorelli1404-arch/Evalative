"use client";

/** components/dashboard/agencyAssistant/ReadyReviews.tsx: on the Dashboard, the scheduled reviews that are ready. Nothing is drawn while there are none. */

import { ABOUT_NOTHING } from "../../../lib/agencyAssistant/ask";
import { dueRoutines } from "../../../lib/agencyAssistant/schedule";
import { SecondaryButton } from "../cards";
import type { PanelProps } from "../PremiumDashboard";
import { COLORS, TYPE } from "../theme";
import { useAssistantShortcuts, useSchedule } from "./useAssistant";

export default function ReadyReviews({ today, onNavigate }: { today: string } & Pick<PanelProps, "onNavigate">) {
  const { choices } = useSchedule();
  const { answer } = useAssistantShortcuts(onNavigate);
  const due = dueRoutines(choices, today);
  if (due.length === 0) return null;
  return (
    <section aria-label="Scheduled reviews" className="ws-panel no-print flex flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-2 md:px-5">
      <p style={{ ...TYPE.body, color: COLORS.ink }}>Ready for you to review</p>
      <div className="flex flex-wrap gap-2">{due.map(({ topic, label }) => <SecondaryButton key={topic} size="md" onClick={() => answer(topic, ABOUT_NOTHING)}>{label}</SecondaryButton>)}</div>
    </section>
  );
}
