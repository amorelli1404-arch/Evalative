"use client";

/**
 * components/dashboard/kitchen/KitchenInputs.tsx
 *
 * Stages 1-3 of the kitchen renovation flow: photos, the user's own
 * assessment and measurements, and the renovation choices.
 *
 * Photos stay in this browser tab (object URLs) -- nothing is uploaded and
 * nothing analyses them. Automated photo analysis is not built, and the
 * screen says so instead of implying it.
 */

import { useRef, useState } from "react";
import { EXTRA_KEYS, type CabinetChoice, type ExtraKey, type FlooringChoice, type KitchenConfig, type KitchenMeasurements, type WorktopChoice } from "../../../lib/kitchenRenovation/estimate";
import { QUALITY_LABELS, QUALITY_TIERS } from "../../../lib/kitchenRenovation/pricing";
import { ASSESSED_PARTS, SCOPE_KEYS, SCOPE_PRESETS, matchScope, suggestScope, type AssessedPart, type Condition, type KitchenAssessment } from "../../../lib/kitchenRenovation/presets";
import { COLORS, FONT_FAMILY } from "../theme";
import { INPUT_STYLE, SourceNote, TextAction } from "../ui";
import { CheckRow, ChoiceGroup, Field, OptionalNumber, StageHeading, Warning, type Choice } from "./controls";

export type PhotoKind = "kitchen" | "plan" | "inspiration";
export interface KitchenPhoto {
  id: string;
  url: string;
  name: string;
  kind: PhotoKind;
}

const MAX_PHOTOS = 12;
const MAX_PHOTO_BYTES = 25 * 1024 * 1024;
const ACCEPTED_TYPES = ["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"];
const ACCEPTED_EXTENSIONS = /\.(jpe?g|png|webp|heic|heif)$/i;
export const PHOTO_ACCEPT = [...ACCEPTED_TYPES, ".heic", ".heif"].join(",");
const PHOTO_KIND_LABELS: Record<PhotoKind, string> = { kitchen: "Kitchen photos", plan: "Floor plan", inspiration: "Inspiration" };

/** The photos that can be attached, and why each of the others was left out. The caller releases the object URLs. */
export function readPhotoFiles(kind: PhotoKind, files: readonly File[], attachedCount: number): { accepted: KitchenPhoto[]; problems: string[] } {
  const room = MAX_PHOTOS - attachedCount;
  const problems: string[] = [];
  const accepted: KitchenPhoto[] = [];
  files.forEach((file) => {
    const isImage = ACCEPTED_TYPES.includes(file.type) || ACCEPTED_EXTENSIONS.test(file.name);
    if (!isImage) problems.push(`${file.name} is not a JPG, PNG, WebP or HEIC image.`);
    else if (file.size > MAX_PHOTO_BYTES) problems.push(`${file.name} is larger than 25 MB.`);
    else if (accepted.length >= room) problems.push(`Only ${MAX_PHOTOS} photos can be attached; ${file.name} was left out.`);
    else accepted.push({ id: `${Date.now()}-${file.name}-${accepted.length}`, url: URL.createObjectURL(file), name: file.name, kind });
  });
  return { accepted, problems };
}

