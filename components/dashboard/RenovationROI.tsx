"use client";

/**
 * components/dashboard/RenovationROI.tsx
 *
 * Renovation return by project type: national-average recoup rates
 * (NATIONAL_ROI_BY_PROJECT) applied to a cost the user can override per
 * project, via calculateProjectROI. Moved here unchanged from the former
 * Financial & ROI tab, whose financing calculator now lives in the
 * Investment model. The quotes and photos belong to the home that is open.
 */

import { useEffect, useState } from "react";
import { readKitchenPlan, writeAfterPhotoKind, type AfterPhotoKind } from "../../lib/kitchenRenovation/planStorage";
import { NATIONAL_ROI_BY_PROJECT, PROJECT_TYPES, calculateProjectROI, type ProjectType } from "../../lib/premiumTypes";
import BeforeAfterPhotos from "./BeforeAfterPhotos";
import RenovationPlan from "./RenovationPlan";
import RenovationStakes from "./RenovationStakes";
import { COLORS, FONT_FAMILY } from "./theme";
import { NumberField, SectionHeader, SourceNote, TextAction, formatCurrency } from "./ui";
import { browserStore } from "./usePersistedAssumptions";
import type { PanelProps } from "./PremiumDashboard";
import { useOpenProperty } from "./workspace/useOpenProperty";

/** What the second photo shows, kept with the home's kitchen plan so both renovation views agree. The sample keeps nothing. */
function useAfterPhotoKind(propertyId: string | null) {
  const [kind, setKind] = useState<AfterPhotoKind | undefined>(undefined);
  const [problem, setProblem] = useState<string | null>(null);
  useEffect(() => {
    setKind(propertyId === null ? undefined : readKitchenPlan(browserStore, propertyId)?.afterPhotoKind);
  }, [propertyId]);
  const change = (next: AfterPhotoKind | undefined) => {
    setKind(next);
    const isKept = propertyId === null || writeAfterPhotoKind(browserStore, propertyId, next);
    setProblem(isKept ? null : "This browser did not save what the second photo shows, because its storage is full or blocked.");
  };
  return { kind, change, problem };
}

type RenovationROIProps = Partial<Pick<PanelProps, "onNavigate">>;

export default function RenovationROI(props: RenovationROIProps) {
  const { id } = useOpenProperty();
  return <RenovationReturn key={id ?? "sample"} propertyId={id} {...props} />;
}

function RenovationReturn({ propertyId, onNavigate }: RenovationROIProps & { propertyId: string | null }) {
  const photoKind = useAfterPhotoKind(propertyId);
  const [customCosts, setCustomCosts] = useState<Partial<Record<ProjectType, number>>>({});
  const projects = PROJECT_TYPES.map((type) => calculateProjectROI(type, customCosts[type])).sort((a, b) => b.roiPercent - a.roiPercent);
  const maxRoi = Math.max(...projects.map((p) => p.roiPercent), 100);

  return (
    <div className="flex flex-col gap-10">
      <SectionHeader
        className="max-w-3xl"
        level="view"
        eyebrow="Renovation return"
        title="Which projects pay for themselves?"
        description="Value added at resale as a share of cost, using national-average recoup rates. Enter your own quote for any project and its return updates."
      />

      <div style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
        {projects.map((project) => {
          const recoupsFully = project.roiPercent >= 100;
          return (
            <div key={project.type} className="grid md:grid-cols-12 gap-x-8 gap-y-4 py-6 items-center" style={{ borderBottom: `1px solid ${COLORS.hairline}` }}>
              <div className="md:col-span-4">
                <span className="block text-lg" style={{ fontFamily: FONT_FAMILY.display, fontWeight: 600, letterSpacing: "-0.02em", color: COLORS.ink }}>{project.label}</span>
                <span className="block text-[13px] mt-1" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
                  National recoup rate {Math.round(NATIONAL_ROI_BY_PROJECT[project.type].recoupRate * 1000) / 10}% ·{" "}
                  <a href={NATIONAL_ROI_BY_PROJECT[project.type].source.url} target="_blank" rel="noopener noreferrer" className="ws-link" style={{ color: COLORS.inkMuted }}>
                    {NATIONAL_ROI_BY_PROJECT[project.type].source.name}
                  </a>
                </span>
              </div>
              <div className="md:col-span-5">
                <div className="flex items-baseline justify-between mb-2">
                  <span className="text-2xl" style={{ fontFamily: FONT_FAMILY.display, fontWeight: 600, letterSpacing: "-0.02em", color: recoupsFully ? COLORS.moss : COLORS.ochre }}>
                    {project.roiPercent}%
                  </span>
                  <span className="text-[13px]" style={{ fontFamily: FONT_FAMILY.mono, color: COLORS.inkMuted }}>
                    {formatCurrency(project.valueAdded)} added
                  </span>
                </div>
                <div className="relative w-full" style={{ height: 4, backgroundColor: COLORS.hairline }}>
                  <div className="ws-grow" style={{ height: 4, width: `${(project.roiPercent / maxRoi) * 100}%`, backgroundColor: recoupsFully ? COLORS.moss : COLORS.ochre }} />
                  <div className="absolute" style={{ left: `${(100 / maxRoi) * 100}%`, top: -4, width: 1, height: 12, backgroundColor: COLORS.ink }} title="Break-even (100%)" />
                </div>
              </div>
              <div className="md:col-span-3">
                <NumberField
                  label="Your cost estimate ($)"
                  value={project.costEstimate}
                  step={500}
                  min={0}
                  onChange={(v) => setCustomCosts((prev) => ({ ...prev, [project.type]: v }))}
                />
              </div>
            </div>
          );
        })}
      </div>
      {onNavigate && (
        <div className="no-print -mt-4 flex flex-wrap items-baseline gap-x-4 gap-y-1">
          <p className="text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>Planning a kitchen? Price it item by item and compare finishes.</p>
          <TextAction onClick={() => onNavigate("kitchen")}>Open the kitchen cost estimate</TextAction>
        </div>
      )}
      <RenovationPlan />
      <BeforeAfterPhotos propertyId={propertyId} kind={photoKind.kind} onKind={photoKind.change} kindProblem={photoKind.problem} />
      <RenovationStakes projects={projects} />
      <SourceNote>
        The vertical line marks break-even (100%): projects to its right add more resale value than they cost. Recoup
        rates and starting costs are published US national averages, named under each project. The landscape figure is an estimate by landscape
        professionals and REALTORS, not a record of sales. None are local quotes — connect a real property for this address's own figures under Scenarios → Real-data evaluation.
      </SourceNote>
    </div>
  );
}
