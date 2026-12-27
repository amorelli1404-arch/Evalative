"use client";

/** components/dashboard/today/SetupPath.tsx: the short way in while there are no market records: sales, a listing, a valuation. */

import { setupSteps, type SetupCounts, type SetupStep, type SetupStepKey } from "../../../lib/agency/setupSteps";
import { Card, SecondaryButton } from "../cards";
import { COLORS, TYPE } from "../theme";
import { Icon } from "../workspace/icons";
import type { TodayActions } from "./useTodayActions";

function StepRow({ step, onStart }: { step: SetupStep; onStart: () => void }) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-3" style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
      <div className="min-w-0 flex-1 basis-56">
        <p style={{ ...TYPE.body, fontWeight: 600, color: step.isDone ? COLORS.inkMuted : COLORS.ink }}>{step.label}</p>
        {!step.isDone && <p style={{ ...TYPE.body, color: COLORS.inkMuted }}>{step.detail}</p>}
      </div>
      {step.isDone
        ? <p className="inline-flex items-center gap-2" style={{ ...TYPE.body, color: COLORS.moss }}><Icon name="check" size={18} />Done</p>
        : <SecondaryButton size="md" className="no-print" onClick={onStart}>{step.action}</SecondaryButton>}
    </li>
  );
}

export default function SetupPath({ counts, actions }: { counts: SetupCounts; actions: TodayActions }) {
  const start: Record<SetupStepKey, () => void> = { sales: actions.openMarket, listing: actions.newListing, valuation: actions.newValuation };
  return (
    <Card headingLevel={2} titleId="setup-title" title="Start here" description="Your dashboard fills in from your own records.">
      <ol>{setupSteps(counts).map((step) => <StepRow key={step.key} step={step} onStart={start[step.key]} />)}</ol>
    </Card>
  );
}
