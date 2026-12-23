"use client";

/**
 * components/dashboard/ModelWorkspace.tsx
 *
 * The investment model as one place to work: the inputs, and the results
 * they add up to. From the desktop width up the results stay in view beside
 * the inputs; below it they sit above the first group. The Investment view
 * and the simulator both open with it, so the two can never disagree.
 */

import type { ReactNode } from "react";
import { useAssumptions } from "./AssumptionsContext";
import ModelInputs from "./ModelInputs";
import ModelResults, { ResultAnnouncement } from "./ModelResults";
import type { WorkspaceMetrics } from "./useWorkspaceMetrics";

export default function ModelWorkspace({ metrics, resultsFooter }: { metrics: WorkspaceMetrics; resultsFooter?: ReactNode }) {
  const { assumptions } = useAssumptions();
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_316px] 2xl:grid-cols-[minmax(0,1fr)_352px]">
      <div data-guide="model-inputs" className="min-w-0"><ModelInputs metrics={metrics} /></div>
      <div data-guide="model-results" className="ws-results min-w-0 order-first lg:order-none"><ModelResults metrics={metrics} footer={resultsFooter} /></div>
      <ResultAnnouncement output={metrics.baseCase} holdingYears={assumptions.holdingYears} />
    </div>
  );
}