function PhotoTile({ photo, onRemove }: { photo: KitchenPhoto; onRemove: () => void }) {
  const [cannotPreview, setCannotPreview] = useState(false);
  return (
    <figure className="relative" style={{ border: `1px solid ${COLORS.hairline}`, backgroundColor: COLORS.paper }}>
      {cannotPreview ? (
        <div className="flex items-center justify-center text-center px-2 text-[11px]" style={{ aspectRatio: "4 / 3", fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
          This browser cannot preview this file type. The photo is still attached.
        </div>
      ) : (
        // eslint-disable-next-line @next/next/no-img-element -- a local object URL, not an optimisable remote image
        <img src={photo.url} alt={photo.name} width={400} height={300} className="w-full object-cover block" style={{ aspectRatio: "4 / 3" }} onError={() => setCannotPreview(true)} />
      )}
      <figcaption className="flex items-center justify-between gap-2 px-2 py-1.5 text-[11px]" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
        <span className="truncate">{photo.name}</span>
        <button type="button" onClick={onRemove} className="ws-link shrink-0 no-print" style={{ color: COLORS.ink }} aria-label={`Remove ${photo.name}`}>Remove</button>
      </figcaption>
    </figure>
  );
}

export function PhotoStage({
  photos, onAdd, onRemove, description, onDescription,
}: {
  photos: KitchenPhoto[];
  onAdd: (photos: KitchenPhoto[]) => void;
  onRemove: (id: string) => void;
  description: string;
  onDescription: (text: string) => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const inputRefs = useRef<Record<PhotoKind, HTMLInputElement | null>>({ kitchen: null, plan: null, inspiration: null });

  const handleFiles = (kind: PhotoKind, files: FileList | null) => {
    if (!files || files.length === 0) return;
    const { accepted, problems } = readPhotoFiles(kind, Array.from(files), photos.length);
    setError(problems.length > 0 ? problems.join(" ") : null);
    if (accepted.length > 0) onAdd(accepted);
  };

  return (
    <section aria-label="Photos">
      <StageHeading number="01" title="Photos of the kitchen">
        Add photos, a floor plan and inspiration images to print with this estimate. They are held only while this page is open: nothing is uploaded or saved, so add them again after leaving or reloading.
      </StageHeading>
      <Warning>
        Automatic photo analysis is not available yet, so nothing is detected from these images. You describe the kitchen yourself in the next step, and every measurement in the estimate is one you entered or one derived from it by a stated rule.
      </Warning>

      <div className="grid gap-6 md:grid-cols-3 mt-6">
        {(Object.keys(PHOTO_KIND_LABELS) as PhotoKind[]).map((kind) => {
          const own = photos.filter((photo) => photo.kind === kind);
          return (
            <div key={kind}>
              <div className="flex items-baseline justify-between mb-3 pb-2" style={{ borderBottom: `1px solid ${COLORS.hairline}` }}>
                <span className="text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink, fontWeight: 500 }}>{PHOTO_KIND_LABELS[kind]}</span>
                <span className="no-print">
                  <TextAction onClick={() => inputRefs.current[kind]?.click()}>Add</TextAction>
                </span>
                <input
                  ref={(node) => { inputRefs.current[kind] = node; }}
                  type="file"
                  accept={PHOTO_ACCEPT}
                  multiple
                  hidden
                  aria-label={`Add ${PHOTO_KIND_LABELS[kind].toLowerCase()}`}
                  onChange={(event) => { handleFiles(kind, event.target.files); event.target.value = ""; }}
                />
              </div>
              {own.length === 0 ? (
                <p className="text-xs" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkFaint }}>None added.</p>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  {own.map((photo) => <PhotoTile key={photo.id} photo={photo} onRemove={() => onRemove(photo.id)} />)}
                </div>
              )}
            </div>
          );
        })}
      </div>
      {error && <p role="alert" className="mt-4 text-xs" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.clay }}>{error}</p>}

      <label className="block mt-6">
        <span className="text-[11px] uppercase block mb-1.5" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted, letterSpacing: "0.06em" }}>What you want to change (optional)</span>
        <textarea
          value={description}
          onChange={(event) => onDescription(event.target.value)}
          rows={3}
          maxLength={1000}
          className="ws-input w-full border px-3 py-2 text-sm"
          style={{ ...INPUT_STYLE, fontFamily: FONT_FAMILY.body }}
          placeholder="For example: keep the layout, replace the countertops, brighter lighting."
        />
      </label>
    </section>
  );
}

const CONDITION_CHOICES: readonly Choice<Condition>[] = [
  { value: "good", label: "Good" }, { value: "worn", label: "Worn" }, { value: "damaged", label: "Damaged" }, { value: "unknown", label: "Not sure" },
];
const PART_LABELS: Record<AssessedPart, string> = {
  cabinets: "Cabinet boxes", worktops: "Countertops", flooring: "Flooring", walls: "Walls and ceiling", plumbing: "Plumbing", electrical: "Electrical",
};

