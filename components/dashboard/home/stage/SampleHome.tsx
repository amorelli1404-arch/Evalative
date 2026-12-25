"use client";

/** The sample home, first on the page while it is the one open: its name, what it is, and its four key figures. */

import { DEMO_SUBJECT } from "../../../../lib/demo/demoSubject";
import { describeHome } from "../../../../lib/dashboardHome";
import { startingKind } from "../../../../lib/ownFigures";
import { useAssumptions } from "../../AssumptionsContext";
import { useInputProvenance } from "../../Lever";
import type { PanelProps } from "../../PremiumDashboard";
import { StatusDot } from "../../states";
import { COLORS, TYPE } from "../../theme";
import { useWorkspaceMetrics } from "../../useWorkspaceMetrics";
import { FactsPanel } from "./HomeFacts";
import { sampleFigures } from "./sampleFigures";
import { StageChip, StageTitle } from "./StageHeader";

export default function SampleHome({ onNavigate }: Pick<PanelProps, "onNavigate">) {
  const { assumptions } = useAssumptions();
  const provenance = useInputProvenance();
  const metrics = useWorkspaceMetrics();
  const { label, propertyType, bedrooms, bathrooms } = DEMO_SUBJECT;
  const figures = sampleFigures({ metrics, monthlyRent: assumptions.monthlyRent, kindOf: (origin) => startingKind(origin, provenance, true), onNavigate });
  return (
    <>
      <div className="ws-stage-header ws-glass ws-stage-card">
        <div className="min-w-0">
          <StageTitle id="stage-title">{label}</StageTitle>
          <p className="mt-2" style={{ ...TYPE.body, fontSize: "1.125rem", color: COLORS.ink }}>{describeHome({ propertyType, bedrooms, bathrooms, livingAreaSqft: assumptions.livingAreaSqft })}</p>
        </div>
        <div className="ws-in-up flex flex-wrap items-center gap-2">
          <StageChip><StatusDot color={COLORS.ochre} />Example home</StageChip>
          <span className="no-print"><StageChip>Example photo</StageChip></span>
        </div>
      </div>
      <FactsPanel figures={figures} basis={null} />
    </>
  );
}
