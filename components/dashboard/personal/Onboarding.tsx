"use client";

/**
 * components/dashboard/personal/Onboarding.tsx
 *
 * The first-time setup, shown on the dashboard itself: six short steps, each
 * of which can be skipped and is saved as the user goes on. The home comes
 * first, by its address where one can be looked up. Everything else typed
 * stays in this browser. When it is shown: setupDisplay in lib/setupSession.ts.
 */

import { useEffect, useRef, useState } from "react";
import { adjacentStep, resumedStep } from "../../../lib/onboarding";
import { FIRST_STEP, ONBOARDING_STEPS, type OnboardingStatus, type OnboardingStep } from "../../../lib/profile";
import BrandWordmark from "../../BrandWordmark";
import { COLORS, TYPE } from "../theme";
import { Meter, SourceNote, TextAction } from "../ui";
import { useProfile } from "../workspace/ProfileProvider";
import { useWorkspace } from "../workspace/WorkspaceProvider";
import { useConnectedProperty } from "../AssumptionsContext";
import ConnectPropertyCard from "../ConnectPropertyCard";
import { FinancesStep, LookedUpFinancesStep, PropertyStep } from "./PropertySteps";
import { GoalsStep, NameStep, OverviewStep, WorkspaceStep } from "./steps";
import { useSetupHome } from "./useSetup";
import type { SetupSessionState } from "./useSetupSession";

const STEP_TITLE: Record<OnboardingStep, string> = {
  property: "Add a property",
  finances: "Now add your numbers",
  name: "Your name",
  objective: "What you want from your workspace",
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
  const { records, canConnect } = useWorkspace();
  const connectedProperty = useConnectedProperty();
  const { property, closeAdded } = connectedProperty;
  const { home, saveHome, saveFigures } = useSetupHome(setup);
  // A home typed into this setup comes before one that happens to be open.
  const lookedUp = home === null && property?.data_sync_status === "synced" ? property : null;
  const hasHome = home !== null || lookedUp !== null;
  const step = resumedStep(profile.onboarding, hasHome);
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
    if (session.isOpen) return;
    setSession({ isOpen: true });
    // Come back to with no home yet, it starts at the address again, whichever step was reached before.
    if (records.length === 0) updateProfile((current) => ({ ...current, onboarding: { ...current.onboarding, step: FIRST_STEP } }));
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
    closeAdded();
    onClosed(message);
  };
  const next = () => goTo(adjacentStep(step, 1, hasHome));
  const back = () => goTo(adjacentStep(step, -1, hasHome));
  const place = ONBOARDING_STEPS.indexOf(step) + 1;

  const renderStep = () => {
    switch (step) {
      case "name": return <NameStep onNext={next} onBack={back} />;
      case "objective": return <GoalsStep onNext={next} onBack={back} />;
      // A home saved just now is not in `home` until the next render, so the step after it is named.
      case "property": return <PropertyStep key={home?.id ?? "new"} home={home} lookedUp={lookedUp} otherHomes={records.filter((record) => record.id !== home?.id).length} problem={homeProblem} onProblem={setHomeProblem} onSave={saveHome} onSaved={() => goTo("finances")} onNext={next} onBack={null} />;
      case "finances": return lookedUp ? <LookedUpFinancesStep key={lookedUp.id} property={lookedUp} onNext={next} onBack={back} /> : <FinancesStep key={home?.id ?? "none"} home={home} onSave={saveFigures} onNext={next} onBack={back} />;
      case "workspace": return <WorkspaceStep onNext={next} onBack={back} />;
      case "overview": return (
        <OverviewStep
          home={home}
          lookedUp={lookedUp}
          onBack={back}
          onFixHome={() => goTo("property")}
          onDone={() => close("done", "Setup finished. You can change any of it under Your settings.")}
          onOpenHome={(id) => {
            close("done", "Setup finished.");
            onOpenHome(id);
          }}
        />
      );
    }
  };

  return (
    <section aria-labelledby="setup-title" className="ws-enter ws-panel no-print p-4 md:p-5">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
        <BrandWordmark height={18} onDark />
        <TextAction onClick={() => close("dismissed", "Setup put away. You can start it again under Your settings.")}>Finish later</TextAction>
      </div>
      {/* Skipping the home must not hide where it goes in. What is found is shown on the home's own step. */}
      {canConnect && !hasHome && step !== FIRST_STEP && (
        <div className="mb-6 pb-5" style={{ borderBottom: `1px solid ${COLORS.hairline}` }}>
          <ConnectPropertyCard connectedProperty={connectedProperty} title="Add your home" onFound={() => goTo(FIRST_STEP)} />
        </div>
      )}
      <p className="mb-2" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>Step {place} of {ONBOARDING_STEPS.length}</p>
      <div aria-hidden="true" className="mb-6"><Meter thin percent={(place / ONBOARDING_STEPS.length) * 100} /></div>
      <h3 ref={headingRef} id="setup-title" tabIndex={-1} className="mb-5" style={{ ...TYPE.sectionTitle, color: COLORS.ink, outline: "none" }}>
        {STEP_TITLE[step]}<span className="sr-only">, step {place} of {ONBOARDING_STEPS.length}</span>
      </h3>
      <div key={step} className="ws-enter">{renderStep()}</div>
      <div className="mt-6 pt-4 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2" style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
        <SourceNote>{canConnect ? "An address you look up, and its mortgage, are saved to your account. Everything else you type here is kept in this browser." : "What you save here is kept in this browser. Nothing is sent anywhere."}</SourceNote>
        {records.length === 0 && <TextAction onClick={onExploreSample}>Explore the sample analysis</TextAction>}
      </div>
    </section>
  );
}