export function AssessmentStage({
  assessment, onAssessment, measurements, onMeasurements, onApplyScope,
}: {
  assessment: KitchenAssessment;
  onAssessment: (next: KitchenAssessment) => void;
  measurements: KitchenMeasurements;
  onMeasurements: (next: KitchenMeasurements) => void;
  onApplyScope: (config: KitchenConfig) => void;
}) {
  const suggestion = suggestScope(assessment);
  const setMeasure = (key: keyof KitchenMeasurements) => (value: number | undefined) => onMeasurements({ ...measurements, [key]: value });

  return (
    <section aria-label="Your kitchen">
      <StageHeading number="02" title="Your kitchen today">
        Measure with a tape. Floor area and cabinet run drive most of the cost; leave countertop and backsplash empty to have them derived from the cabinet run.
      </StageHeading>

      <div className="grid gap-x-6 gap-y-5 grid-cols-2 md:grid-cols-3">
        <OptionalNumber label="Kitchen floor area" unit="sq ft" value={measurements.floorAreaSqFt} onChange={setMeasure("floorAreaSqFt")} />
        <OptionalNumber label="Cabinet run (base units)" unit="linear ft" value={measurements.cabinetRunFt} onChange={setMeasure("cabinetRunFt")} />
        <OptionalNumber label="Ceiling height" unit="ft" value={measurements.ceilingHeightFt} placeholder="8" onChange={setMeasure("ceilingHeightFt")} />
        <OptionalNumber label="Countertop area" unit="sq ft" value={measurements.countertopAreaSqFt} placeholder="derived" onChange={setMeasure("countertopAreaSqFt")} />
        <OptionalNumber label="Backsplash area" unit="sq ft" value={measurements.backsplashAreaSqFt} placeholder="derived" onChange={setMeasure("backsplashAreaSqFt")} />
        <OptionalNumber label="Light fixtures to fit" unit="fixtures" value={measurements.lightFixtures} onChange={setMeasure("lightFixtures")} />
      </div>

      <div className="mt-8">
        {ASSESSED_PARTS.map((part) => (
          <Field key={part} label={PART_LABELS[part]}>
            <ChoiceGroup label={`${PART_LABELS[part]} condition`} value={assessment[part]} choices={CONDITION_CHOICES} onChange={(value) => onAssessment({ ...assessment, [part]: value })} />
          </Field>
        ))}
      </div>

      <div className="mt-5 flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <p className="text-sm" style={{ fontFamily: FONT_FAMILY.body, color: suggestion.scope ? COLORS.ink : COLORS.inkMuted }}>
          {suggestion.scope && <strong style={{ fontWeight: 600 }}>Suggested: {SCOPE_PRESETS[suggestion.scope].label}. </strong>}
          {suggestion.reason}
        </p>
        {suggestion.scope && (
          <span className="no-print">
            <TextAction onClick={() => onApplyScope(SCOPE_PRESETS[suggestion.scope as keyof typeof SCOPE_PRESETS].config)}>Use this scope</TextAction>
          </span>
        )}
      </div>
      <div className="mt-2"><SourceNote>A rule of thumb based on your own ratings above, not an inspection.</SourceNote></div>
    </section>
  );
}

export const CABINET_CHOICES: readonly Choice<CabinetChoice>[] = [
  { value: "retain", label: "Keep as is" }, { value: "repaint", label: "Repaint" }, { value: "reface", label: "Replace doors" },
  { value: "stock", label: "New stock" }, { value: "semi_custom", label: "New semi-custom" }, { value: "custom", label: "New custom" },
];
export const WORKTOP_CHOICES: readonly Choice<WorktopChoice>[] = [
  { value: "retain", label: "Keep as is" }, { value: "laminate", label: "Laminate" }, { value: "wood", label: "Wood" }, { value: "quartz", label: "Quartz" },
  { value: "granite", label: "Granite" }, { value: "marble", label: "Marble" }, { value: "porcelain", label: "Porcelain" },
];
export const FLOORING_CHOICES: readonly Choice<FlooringChoice>[] = [
  { value: "retain", label: "Keep as is" }, { value: "ceramic", label: "Ceramic tile" }, { value: "porcelain", label: "Porcelain tile" },
  { value: "stone", label: "Natural stone" }, { value: "engineered_wood", label: "Engineered wood" }, { value: "vinyl", label: "Vinyl plank" },
];
export const QUALITY_CHOICES: readonly Choice<KitchenConfig["quality"]>[] = QUALITY_TIERS.map((tier) => ({ value: tier, label: QUALITY_LABELS[tier] }));
const LAYOUT_CHOICES: readonly Choice<"keep" | "change">[] = [{ value: "keep", label: "Keep the layout" }, { value: "change", label: "Change the layout" }];
const EXTRA_LABELS: Record<ExtraKey, { label: string; note?: string }> = {
  backsplash: { label: "New backsplash" },
  sinkAndTap: { label: "New sink and faucet" },
  appliances: { label: "New appliances" },
  lighting: { label: "New lighting", note: "Needs the number of fixtures." },
  plumbingRelocation: { label: "Move plumbing" },
  electricalUpgrade: { label: "Electrical upgrades" },
  wallPainting: { label: "Paint walls" },
  ceilingWork: { label: "Ceiling repair and repaint" },
  island: { label: "Add an island" },
};

