"use client";

/**
 * components/dashboard/home/StartActions.tsx
 *
 * What someone without a home here can do next: add their own, or look
 * around the sample first. Everything else that used to ask for attention on
 * its own (the workspace setup, who the dashboard is for, the tour) waits
 * under those two as plain links.
 */

import type { ReactNode } from "react";
import { SecondaryButton } from "../cards";
import { COLORS } from "../theme";
import { PrimaryButton, TextAction } from "../ui";

/** A quiet link at the size of the text around it, tall enough for a finger. */
export const QUIET_LINK = "!text-base min-h-[44px]";

interface StartActionsProps {
  onAddHome: () => void;
  onExploreSample: () => void;
  /** Null where adding a home already means typing in its figures. */
  onUseOwnFigures: (() => void) | null;
  onSetUp: () => void;
  /** Null once the full name is known. */
  onAddName: (() => void) | null;
  onStartTour?: () => void;
  /** The Homeowner or Agency choice. */
  roleSwitch: ReactNode;
}

export default function StartActions({ onAddHome, onExploreSample, onUseOwnFigures, onSetUp, onAddName, onStartTour, roleSwitch }: StartActionsProps) {
  return (
    <>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
        <PrimaryButton onClick={onAddHome}>Add your own home</PrimaryButton>
        <SecondaryButton size="md" onClick={onExploreSample}>Open the sample analysis</SecondaryButton>
        {onUseOwnFigures && <TextAction className={QUIET_LINK} onClick={onUseOwnFigures}>Use your own figures</TextAction>}
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-1 pt-3" style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
        {roleSwitch}
        <TextAction className={QUIET_LINK} onClick={onSetUp}>Set up my workspace</TextAction>
        {onStartTour && <TextAction className={QUIET_LINK} onClick={onStartTour}>Take the tour</TextAction>}
        {onAddName && <TextAction className={QUIET_LINK} onClick={onAddName}>Add your full name</TextAction>}
      </div>
    </>
  );
}
