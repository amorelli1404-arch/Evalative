"use client";

/**
 * components/dashboard/listings/ListingSteps.tsx
 *
 * What an active listing asks for next, each step with its reason and figures
 * (lib/listingActions.ts), and the way to make one the next task. A listing
 * has one task at a time, so replacing one asks first.
 */

import { useRef, useState } from "react";
import type { ListingAction } from "../../../lib/listingActions";
import type { Listing } from "../../../lib/listings";
import { SecondaryButton } from "../cards";
import { COLORS, TYPE } from "../theme";
import { TextAction } from "../ui";
import type { PatchListing } from "./useListingDesk";

const BODY = { ...TYPE.body, color: COLORS.ink } as const;

interface StepTaskProps {
  action: ListingAction;
  listing: Listing;
  onPatch: PatchListing;
}

export function StepTask({ action, listing, onPatch }: StepTaskProps) {
  const [isAsking, setIsAsking] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const { nextTask } = listing;
  // The button that was pressed is gone, so what took its place gets the focus.
  const focusSoon = () => window.requestAnimationFrame(() => rootRef.current?.querySelector<HTMLElement>("button, [tabindex]")?.focus());
  const save = () => {
    setProblem(onPatch(() => ({ nextTask: action.task, nextTaskOn: action.dueOn }), `Next task: ${action.task}.`));
    setIsAsking(false);
    focusSoon();
  };
  const ask = (isOpen: boolean) => {
    setIsAsking(isOpen);
    focusSoon();
  };
  return (
    <div ref={rootRef} className="no-print min-w-0">
      {nextTask === action.task ? <p tabIndex={-1} style={{ ...TYPE.body, color: COLORS.inkMuted }}>This is the next task.</p> : isAsking ? (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <p role="alert" className="min-w-0 break-words" style={BODY}>The next task is &quot;{nextTask}&quot;. Replace it?</p>
          <SecondaryButton size="md" onClick={save}>Replace it</SecondaryButton>
          <TextAction className="min-h-[44px] text-[16px]" onClick={() => ask(false)}>Keep it</TextAction>
        </div>
      ) : <SecondaryButton size="md" ariaLabel={`Make this the next task: ${action.task}`} onClick={() => (nextTask === "" ? save() : ask(true))}>Make this the next task</SecondaryButton>}
      {problem && <p role="alert" className="mt-1" style={{ ...TYPE.body, color: COLORS.clay }}>{problem}</p>}
    </div>
  );
}

export default function ListingSteps({ steps, listing, onPatch }: { steps: readonly ListingAction[] } & Omit<StepTaskProps, "action">) {
  if (steps.length === 0) return null;
  // The reasons can name an offer and its amount, so they stay off a printed page.
  return (
    <section aria-labelledby="listing-steps-title" className="no-print">
      <h4 id="listing-steps-title" className="mb-1" style={{ ...TYPE.subTitle, color: COLORS.ink }}>Worth doing now</h4>
      <ul>
        {steps.map((action) => (
          <li key={action.kind} className="flex flex-col gap-3 py-3 lg:flex-row lg:items-start lg:justify-between lg:gap-x-6" style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
            <div className="min-w-0 max-w-2xl">
              <p style={{ ...BODY, fontWeight: 600 }}>{action.title}</p>
              <p className="mt-0.5 break-words" style={{ ...TYPE.body, color: COLORS.inkMuted }}>{action.reason}</p>
            </div>
            <div className="lg:shrink-0 lg:max-w-sm"><StepTask action={action} listing={listing} onPatch={onPatch} /></div>
          </li>
        ))}
      </ul>
    </section>
  );
}