const choiceLabel = <T extends string>(choices: readonly Choice<T>[], value: T) => choices.find((choice) => choice.value === value)?.label ?? value;

/** The choices behind an option in one line, so saved options can be told apart. */
export function finishesOf(config: KitchenConfig): string {
  const extras = EXTRA_KEYS.filter((key) => config.extras[key]).length;
  return [
    `${choiceLabel(QUALITY_CHOICES, config.quality)} finish`,
    `Cabinets: ${choiceLabel(CABINET_CHOICES, config.cabinets)}`,
    `Countertops: ${choiceLabel(WORKTOP_CHOICES, config.worktop)}`,
    `Flooring: ${choiceLabel(FLOORING_CHOICES, config.flooring)}`,
    ...(config.layoutChange ? ["New layout"] : []),
    ...(extras > 0 ? [`${extras} other item${extras === 1 ? "" : "s"}`] : []),
  ].join(" · ");
}

export function ConfigStage({ config, onConfig }: { config: KitchenConfig; onConfig: (next: KitchenConfig) => void }) {
  const scope = matchScope(config);

  return (
    <section aria-label="Renovation choices">
      <StageHeading number="03" title="What to renovate">
        Start from a scope, then change any part. Each choice is priced separately, so the estimate below updates as you go.
      </StageHeading>

      <div className="grid gap-px sm:grid-cols-2 lg:grid-cols-4" style={{ backgroundColor: COLORS.hairline, border: `1px solid ${COLORS.hairline}` }}>
        {SCOPE_KEYS.map((key) => {
          const isActive = scope === key;
          return (
            <button
              key={key}
              type="button"
              aria-pressed={isActive}
              onClick={() => onConfig(SCOPE_PRESETS[key].config)}
              className="text-left p-4 transition-colors"
              style={{ backgroundColor: isActive ? COLORS.mossSoft : COLORS.canvas, boxShadow: isActive ? `inset 0 2px 0 ${COLORS.moss}` : "none" }}
            >
              <span className="block text-sm mb-1.5" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink, fontWeight: 600 }}>{SCOPE_PRESETS[key].label}</span>
              <span className="block text-xs leading-relaxed" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>{SCOPE_PRESETS[key].description}</span>
            </button>
          );
        })}
      </div>
      <p aria-live="polite" className="mt-3 text-xs" style={{ fontFamily: FONT_FAMILY.body, color: scope === "custom" ? COLORS.accent : COLORS.inkMuted }}>
        {scope === "custom" ? "Custom configuration: your choices no longer match a preset." : `${SCOPE_PRESETS[scope].label} selected.`}
      </p>

      <div className="mt-4">
        <Field label="Finish quality" hint="Sets where in each published price range the estimate sits">
          <ChoiceGroup label="Finish quality" value={config.quality} choices={QUALITY_CHOICES} onChange={(quality) => onConfig({ ...config, quality })} />
        </Field>
        <Field label="Cabinets">
          <ChoiceGroup label="Cabinets" value={config.cabinets} choices={CABINET_CHOICES} onChange={(cabinets) => onConfig({ ...config, cabinets })} />
        </Field>
        <Field label="Countertops">
          <ChoiceGroup label="Countertops" value={config.worktop} choices={WORKTOP_CHOICES} onChange={(worktop) => onConfig({ ...config, worktop })} />
        </Field>
        <Field label="Flooring">
          <ChoiceGroup label="Flooring" value={config.flooring} choices={FLOORING_CHOICES} onChange={(flooring) => onConfig({ ...config, flooring })} />
        </Field>
        <Field label="Layout" hint="A new layout usually means moving plumbing and electrical too">
          <ChoiceGroup label="Layout" value={config.layoutChange ? "change" : "keep"} choices={LAYOUT_CHOICES} onChange={(value) => onConfig({ ...config, layoutChange: value === "change" })} />
        </Field>
        <Field label="Other work">
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-x-6">
            {EXTRA_KEYS.map((key) => (
              <CheckRow key={key} label={EXTRA_LABELS[key].label} note={EXTRA_LABELS[key].note} checked={config.extras[key]} onChange={(checked) => onConfig({ ...config, extras: { ...config.extras, [key]: checked } })} />
            ))}
          </div>
        </Field>
      </div>
    </section>
  );
}
