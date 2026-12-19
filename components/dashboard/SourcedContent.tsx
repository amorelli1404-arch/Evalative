"use client";

/**
 * components/dashboard/SourcedContent.tsx
 *
 * The one way a section shows sourced data: syncing or failed, loading,
 * could not load, demo (labelled) or live. Pair it with the hooks in
 * usePropertyData.ts so no section decides for itself when demo data may
 * appear or forgets to label it.
 */

import type { ReactNode } from "react";
import { useConnectedProperty } from "./AssumptionsContext";
import { DemoNotice, ErrorState, LoadingState } from "./states";
import { COLORS, FONT_FAMILY } from "./theme";
import { TextAction } from "./ui";
import type { SourcedData, SourcedList } from "./usePropertyData";
import type { PanelProps } from "./PremiumDashboard";

interface SourcedContentProps<T> {
  sourced: SourcedData<T> | SourcedList<T>;
  /** What is being shown, as it reads mid-sentence: "market data", "the cost index". */
  subject: string;
  lines?: number;
  /** When given, demo data is introduced by a notice with a link to connect a property. */
  onNavigate?: PanelProps["onNavigate"];
  children: (data: T, isDemo: boolean) => ReactNode;
}

function Muted({ children }: { children: ReactNode }) {
  return (
    <p role="status" className="text-sm leading-relaxed max-w-2xl" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
      {children}
    </p>
  );
}

const capitalise = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

export default function SourcedContent<T>({ sourced, subject, lines, onNavigate, children }: SourcedContentProps<T>) {
  const { syncFailed } = useConnectedProperty();
  const isStandIn = "liveError" in sourced && Boolean(sourced.liveError);

  if (sourced.isLoading) return <LoadingState label={`Loading ${subject}`} lines={lines} />;
  if (sourced.error) {
    return <ErrorState message={`Could not load ${subject} right now.`} onRetry={() => { void sourced.refresh(); }} />;
  }
  if (sourced.source === "none") {
    return (
      <Muted>
        {syncFailed
          ? `This property's data could not be loaded, so ${subject} cannot be shown.`
          : `This property is still syncing. ${capitalise(subject)} will appear here when it finishes.`}
      </Muted>
    );
  }
  if (sourced.isDemo && sourced.data === undefined) {
    return <Muted>There are no demo figures to show: include at least one comparable, and put some cash into the purchase.</Muted>;
  }
  if (sourced.data === undefined) {
    return <ErrorState message={`Could not load ${subject} right now.`} onRetry={() => { void sourced.refresh(); }} />;
  }
  return (
    <>
      {sourced.isDemo && onNavigate && (
        <div className="mb-8 no-print">
          <DemoNotice>{isStandIn ? `Your own ${subject.replace(/^your /, "")} could not be loaded, so an example is shown. Nothing here is saved to your account.` : undefined}</DemoNotice>
          <div className="mt-2 ml-4 flex flex-wrap gap-x-6">
            <TextAction onClick={() => onNavigate("properties")}>Connect a property</TextAction>
            {isStandIn && <TextAction onClick={() => { void sourced.refresh(); }}>Try loading mine again</TextAction>}
          </div>
        </div>
      )}
      {children(sourced.data, sourced.isDemo)}
    </>
  );
}
