"use client";

/**
 * components/dashboard/today/SetupChecklist.tsx
 *
 * What a new agency's owner does first: the logo, an agent, a valuation. It
 * goes away by itself when all of it is done, or when it is put off.
 */

import { useEffect } from "react";
import { setupSteps, type SetupStep, type SetupStepKey } from "../../../lib/agency/setupSteps";
import { useAgencyAccount } from "../agency/AgencyAccountProvider";
import { useAgency } from "../agency/AgencyProvider";
import { usePutOff } from "../agency/usePutOff";
import { Card, SecondaryButton } from "../cards";
import type { PanelProps } from "../PremiumDashboard";
import { COLORS, TYPE } from "../theme";
import { TextAction } from "../ui";
import { Icon } from "../workspace/icons";
import type { TodayActions } from "./useTodayActions";

/** The open page (PremiumDashboard.tsx), where the focus goes when the card leaves. */
const PAGE_ID = "workspace-content";

function StepRow({ step, onStart }: { step: SetupStep; onStart: () => void }) {
  return (
    <li className="py-3 flex flex-wrap items-center justify-between gap-x-6 gap-y-2" style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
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

export default function SetupChecklist({ actions, onNavigate }: { actions: TodayActions } & Pick<PanelProps, "onNavigate">) {
  const { state } = useAgencyAccount();
  const { valuations, isSample } = useAgency();
  const { isPutOff, putOff } = usePutOff(`setup:${state?.agency?.id ?? "none"}`);
  const steps = setupSteps(state, isSample ? 0 : valuations.length);
  const doneCount = steps.filter((step) => step.isDone).length;
  const isFinished = steps.length > 0 && doneCount === steps.length;

  // Remembered, or the card would come back when an invitation runs out or the only valuation is removed.
  useEffect(() => {
    if (isFinished && !isPutOff) putOff();
  });

  if (steps.length === 0 || isFinished || isPutOff) return null;

  const start: Record<SetupStepKey, () => void> = {
    logo: () => onNavigate("agency_details"),
    invite: () => onNavigate("team"),
    valuation: actions.newValuation,
  };
  const later = () => {
    putOff();
    document.getElementById(PAGE_ID)?.focus({ preventScroll: true });
  };
  return (
    <Card headingLevel={2} titleId="setup-title" title="Set up your agency" description={`${doneCount} of ${steps.length} done.`} action={<TextAction className="no-print" onClick={later}>Not now</TextAction>}>
      <ol>{steps.map((step) => <StepRow key={step.key} step={step} onStart={start[step.key]} />)}</ol>
    </Card>
  );
}
