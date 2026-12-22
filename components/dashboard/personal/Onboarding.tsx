"use client";

/**
 * components/dashboard/personal/Onboarding.tsx
 *
 * The first-time setup, shown on the dashboard itself: six short steps, each
 * of which can be skipped and is saved as the user goes on. Everything typed
 * stays in this browser. When it is shown: setupDisplay in lib/onboarding.ts.
 */

import { useEffect, useRef, useState } from "react";
import { adjacentStep, resumedStep } from "../../../lib/onboarding";
import { ONBOARDING_STEPS, type OnboardingStatus, type OnboardingStep } from "../../../lib/profile";
import BrandWordmark from "../../BrandWordmark";
import { COLORS, TYPE } from "../theme";
import { Meter, SourceNote, TextAction } from "../ui";
import { useProfile } from "../workspace/ProfileProvider";
import { useWorkspace } from "../workspace/WorkspaceProvider";
import { FinancesStep, PropertyStep } from "./PropertySteps";
import { GoalsStep, NameStep, OverviewStep, WorkspaceStep } from "./steps";
import { useSetupHome } from "./useSetup";
import type { SetupSessionState } from "./useSetupSession";

const STEP_TITLE: Record<OnboardingStep, string> = {
  name: "Welcome to your workspace",
  objective: "What you want from it",
  property: "Add a property",
  finances: "Its figures",
  workspace: "Your dashboard layout",
  overview: "Your first overview",
};

interface OnboardingProps {
  setup: SetupSessionState;
  /** The setup is over; says what happened, for the page to announce. */
  onClosed: (message: string) => void;
  onOpenHome: (id: string) => void;
  onExploreSample: () => void;
}

export default function Onboarding({ setup, onClosed, onOpenHome, onExploreSample }: OnboardingProps) {
  const { profile, updateProfile } = useProfile();
  const { records } = useWorkspace();
  const { home, saveHome, saveFigures } = useSetupHome(setup);
  const step = resumedStep(profile.onboarding.step, home !== null);
  const [homeProblem, setHomeProblem] = useState<string | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const shouldFocus = useRef(false);

  // The button that was pressed belongs to the step before, so the focus goes to the new one's title.
  useEffect(() => {
    if (!shouldFocus.current) return;
    shouldFocus.current = false;
    headingRef.current?.focus();
  }, [step]);

  // Shown means open: a home connected in the middle of a step must not take the setup away.
  const { session, setSession } = setup;
  useEffect(() => {
    if (!session.isOpen) setSession({ isOpen: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, when shown; closing sets it back
  }, []);

  const goTo = (next: OnboardingStep) => {
    shouldFocus.current = true;
    setHomeProblem(null);
    setup.setSession({ isOpen: true });
    updateProfile((current) => ({ ...current, onboarding: { status: "started", step: next } }));
  };
  const close = (status: OnboardingStatus, message: string) => {
    updateProfile((current) => ({ ...current, onboarding: { ...current.onboarding, status } }));
    setup.setSession({ isOpen: false, homeId: null });
    onClosed(message);
  };
  const next = () => goTo(adjacentStep(step, 1, home !== null));
  const back = () => goTo(adjacentStep(step, -1, home !== null));
  const place = ONBOARDING_STEPS.indexOf(step) + 1;

  const renderStep = () => {
    switch (step) {
      case "name": return <NameStep onNext={next} onBack={null} />;
      case "objective": return <GoalsStep onNext={next} onBack={back} />;
      // A home saved just now is not in `home` until the next render, so the step after it is named.
      case "property": return <PropertyStep key={home?.id ?? "new"} home={home} otherHomes={records.filter((record) => record.id !== home?.id).length} problem={homeProblem} onProblem={setHomeProblem} onSave={saveHome} onSaved={() => goTo("finances")} onNext={next} onBack={back} />;
      case "finances": return <FinancesStep key={home?.id ?? "none"} home={home} onSave={saveFigures} onNext={next} onBack={back} />;
      case "workspace": return <WorkspaceStep onNext={next} onBack={back} />;
      case "overview": return (
        <OverviewStep
          home={home}
          onBack={back}
          onFixHome={() => goTo("property")}
          onDone={() => close("done", "Setup finished. You can change any of it under Your workspace.")}
          onOpenHome={(id) => {
            close("done", "Setup finished.");
            onOpenHome(id);
          }}
        />
      );
    }
  };

  return (
    <section aria-labelledby="setup-title" className="ws-enter ws-panel no-print p-4 md:p-6">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
        <BrandWordmark height={18} onDark />
        <TextAction onClick={() => close("dismissed", "Setup put away. You can start it again under Your workspace.")}>Finish later</TextAction>
      </div>
      <p className="mb-2" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>Step {place} of {ONBOARDING_STEPS.length}</p>
      <div aria-hidden="true" className="mb-6"><Meter thin percent={(place / ONBOARDING_STEPS.length) * 100} /></div>
      <h3 ref={headingRef} id="setup-title" tabIndex={-1} className="mb-5" style={{ ...TYPE.sectionTitle, color: COLORS.ink, outline: "none" }}>
        {STEP_TITLE[step]}<span className="sr-only">, step {place} of {ONBOARDING_STEPS.length}</span>
      </h3>
      <div key={step} className="ws-enter">{renderStep()}</div>
      <div className="mt-6 pt-4 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2" style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
        <SourceNote>What you save here is kept in this browser. Nothing is sent anywhere unless you choose to look up an address.</SourceNote>
        {records.length === 0 && <TextAction onClick={onExploreSample}>Explore the sample analysis</TextAction>}
      </div>
    </section>
  );
}
