"use client";

/**
 * components/dashboard/kitchen/KitchenRenovation.tsx
 *
 * The kitchen renovation view: photos, the user's assessment and
 * measurements, renovation choices, a deterministic cost estimate, value
 * impact, timeline, comparison and a printable report. It holds the state
 * and passes it to the stage components; every figure is computed in
 * lib/kitchenRenovation.
 *
 * Not built, and stated as such on screen: automatic photo analysis and
 * generated before/after images. Both need a paid AI service.
 */

import dynamic from "next/dynamic";
import { useEffect, useMemo, useRef, useState } from "react";
import { calculateKitchenEstimate, type EstimateAdjustments, type KitchenConfig, type KitchenMeasurements, type LineOverride } from "../../../lib/kitchenRenovation/estimate";
import type { PriceId } from "../../../lib/kitchenRenovation/pricing";
import { DEFAULT_ADJUSTMENTS, EMPTY_ASSESSMENT, SCOPE_PRESETS, matchScope, type KitchenAssessment } from "../../../lib/kitchenRenovation/presets";
import { isStateCode, stateLaborAdjustmentPercent, type StateCode } from "../../../lib/kitchenRenovation/stateLabor";
import { readKitchenPlan, writeKitchenPlan, type KitchenPlan } from "../../../lib/kitchenRenovation/planStorage";
import { buildTimeline } from "../../../lib/kitchenRenovation/timeline";
import { calculateValueImpact, classifyRemodel } from "../../../lib/kitchenRenovation/valueImpact";
import { useAssumptions, useConnectedProperty } from "../AssumptionsContext";
import { browserStore } from "../usePersistedAssumptions";
import { COLORS, FONT_FAMILY } from "../theme";
import { PrimaryButton, SectionHeader, SourceNote, TextAction, formatCurrency } from "../ui";
import KitchenEstimate from "./KitchenEstimate";

// The report builder is a large screen used once a plan is ready: load it on demand.
const ContractorBuilder = dynamic(() => import("../contractor/ContractorBuilder"), { ssr: false });
import { AssessmentStage, ConfigStage, PhotoStage, type KitchenPhoto } from "./KitchenInputs";
import { ComparisonPanel, MAX_SAVED_CONFIGURATIONS, TimelinePanel, ValueImpactPanel, weeksLabel, type SavedConfiguration } from "./KitchenOutcome";

const STAGE_GAP = "mt-16 pt-12";
const DIVIDER = { borderTop: `1px solid ${COLORS.hairline}` };
type Overrides = Partial<Record<PriceId, LineOverride>>;

function withOverride(current: Overrides, id: PriceId, next: LineOverride | undefined): Overrides {
  const rest = Object.fromEntries(Object.entries(current).filter(([key]) => key !== id)) as Overrides;
  return next === undefined ? rest : { ...rest, [id]: next };
}

/** A running total pinned to the bottom of the screen while the user changes choices further up. */
function RunningTotal({ label, low, expected, high }: { label: string; low: number; expected: number; high: number }) {
  return (
    <div className="no-print fixed bottom-0 inset-x-0 z-20" style={{ backgroundColor: COLORS.raised, borderTop: `1px solid ${COLORS.lineStrong}` }} aria-hidden="true">
      <div className="max-w-[1240px] mx-auto px-5 md:px-10 py-2.5 flex flex-wrap items-baseline justify-between gap-x-6">
        <span className="text-xs" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>{label} · expected</span>
        <span className="text-sm tabular-nums" style={{ fontFamily: FONT_FAMILY.mono, color: COLORS.ink }}>
          {formatCurrency(expected)}
          <span style={{ color: COLORS.inkMuted }}> · {formatCurrency(low)}–{formatCurrency(high)}</span>
        </span>
      </div>
    </div>
  );
}

/** One plan per property: switching property opens that property's own plan. */
export default function KitchenRenovation() {
  const { propertyId } = useConnectedProperty();
  return <KitchenPlanner key={propertyId ?? "sample"} />;
}

