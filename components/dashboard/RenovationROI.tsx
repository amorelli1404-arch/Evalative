"use client";

/**
 * components/dashboard/RenovationROI.tsx
 *
 * Renovation return by project type: national-average recoup rates
 * (NATIONAL_ROI_BY_PROJECT) applied to a cost the user can override per
 * project, via calculateProjectROI. Moved here unchanged from the former
 * Financial & ROI tab, whose financing calculator now lives in the
 * Investment model.
 */

import { useState } from "react";
import { NATIONAL_ROI_BY_PROJECT, PROJECT_TYPES, calculateProjectROI, type ProjectType } from "../../lib/premiumTypes";
import { COLORS, FONT_FAMILY } from "./theme";
import { Figure, HAS_DATA_SERVICE, NumberField, SourceNote, ViewHeader, formatCurrency } from "./ui";

export default function RenovationROI() {
  const [customCosts, setCustomCosts] = useState<Partial<Record<ProjectType, number>>>({});
  const projects = PROJECT_TYPES.map((type) => calculateProjectROI(type, customCosts[type])).sort((a, b) => b.roiPercent - a.roiPercent);
  const maxRoi = Math.max(...projects.map((p) => p.roiPercent), 100);

  const breakEven = `${(100 / maxRoi) * 100}%`;

  return (
    <div className="flex flex-col gap-8 lg:gap-10">
      <ViewHeader title="Which projects pay for themselves?">
        Value added at resale as a share of cost, using national-average recoup rates. Enter your own quote for any
        project and its return updates.
      </ViewHeader>

      <div style={{ fontFamily: FONT_FAMILY.body }}>
        {/* Names the mark that runs through every bar below. */}
        <div aria-hidden="true" className="hidden gap-x-8 pb-2 md:grid md:grid-cols-12" style={{ borderBottom: `1px solid ${COLORS.hairline}` }}>
          <div className="relative h-5 md:col-span-5 md:col-start-5">
            <span className="absolute whitespace-nowrap text-[13px] font-semibold" style={{ left: breakEven, transform: "translateX(-50%)", color: COLORS.inkMuted }}>
              Pays for itself
            </span>
          </div>
        </div>
        {projects.map((project) => {
          const recoupsFully = project.roiPercent >= 100;
          return (
            <div key={project.type} className="grid items-center gap-x-8 gap-y-4 py-6 md:grid-cols-12" style={{ borderBottom: `1px solid ${COLORS.hairline}` }}>
              <div className="md:col-span-4">
                <h3 className="text-lg leading-snug" style={{ fontFamily: FONT_FAMILY.display, fontWeight: 700, color: COLORS.ink }}>{project.label}</h3>
                <p className="mt-1 text-[13px]" style={{ color: COLORS.inkMuted }}>
                  National recoup rate {Math.round(NATIONAL_ROI_BY_PROJECT[project.type].recoupRate * 100)}%
                </p>
              </div>
              <div className="md:col-span-5">
                <div className="mb-2 flex items-baseline justify-between gap-4">
                  <Figure size="md" color={recoupsFully ? COLORS.moss : COLORS.ochre}>{project.roiPercent}%</Figure>
                  <span className="text-sm" style={{ color: COLORS.inkMuted }}>{formatCurrency(project.valueAdded)} added</span>
                </div>
                <div className="relative w-full" style={{ height: 6, borderRadius: 6, backgroundColor: COLORS.hairline }}>
                  <div className="ws-grow" style={{ height: 6, borderRadius: 6, width: `${(project.roiPercent / maxRoi) * 100}%`, backgroundColor: recoupsFully ? COLORS.moss : COLORS.ochre }} />
                  <div className="absolute" style={{ left: breakEven, top: -5, width: 2, height: 16, marginLeft: -1, backgroundColor: COLORS.ink, boxShadow: `0 0 0 2px ${COLORS.canvas}` }} title="Break-even (100%)" />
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
      <SourceNote>
        The vertical tick marks break-even (100%): projects to its right add more resale value than they cost. Recoup
        rates are national averages, not local quotes.{HAS_DATA_SERVICE ? " Run an evaluation for this address under Scenarios, Property evaluation." : ""}
      </SourceNote>
    </div>
  );
}
