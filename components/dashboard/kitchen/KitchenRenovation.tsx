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
 * The plan is kept in this browser for the home that is open, synced or the
 * user's own. Not built, and stated as such on screen: automatic photo
 * analysis and generated images. Both need a paid AI service.
 */

import dynamic from "next/dynamic";
import { useEffect, useMemo, useRef, useState } from "react";
import { isFigureEntered } from "../../../lib/enteredFigures";
import { isSameConfig, nextOptionLetter } from "../../../lib/kitchenRenovation/compareOptions";
import type { ColorKey, LookKey } from "../../../lib/kitchenRenovation/conceptBrief";
import { calculateKitchenEstimate, type EstimateAdjustments, type KitchenConfig, type KitchenMeasurements, type LineOverride } from "../../../lib/kitchenRenovation/estimate";
import type { PriceId } from "../../../lib/kitchenRenovation/pricing";
import { DEFAULT_ADJUSTMENTS, EMPTY_ASSESSMENT, SCOPE_PRESETS, matchScope, type KitchenAssessment } from "../../../lib/kitchenRenovation/presets";
import { isStateCode, stateLaborAdjustmentPercent, type StateCode } from "../../../lib/kitchenRenovation/stateLabor";
import { hasPlanChoices, readKitchenPlan, writeKitchenPlan, type AfterPhotoKind, type KitchenPlan } from "../../../lib/kitchenRenovation/planStorage";
import { buildTimeline } from "../../../lib/kitchenRenovation/timeline";
import { calculateValueImpact, classifyRemodel } from "../../../lib/kitchenRenovation/valueImpact";
import { useAssumptions } from "../AssumptionsContext";
import BeforeAfterPhotos from "../BeforeAfterPhotos";
import type { PanelProps } from "../PremiumDashboard";
import { browserStore } from "../usePersistedAssumptions";
import { COLORS, FONT_FAMILY } from "../theme";
import { PrimaryButton, SectionHeader, SourceNote, TextAction, formatCurrency } from "../ui";
import { useOpenProperty, type OpenProperty } from "../workspace/useOpenProperty";
import ConceptBrief from "./ConceptBrief";
import KitchenEstimate, { BudgetPanel } from "./KitchenEstimate";

// The report builder is a large screen used once a plan is ready: load it on demand.
const ContractorBuilder = dynamic(() => import("../contractor/ContractorBuilder"), { ssr: false });
import { AssessmentStage, ConfigStage, PhotoStage, finishesOf, type KitchenPhoto } from "./KitchenInputs";
import { ComparisonPanel, MAX_SAVED_CONFIGURATIONS, TimelinePanel, ValueImpactPanel, weeksLabel, type ComparedOption, type SavedConfiguration } from "./KitchenOutcome";
import OptionComparison from "./OptionComparison";
import { Warning } from "./controls";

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
export default function KitchenRenovation({ onNavigate }: Pick<PanelProps, "onNavigate">) {
  const home = useOpenProperty();
  return <KitchenPlanner key={home.id ?? "sample"} home={home} onNavigate={onNavigate} />;
}

function scopeLabelOf(config: KitchenConfig): string {
  const scope = matchScope(config);
  return scope === "custom" ? "Custom" : SCOPE_PRESETS[scope].label;
}

/** The labor level the plan starts from: the home's state when it is known, national otherwise. */
function startingArea(propertyState: string): Area {
  return isStateCode(propertyState)
    ? { stateCode: propertyState, adjustments: { ...DEFAULT_ADJUSTMENTS, localLaborPercent: stateLaborAdjustmentPercent(propertyState) } }
    : { stateCode: null, adjustments: DEFAULT_ADJUSTMENTS };
}

/** Where a home's figure for today's value comes from, in words. */
function valueNoteFor({ id, ownRecord }: OpenProperty, isStartingPrice: boolean): string {
  if (isStartingPrice) return "No price has been entered for this home yet.";
  if (ownRecord) return "The price you entered for this home.";
  if (id !== null) return "From the connected property's home value in this workspace. Change it if you have a better figure.";
  return "This is the sample property's value, not yours. Replace it with your property's value.";
}

function budgetNoteFor({ id, ownRecord }: OpenProperty): string {
  if (ownRecord) return "To keep it with this home, use Save changes under My Properties.";
  return id === null ? "This changes the sample property's figures only." : "";
}

interface Area {
  stateCode: StateCode | null;
  adjustments: EstimateAdjustments;
}

