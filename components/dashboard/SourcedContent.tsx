"use client";

/**
 * components/dashboard/SourcedContent.tsx
 *
 * The one way a section shows sourced data: syncing or failed, loading,
 * could not load, demo (labelled) or live. Figures that loaded before a
 * failed refresh stay, marked as possibly out of date. Pair it with the hooks in
 * usePropertyData.ts so no section decides for itself when sample data may
 * appear or forgets to label it. Another try is offered only for a request
 * that was really made (lib/accountAccess.ts).
 */

import type { ReactNode } from "react";
import { isNotSwitchedOn } from "../../lib/accountAccess";
import { RetryButton } from "./AccountNotice";
import { useConnectedProperty } from "./AssumptionsContext";
import { Notice } from "./cards";
import { DemoNotice, ErrorState, LoadingState } from "./states";
import { COLORS, TYPE } from "./theme";
import { TextAction } from "./ui";
import type { SourcedData, SourcedList } from "./usePropertyData";
import type { PanelProps } from "./PremiumDashboard";
import { noEstimateStep } from "./useValuationEvidence";
import { useOpenProperty } from "./workspace/useOpenProperty";
import { useWorkspace } from "./workspace/WorkspaceProvider";

interface SourcedContentProps<T> {
  sourced: SourcedData<T> | SourcedList<T>;
  /** What is being shown, as it reads mid-sentence: "market data", "the cost index". */
  subject: string;
  /** National figures and a calculator: an example of them is of use beside a home typed in by hand. */
  isForAnyHome?: boolean;
  lines?: number;
  /** A placeholder in the shape of the content, when bars of text are not. */
  skeleton?: ReactNode;
  /** When given, sample data is introduced by a notice with a link to connect a property. */
  onNavigate?: PanelProps["onNavigate"];
  children: (data: T, isDemo: boolean) => ReactNode;
}

function Muted({ children }: { children: ReactNode }) {
  return (
    <p role="status" className="max-w-2xl" style={{ ...TYPE.body, color: COLORS.inkMuted }}>
      {children}
    </p>
  );
}

const capitalise = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

const DEMO_WITHOUT_ACCOUNTS = "These are example figures. They describe the sample property, not a real address.";

interface DemoIntroProps {
  subject: string;
  /** The user's own rows were asked for and did not come. */
  isStandIn: boolean;
  onConnect: () => void;
  onRetry: () => void;
}

/** Says that what follows is an example, why, and the way to the reader's own. */
function DemoIntro({ subject, isStandIn, onConnect, onRetry }: DemoIntroProps) {
  const { accountStatus } = useWorkspace();
  if (accountStatus === "notSwitchedOn") return <DemoNotice className="mb-4 no-print">{DEMO_WITHOUT_ACCOUNTS}</DemoNotice>;
  return (
    <DemoNotice
      className="mb-4 no-print"
      action={
        <>
          <TextAction onClick={onConnect}>Connect a property</TextAction>
          {isStandIn && <TextAction onClick={onRetry}>Try loading mine again</TextAction>}
        </>
      }
    >
      {isStandIn ? `Your own ${subject.replace(/^your /, "")} could not be loaded, so an example is shown. Nothing here is saved to your account.` : undefined}
    </DemoNotice>
  );
}

export default function SourcedContent<T>({ sourced, subject, isForAnyHome = false, lines, skeleton, onNavigate, children }: SourcedContentProps<T>) {
  const { syncFailed } = useConnectedProperty();
  const { canConnect } = useWorkspace();
  const isTypedHome = useOpenProperty().ownRecord !== null;
  const isAccountList = "liveError" in sourced;
  const isStandIn = "liveError" in sourced && Boolean(sourced.liveError);
  const failure = <ErrorState message={`Could not load ${subject} right now.`} actions={<RetryButton onRetry={sourced.refresh} />} />;

  if (sourced.isLoading) return skeleton ?? <LoadingState label={`Loading ${subject}`} lines={lines} />;
  if (sourced.error && sourced.source === "live" && sourced.data !== undefined) {
    return (
      <>
        <Notice role="status" tone="warning" className="mb-4 no-print" title={`${capitalise(subject)} may be out of date`} actions={<RetryButton onRetry={sourced.refresh} />}>
          This is what loaded earlier. The latest refresh did not finish.
        </Notice>
        {children(sourced.data, false)}
      </>
    );
  }
  if (isNotSwitchedOn(sourced.error)) return <Muted>{capitalise(subject)} cannot be shown: live property data is not switched on.</Muted>;
  if (sourced.error) return failure;
  if (sourced.source === "none") {
    return (
      <Muted>
        {syncFailed
          ? `This property's data could not be loaded, so ${subject} cannot be shown.`
          : `This property is still loading. ${capitalise(subject)} will appear here when it finishes.`}
      </Muted>
    );
  }
  // Sample figures about the sample property would read as this home's own.
  if (sourced.isDemo && isTypedHome && !isAccountList && !isForAnyHome) {
    return <Muted>No address has been looked up for this home, so {subject} cannot be shown. {noEstimateStep(canConnect)}</Muted>;
  }
  if (sourced.isDemo && sourced.data === undefined) {
    return <Muted>There are no demo figures to show: include at least one comparable, and put some cash into the purchase.</Muted>;
  }
  if (sourced.data === undefined) return failure;
  return (
    <>
      {sourced.isDemo && onNavigate && <DemoIntro subject={subject} isStandIn={isStandIn} onConnect={() => onNavigate("properties")} onRetry={() => { void sourced.refresh(); }} />}
      {children(sourced.data, sourced.isDemo)}
    </>
  );
}