function KitchenPlanner() {
  const { assumptions, connectedProperty } = useAssumptions();

  const { propertyId } = connectedProperty;
  const [stored] = useState<KitchenPlan | null>(() => readKitchenPlan(browserStore, propertyId));

  const [photos, setPhotos] = useState<KitchenPhoto[]>([]);
  const [description, setDescription] = useState(stored?.description ?? "");
  const [assessment, setAssessment] = useState<KitchenAssessment>(stored?.assessment ?? EMPTY_ASSESSMENT);
  const [measurements, setMeasurements] = useState<KitchenMeasurements>(stored?.measurements ?? {});
  const [config, setConfig] = useState<KitchenConfig>(stored?.config ?? SCOPE_PRESETS.partial.config);
  // A connected property's state sets the starting labor level; the user can change either.
  const propertyState = connectedProperty.property?.state ?? "";
  const [stateCode, setStateCode] = useState<StateCode | null>(() => (stored ? stored.stateCode : isStateCode(propertyState) ? propertyState : null));
  const [adjustments, setAdjustments] = useState<EstimateAdjustments>(() => (
    stored ? stored.adjustments : isStateCode(propertyState) ? { ...DEFAULT_ADJUSTMENTS, localLaborPercent: stateLaborAdjustmentPercent(propertyState) } : DEFAULT_ADJUSTMENTS
  ));
  const chooseState = (next: StateCode | null) => {
    setStateCode(next);
    setAdjustments((current) => ({ ...current, localLaborPercent: next ? stateLaborAdjustmentPercent(next) : 0 }));
  };
  const [overrides, setOverrides] = useState<Overrides>(stored?.overrides ?? {});
  const [ownValue, setOwnValue] = useState<{ isEdited: boolean; value?: number }>(stored?.ownValue ?? { isEdited: false });
  const [afterValue, setAfterValue] = useState<number | undefined>(stored?.afterValue);
  const [saved, setSaved] = useState<SavedConfiguration[]>(stored?.saved ?? []);

  // Saved from the first change on, so an untouched plan still picks up the property's state when it loads.
  const plan = JSON.stringify({ description, assessment, measurements, config, stateCode, adjustments, overrides, ownValue, afterValue, saved });
  const lastWritten = useRef(plan);
  useEffect(() => {
    if (plan === lastWritten.current) return;
    lastWritten.current = plan;
    writeKitchenPlan(browserStore, propertyId, plan);
  }, [propertyId, plan]);

  // Object URLs keep each photo in memory until released, so release them
  // when a photo is removed and when the view closes.
  const photosRef = useRef<KitchenPhoto[]>([]);
  useEffect(() => { photosRef.current = photos; }, [photos]);
  useEffect(() => () => photosRef.current.forEach((photo) => URL.revokeObjectURL(photo.url)), []);

  const removePhoto = (id: string) => {
    photos.filter((photo) => photo.id === id).forEach((photo) => URL.revokeObjectURL(photo.url));
    setPhotos((current) => current.filter((photo) => photo.id !== id));
  };

  const isConnected = connectedProperty.propertyId !== null;
  const workspaceValue = assumptions.homeValue > 0 ? assumptions.homeValue : undefined;
  const currentValue = ownValue.isEdited ? ownValue.value : workspaceValue;
  const connectedNote = "From the connected property's home value in this workspace. Change it if you have a better figure.";
  const sampleNote = "This is the sample property's value, not yours. Replace it with your property's value.";
  const currentValueNote = ownValue.isEdited ? "Your own figure." : isConnected ? connectedNote : sampleNote;

  const estimate = calculateKitchenEstimate(config, measurements, adjustments, overrides);
  const timeline = buildTimeline(config);
  const remodelClass = classifyRemodel(config);
  const impact = calculateValueImpact({ currentValue: currentValue ?? null, renovationCost: estimate.expected.total, remodelClass, userAfterValue: afterValue });

  const [isReportOpen, setIsReportOpen] = useState(false);
  const planForReport = useMemo(() => JSON.parse(plan) as KitchenPlan, [plan]);

  const scope = matchScope(config);
  const scopeLabel = scope === "custom" ? "Custom" : SCOPE_PRESETS[scope].label;
  const hasCost = estimate.expected.total > 0;

  const snapshot = (id: string, name: string): SavedConfiguration => ({
    id, name, low: estimate.low.total, expected: estimate.expected.total, high: estimate.high.total,
    weeks: weeksLabel(timeline), valueAdded: impact?.valueAdded ?? null, roiPercent: impact?.roiPercent ?? null,
  });
  const saveConfiguration = () => {
    const letter = String.fromCharCode(65 + saved.length);
    setSaved((current) => [...current, snapshot(`saved-${Date.now()}`, `${letter} · ${scopeLabel}`)].slice(0, MAX_SAVED_CONFIGURATIONS));
  };

  return (
    <div className="pb-20">
      <SectionHeader
        className="mb-10 max-w-3xl"
        level="view"
        eyebrow="Kitchen cost estimate"
        title="What would a new kitchen cost?"
        description="Plan a kitchen renovation and see what it is likely to cost in the US, line by line, with the source of every price. Nothing here is generated by AI: you describe the kitchen, and the cost is arithmetic you can check."
      />

      <PhotoStage photos={photos} onAdd={(added) => setPhotos((current) => [...current, ...added])} onRemove={removePhoto} description={description} onDescription={setDescription} />

      <div className={STAGE_GAP} style={DIVIDER}>
        <AssessmentStage assessment={assessment} onAssessment={setAssessment} measurements={measurements} onMeasurements={setMeasurements} onApplyScope={setConfig} />
      </div>

      <div className={STAGE_GAP} style={DIVIDER}>
        <ConfigStage config={config} onConfig={setConfig} />
      </div>

      <div className={STAGE_GAP} style={DIVIDER}>
        <KitchenEstimate
          estimate={estimate}
          adjustments={adjustments}
          onAdjustments={setAdjustments}
          overrides={overrides}
          stateCode={stateCode}
          onState={chooseState}
          onOverride={(id, next) => setOverrides((current) => withOverride(current, id, next))}
        />
      </div>

      <div className={STAGE_GAP} style={DIVIDER}>
        <ValueImpactPanel
          impact={impact}
          remodelClass={remodelClass}
          currentValue={currentValue}
          currentValueNote={currentValueNote}
          onCurrentValue={(value) => setOwnValue({ isEdited: true, value })}
          afterValue={afterValue}
          onAfterValue={setAfterValue}
          renovationCost={estimate.expected.total}
        />
        <div className="mt-12"><TimelinePanel timeline={timeline} /></div>
        <div className="mt-12">
          <ComparisonPanel
            current={snapshot("current", `Now · ${scopeLabel}`)}
            saved={saved}
            hasCost={hasCost}
            onSave={saveConfiguration}
            onRemove={(id) => setSaved((current) => current.filter((item) => item.id !== id))}
          />
        </div>
      </div>

      <section aria-labelledby="contractor-report-title" className={`${STAGE_GAP} no-print`} style={DIVIDER}>
        <div className="ws-panel p-6 md:p-8 grid md:grid-cols-12 gap-6 items-center" style={{ borderColor: "rgba(79,179,217,0.35)", backgroundImage: "linear-gradient(135deg, rgba(79,179,217,0.08), transparent 55%)" }}>
          <div className="md:col-span-8">
            <span className="block mb-2 text-[11px] uppercase tracking-[0.14em]" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.accent }}>Ready to get quotes</span>
            <h3 id="contractor-report-title" className="text-2xl" style={{ fontFamily: FONT_FAMILY.display, fontWeight: 600, letterSpacing: "-0.02em", color: COLORS.ink }}>
              Turn this plan into a contractor-ready specification
            </h3>
            <p className="mt-2 text-sm leading-relaxed max-w-2xl" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
              A numbered document contractors can price from: scope of work by package, materials and quantities with where each figure came from, a preliminary cost range, a provisional timeline and a quotation table for them to fill in. Review and complete it before you download.
            </p>
          </div>
          <div className="md:col-span-4 flex md:justify-end">
            <PrimaryButton onClick={() => setIsReportOpen(true)}>Generate contractor-ready report</PrimaryButton>
          </div>
        </div>
      </section>

      {isReportOpen && (
        <ContractorBuilder
          plan={planForReport}
          estimate={estimate}
          timeline={timeline}
          propertyId={propertyId}
          defaultAddress={connectedProperty.property ? [connectedProperty.property.address_line1, connectedProperty.property.city, `${connectedProperty.property.state} ${connectedProperty.property.zip_code}`].filter(Boolean).join(", ") : undefined}
          defaultPropertyType={connectedProperty.property?.property_type ?? undefined}
          photos={photos}
          onAddPhotos={(added) => setPhotos((current) => [...current, ...added])}
          onRemovePhoto={removePhoto}
          onMeasurements={setMeasurements}
          onClose={() => setIsReportOpen(false)}
        />
      )}

      <div className="mt-10 no-print">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <TextAction onClick={() => window.print()}>Print this page instead</TextAction>
          <p className="text-xs max-w-xl" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
            {!hasCost && "Needs a priced estimate first: enter the kitchen's measurements above. "}Prints this page as a report: photos, the estimate with every source, value impact, timeline and comparison. Choose &quot;Save as PDF&quot; in the print dialog.
          </p>
        </div>
        <div className="mt-6">
          <SourceNote>
            Design visualisation (a generated before-and-after image of the renovated kitchen) is not available yet. It needs a paid image service and will be added only as a clearly labelled concept, never as a prediction of the finished result.
          </SourceNote>
        </div>
      </div>

      {hasCost && <RunningTotal label={scopeLabel} low={estimate.low.total} expected={estimate.expected.total} high={estimate.high.total} />}
    </div>
  );
}