function KitchenPlanner({ home, onNavigate }: { home: OpenProperty } & Pick<PanelProps, "onNavigate">) {
  const { assumptions, setAssumption, connectedProperty } = useAssumptions();

  const propertyId = home.id;
  const [stored] = useState<KitchenPlan | null>(() => readKitchenPlan(browserStore, propertyId));

  const [photos, setPhotos] = useState<KitchenPhoto[]>([]);
  const [description, setDescription] = useState(stored?.description ?? "");
  const [assessment, setAssessment] = useState<KitchenAssessment>(stored?.assessment ?? EMPTY_ASSESSMENT);
  const [measurements, setMeasurements] = useState<KitchenMeasurements>(stored?.measurements ?? {});
  const [config, setConfig] = useState<KitchenConfig>(stored?.config ?? SCOPE_PRESETS.partial.config);
  // A connected property's state sets the starting labor level, also when it loads after this
  // view opened. From the user's first change to the plan on, the area is theirs.
  const [ownArea, setOwnArea] = useState<Area | null>(stored && hasPlanChoices(stored) ? { stateCode: stored.stateCode, adjustments: stored.adjustments } : null);
  const { stateCode, adjustments } = ownArea ?? startingArea(connectedProperty.property?.state ?? "");
  const setAdjustments = (next: EstimateAdjustments) => setOwnArea({ stateCode, adjustments: next });
  const chooseState = (next: StateCode | null) =>
    setOwnArea({ stateCode: next, adjustments: { ...adjustments, localLaborPercent: next ? stateLaborAdjustmentPercent(next) : 0 } });
  const [overrides, setOverrides] = useState<Overrides>(stored?.overrides ?? {});
  const [ownValue, setOwnValue] = useState<{ isEdited: boolean; value?: number }>(stored?.ownValue ?? { isEdited: false });
  const [afterValue, setAfterValue] = useState<number | undefined>(stored?.afterValue);
  const [saved, setSaved] = useState<SavedConfiguration[]>(stored?.saved ?? []);
  const [targetBudget, setTargetBudget] = useState<number | undefined>(stored?.targetBudget);
  const [look, setLook] = useState<LookKey | undefined>(stored?.look);
  const [colors, setColors] = useState<ColorKey | undefined>(stored?.colors);
  // The sample's photos are not kept, so what one of them showed is not either.
  const [afterPhotoKind, setAfterPhotoKind] = useState<AfterPhotoKind | undefined>(propertyId === null ? undefined : stored?.afterPhotoKind);

  // Saved from the first change on, so an untouched plan still picks up the property's state when it loads.
  const choices = { description, assessment, measurements, config, overrides, ownValue, afterValue, saved, targetBudget, look, colors, afterPhotoKind: propertyId === null ? undefined : afterPhotoKind };
  const plan = JSON.stringify({ ...choices, stateCode, adjustments });
  const edits = JSON.stringify({ ...choices, ownArea });
  const lastEdits = useRef(edits);
  const [isSaveRefused, setIsSaveRefused] = useState(false);
  useEffect(() => {
    if (edits === lastEdits.current) return;
    lastEdits.current = edits;
    setIsSaveRefused(!writeKitchenPlan(browserStore, propertyId, plan));
    // A plan that is saved holds its area, so a state that loads later must not move it.
    setOwnArea((current) => current ?? { stateCode, adjustments });
  }, [propertyId, plan, edits, stateCode, adjustments]);

  // Object URLs keep each photo in memory until released, so release them
  // when a photo is removed and when the view closes.
  const photosRef = useRef<KitchenPhoto[]>([]);
  useEffect(() => { photosRef.current = photos; }, [photos]);
  useEffect(() => () => photosRef.current.forEach((photo) => URL.revokeObjectURL(photo.url)), []);

  const removePhoto = (id: string) => {
    photos.filter((photo) => photo.id === id).forEach((photo) => URL.revokeObjectURL(photo.url));
    setPhotos((current) => current.filter((photo) => photo.id !== id));
  };

  // The model's starting price says nothing about this home, so no return is worked out from it.
  const isStartingPrice = home.ownRecord !== null && !isFigureEntered("homeValue", assumptions.homeValue, home.ownRecord.confirmed);
  const workspaceValue = assumptions.homeValue > 0 && !isStartingPrice ? assumptions.homeValue : undefined;
  const currentValue = ownValue.isEdited ? ownValue.value : workspaceValue;
  const currentValueNote = ownValue.isEdited ? "Your own figure." : valueNoteFor(home, isStartingPrice);

  const estimate = calculateKitchenEstimate(config, measurements, adjustments, overrides);
  const timeline = buildTimeline(config);
  const remodelClass = classifyRemodel(config);
  const impact = calculateValueImpact({ currentValue: currentValue ?? null, renovationCost: estimate.expected.total, remodelClass, userAfterValue: afterValue });

  const [isReportOpen, setIsReportOpen] = useState(false);
  const planForReport = useMemo(() => JSON.parse(plan) as KitchenPlan, [plan]);

  const scopeLabel = scopeLabelOf(config);
  const hasCost = estimate.expected.total > 0;

  const outcomeOf = (option: KitchenConfig, userAfterValue: number | undefined): Omit<ComparedOption, "id" | "name" | "isOpen"> => {
    const cost = calculateKitchenEstimate(option, measurements, adjustments, overrides);
    const isPriced = cost.expected.total > 0 || cost.missing.length === 0;
    const value = calculateValueImpact({ currentValue: currentValue ?? null, renovationCost: cost.expected.total, remodelClass: classifyRemodel(option), userAfterValue });
    return {
      finishes: finishesOf(option),
      low: isPriced ? cost.low.total : null, expected: isPriced ? cost.expected.total : null, high: isPriced ? cost.high.total : null,
      unpricedCount: cost.missing.length, weeks: weeksLabel(buildTimeline(option)),
      valueAdded: value?.valueAdded ?? null, roiPercent: value?.roiPercent ?? null,
    };
  };
  const savedOptions = saved.map(({ config: option, ...figures }): ComparedOption => (
    option ? { ...outcomeOf(option, undefined), id: figures.id, name: figures.name, isOpen: isSameConfig(option, config) } : { ...figures, finishes: null, isOpen: false, unpricedCount: 0 }
  ));
  const saveConfiguration = () => {
    const option: SavedConfiguration = {
      id: `saved-${Date.now()}`, name: `${nextOptionLetter(saved)} · ${scopeLabel}`, config,
      low: estimate.low.total, expected: estimate.expected.total, high: estimate.high.total,
      weeks: weeksLabel(timeline), valueAdded: impact?.valueAdded ?? null, roiPercent: impact?.roiPercent ?? null,
    };
    setSaved((current) => [...current, option].slice(0, MAX_SAVED_CONFIGURATIONS));
  };
  // The choices that opening a saved option replaced, until the user changes something else.
  const [replaced, setReplaced] = useState<{ by: KitchenConfig; was: KitchenConfig } | null>(null);
  const openConfiguration = (id: string) => {
    const option = saved.find((item) => item.id === id)?.config;
    if (!option) return;
    setReplaced({ by: option, was: config });
    setConfig(option);
  };
  const canPutBack = replaced !== null && isSameConfig(replaced.by, config);

  const { property } = connectedProperty;
  const address = home.ownRecord
    ? [home.title, home.locality].filter(Boolean).join(", ")
    : property ? [property.address_line1, property.city, `${property.state} ${property.zip_code}`].filter(Boolean).join(", ") : "";

  return (
    <div className="pb-20">
      <SectionHeader
        className="mb-10 max-w-3xl"
        level="view"
        eyebrow="Kitchen cost estimate"
        title="What would a new kitchen cost?"
        description="Plan a kitchen renovation and see what it is likely to cost in the US, line by line, with the source of every price. Nothing here is generated by AI: you describe the kitchen, and the cost is arithmetic you can check."
      />

      {isSaveRefused && (
        <div className="mb-6" role="alert">
          <Warning>This browser did not save your last change, because its storage is full or blocked. The plan stays on screen until you leave this view.</Warning>
        </div>
      )}

      <PhotoStage photos={photos} onAdd={(added) => setPhotos((current) => [...current, ...added])} onRemove={removePhoto} description={description} onDescription={setDescription} />

      <div className={STAGE_GAP} style={DIVIDER}>
        <AssessmentStage assessment={assessment} onAssessment={setAssessment} measurements={measurements} onMeasurements={setMeasurements} onApplyScope={setConfig} />
      </div>

      <div className={STAGE_GAP} style={DIVIDER}>
        <ConfigStage config={config} onConfig={setConfig} />
        <OptionComparison config={config} onConfig={setConfig} measurements={measurements} adjustments={adjustments} overrides={overrides} />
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
        <BudgetPanel
          estimate={estimate}
          budget={targetBudget}
          onBudget={setTargetBudget}
          renovationBudget={assumptions.renovationBudget}
          onUseCost={(cost) => setAssumption("renovationBudget", cost)}
          useNote={budgetNoteFor(home)}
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
          onOpenRenovation={() => onNavigate("renovation")}
        />
        <div className="mt-12"><TimelinePanel timeline={timeline} /></div>
        <div className="mt-12">
          <ComparisonPanel
            current={{ ...outcomeOf(config, afterValue), id: "current", name: `Now · ${scopeLabel}`, isOpen: true }}
            saved={savedOptions}
            hasCost={hasCost}
            hasOwnAfterValue={afterValue !== undefined}
            onSave={saveConfiguration}
            onOpen={openConfiguration}
            onPutBack={canPutBack ? () => { setConfig(replaced.was); setReplaced(null); } : null}
            onRemove={(id) => setSaved((current) => current.filter((item) => item.id !== id))}
          />
        </div>
      </div>

      <div className={`${STAGE_GAP} no-print flex flex-col gap-14`} style={DIVIDER}>
        <BeforeAfterPhotos propertyId={propertyId} kind={afterPhotoKind} onKind={setAfterPhotoKind} />
        <ConceptBrief config={config} description={description} look={look} onLook={setLook} colors={colors} onColors={setColors} />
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
          defaultAddress={address || undefined}
          defaultPropertyType={(home.ownRecord ? home.ownRecord.propertyType : property?.property_type) ?? undefined}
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
          <SourceNote>This plan is kept in this browser {home.id === null ? "for the sample property" : "for this home"}. Photos in step 01 are not kept.</SourceNote>
        </div>
      </div>

      {hasCost && <RunningTotal label={scopeLabel} low={estimate.low.total} expected={estimate.expected.total} high={estimate.high.total} />}
    </div>
  );
}
