"use client";

/**
 * components/dashboard/contractor/ContractorBuilder.tsx
 *
 * Review, complete and export the Contractor-Ready Renovation Report. Opens
 * over the kitchen planner and works from its live plan, estimate, timeline
 * and photos: the homeowner fills in what they know (nothing is required),
 * corrects measurements, includes, excludes or marks packages optional, adds
 * photos and documents, and sees the document update beside the form. They
 * can save numbered versions in this browser and print or save it as a PDF.
 *
 * The report itself is built by lib/contractorReport (pure); this file is
 * the form, the preview and the print layer.
 */

import { motion } from "framer-motion";
import { useCallback, useEffect, useId, useMemo, useRef, useState, type ChangeEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { z } from "zod";
import { buildContractorReport, listReportVersions, nextReportVersion, saveReportVersion } from "../../../lib/contractorReport";
import { TO_BE_CONFIRMED, type ContractorIntake, type PackageEdits, type PackageId, type SavedReportVersion, type WorkPackage } from "../../../lib/contractorReport/types";
import type { KitchenEstimate, KitchenMeasurements } from "../../../lib/kitchenRenovation/estimate";
import type { KitchenPlan } from "../../../lib/kitchenRenovation/planStorage";
import type { RenovationTimeline } from "../../../lib/kitchenRenovation/timeline";
import { ENTRANCE_RISE_PX, INTERACTION_MS } from "../../../lib/motion";
import { contractorDraftKey } from "../../../lib/propertySlots";
import SlidingTabs from "../SlidingTabs";
import { SecondaryButton } from "../cards";
import { Collapse, EASE_EDITORIAL, seconds } from "../motion";
import { COLORS, SHADOW, TYPE } from "../theme";
import { INPUT_STYLE, PrimaryButton, TextAction, formatCurrency } from "../ui";
import { browserStore } from "../usePersistedAssumptions";
import { PHOTO_ACCEPT, readPhotoFiles, type KitchenPhoto, type PhotoKind } from "../kitchen/KitchenInputs";
import ContractorDocument, { type DocumentAttachment, type DocumentPhoto } from "./ContractorDocument";

const PRINTING_ATTRIBUTE = "data-printing-contractor";
const MAX_ATTACHMENT_BYTES = 25 * 1024 * 1024;

interface Draft {
  intake: ContractorIntake;
  edits: PackageEdits;
  captions: Record<string, string>;
}
const EMPTY_DRAFT: Draft = { intake: {}, edits: {}, captions: {} };

// A damaged field is left blank instead of losing the whole draft.
const text = z.string().optional().catch(undefined);
const packageIds = z.array(z.custom<PackageId>((id) => typeof id === "string")).optional().catch(undefined);
const draftSchema = z.object({
  intake: z.object({
    projectTitle: text, address: text, propertyType: text, area: text, objectives: text, finishQuality: text, preferredMaterials: text,
    constraints: text, requirements: text, preparedFor: text, preparedBy: text,
    budget: z.number().nullable().optional().catch(undefined),
    contact: z.object({ email: text, phone: text, website: text }).optional().catch(undefined),
  }).catch({}),
  edits: z.object({ excluded: packageIds, optional: packageIds }).catch({}),
  captions: z.record(z.string(), z.string()).catch({}),
});

function readDraft(propertyId: string | null): Draft {
  try {
    const parsed = draftSchema.safeParse(JSON.parse(browserStore.getItem(contractorDraftKey(propertyId)) ?? "null"));
    return parsed.success ? parsed.data : EMPTY_DRAFT;
  } catch {
    return EMPTY_DRAFT;
  }
}
/** False when storage refused: the draft still lives until the report is closed. */
function writeDraft(propertyId: string | null, draft: Draft): boolean {
  try {
    browserStore.setItem(contractorDraftKey(propertyId), JSON.stringify(draft));
    return true;
  } catch {
    return false;
  }
}

const sizeLabel = (bytes: number) => (bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);

/* ----------------------------------------------------------------- form bits */

function Group({ number, title, hint, children, isOpen, onToggle }: { number: number; title: string; hint: string; children: ReactNode; isOpen: boolean; onToggle: () => void }) {
  const id = useId();
  return (
    <section className="ws-panel shrink-0" style={{ overflow: "hidden" }}>
      <button type="button" onClick={onToggle} aria-expanded={isOpen} aria-controls={id} className="ws-row w-full flex items-center gap-3 px-4 py-3 text-left">
        <span style={{ ...TYPE.figure, fontSize: "14px", color: COLORS.accent }}>{String(number).padStart(2, "0")}</span>
        <span className="flex-1 min-w-0">
          <span className="block" style={{ ...TYPE.body, fontWeight: 600, color: COLORS.ink }}>{title}</span>
          <span className="block truncate" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{hint}</span>
        </span>
        <span aria-hidden="true" style={{ color: COLORS.inkMuted, transform: isOpen ? "rotate(45deg)" : "none", transition: "transform var(--ws-fast) ease" }}>+</span>
      </button>
      <Collapse isOpen={isOpen} id={id}>
        <div className="px-4 pb-4 pt-1 flex flex-col gap-4">{children}</div>
      </Collapse>
    </section>
  );
}

function TextInput({ label, value, onChange, placeholder, multiline = false, type = "text" }: { label: string; value: string; onChange: (value: string) => void; placeholder?: string; multiline?: boolean; type?: string }) {
  const style = { ...INPUT_STYLE, ...TYPE.body, color: COLORS.ink };
  return (
    <label className="block">
      <span className="block mb-1.5" style={{ ...TYPE.fieldLabel, fontWeight: 400, color: COLORS.inkMuted }}>{label}</span>
      {multiline ? (
        <textarea value={value} placeholder={placeholder} rows={3} onChange={(event) => onChange(event.target.value)} className="ws-input block w-full px-3 py-2.5 border resize-y" style={style} />
      ) : (
        <input type={type} value={value} placeholder={placeholder} onChange={(event) => onChange(event.target.value)} className="ws-input w-full h-11 px-3 border" style={style} />
      )}
    </label>
  );
}

/** An optional measurement: empty means "not measured", which the report prints as for the contractor to confirm. */
function MeasureInput({ label, unit, value, onChange }: { label: string; unit: string; value: number | undefined; onChange: (value: number | undefined) => void }) {
  const [draft, setDraft] = useState(value === undefined ? "" : String(value));
  useEffect(() => { setDraft(value === undefined ? "" : String(value)); }, [value]);
  return (
    <label className="block">
      <span className="block mb-1.5" style={{ ...TYPE.fieldLabel, fontWeight: 400, color: COLORS.inkMuted }}>{label} ({unit})</span>
      <input
        type="number" min={0} inputMode="decimal" value={draft} placeholder="Not measured"
        onChange={(event) => {
          setDraft(event.target.value);
          const next = Number(event.target.value);
          onChange(event.target.value.trim() === "" || !Number.isFinite(next) || next <= 0 ? undefined : next);
        }}
        className="ws-input w-full h-11 px-3 border tabular-nums" style={{ ...INPUT_STYLE, ...TYPE.body, color: COLORS.ink }}
      />
    </label>
  );
}

type Inclusion = "included" | "optional" | "excluded";
const INCLUSIONS: readonly { key: Inclusion; label: string }[] = [{ key: "included", label: "Include" }, { key: "optional", label: "Optional" }, { key: "excluded", label: "Exclude" }];

const PHOTO_KIND_NOTE: Record<PhotoKind, string | null> = { kitchen: null, plan: "Floor plan", inspiration: "Inspiration" };

/** Site protection and cleaning-and-handover belong to every job and cannot be left out. */
const LOCKED_PACKAGES: PackageId[] = ["protection", "handover"];

function PackageRow({ pkg, state, onChange }: { pkg: WorkPackage; state: Inclusion; onChange: (next: Inclusion) => void }) {
  const isLocked = LOCKED_PACKAGES.includes(pkg.id);
  const tone = state === "excluded" ? COLORS.inkFaint : COLORS.ink;
  return (
    <li className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2.5" style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
      <span className="basis-full" style={{ ...TYPE.body, fontWeight: 500, color: tone, textDecoration: state === "excluded" ? "line-through" : "none" }}>{pkg.title}</span>
      <span style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{pkg.cost ? `${formatCurrency(pkg.cost.expected)} expected` : "Contractor to price"}</span>
      {isLocked ? (
        <span style={{ ...TYPE.caption, color: COLORS.inkMuted }}>Always included</span>
      ) : (
        <SlidingTabs label={`${pkg.title}: include, optional or exclude`} options={INCLUSIONS} active={state} onChange={onChange} />
      )}
    </li>
  );
}

/* ----------------------------------------------------------------- print */

function PrintLayer({ fileName, children, onDone }: { fileName: string; children: ReactNode; onDone: () => void }) {
  const layerRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = document.documentElement;
    const previousTitle = document.title;
    root.setAttribute(PRINTING_ATTRIBUTE, "");
    document.title = fileName;
    window.addEventListener("afterprint", onDone);
    let isCancelled = false;
    let frame = 0;
    // The dialog freezes the page as it is, so every photo has to be decoded first. One that cannot be does not hold up the rest.
    const images = Array.from(layerRef.current?.querySelectorAll("img") ?? []);
    void Promise.all(images.map((image) => image.decode().catch(() => undefined))).then(() => {
      if (!isCancelled) frame = window.requestAnimationFrame(() => window.print());
    });
    return () => {
      isCancelled = true;
      window.cancelAnimationFrame(frame);
      window.removeEventListener("afterprint", onDone);
      root.removeAttribute(PRINTING_ATTRIBUTE);
      document.title = previousTitle;
    };
  }, [fileName, onDone]);
  return createPortal(<div ref={layerRef} className="cr-print-layer">{children}</div>, document.body);
}

/** Everything on the page that is neither the element nor around it. A dialog is left alone: closed it cannot be reached, and open over this one it has to work. */
function elementsOutside(element: HTMLElement): HTMLElement[] {
  const parent = element.parentElement;
  if (parent === null || element === document.body) return [];
  const siblings = Array.from(parent.children).filter((child): child is HTMLElement => child instanceof HTMLElement && child !== element && !child.inert && !(child instanceof HTMLDialogElement));
  return [...siblings, ...elementsOutside(parent)];
}

/** Puts the keyboard inside the report and keeps it there, with the covered page out of reach, and back where it was afterwards. */
function useDialogFocus() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const opener = document.activeElement;
    const covered = ref.current ? elementsOutside(ref.current) : [];
    covered.forEach((element) => { element.inert = true; });
    ref.current?.focus();
    return () => {
      covered.forEach((element) => { element.inert = false; });
      if (opener instanceof HTMLElement) opener.focus();
    };
  }, []);
  return ref;
}

const PANES = [{ key: "edit", label: "Edit" }, { key: "preview", label: "Preview" }] as const;

/* ----------------------------------------------------------------- builder */

export interface ContractorBuilderProps {
  plan: KitchenPlan;
  estimate: KitchenEstimate;
  timeline: RenovationTimeline;
  propertyId: string | null;
  /** The connected property's address, offered as the starting address. */
  defaultAddress?: string;
  defaultPropertyType?: string;
  photos: KitchenPhoto[];
  onAddPhotos: (photos: KitchenPhoto[]) => void;
  onRemovePhoto: (id: string) => void;
  onMeasurements: (measurements: KitchenMeasurements) => void;
  onClose: () => void;
}

export default function ContractorBuilder({
  plan, estimate, timeline, propertyId, defaultAddress, defaultPropertyType, photos, onAddPhotos, onRemovePhoto, onMeasurements, onClose,
}: ContractorBuilderProps) {
  const [draft, setDraft] = useState<Draft>(() => {
    const stored = readDraft(propertyId);
    return { ...stored, intake: { ...stored.intake, address: stored.intake.address ?? defaultAddress, propertyType: stored.intake.propertyType ?? defaultPropertyType } };
  });
  // Written from the first change on, so opening the report leaves nothing behind.
  const lastDraft = useRef(draft);
  const [isDraftRefused, setIsDraftRefused] = useState(false);
  useEffect(() => {
    if (draft === lastDraft.current) return;
    lastDraft.current = draft;
    setIsDraftRefused(!writeDraft(propertyId, draft));
  }, [propertyId, draft]);

  const [attachments, setAttachments] = useState<DocumentAttachment[]>([]);
  const [open, setOpen] = useState<number>(1);
  const [versions, setVersions] = useState<SavedReportVersion[]>(() => listReportVersions(browserStore, propertyId));
  const [viewing, setViewing] = useState<SavedReportVersion | null>(null);
  const [isPrinting, setIsPrinting] = useState(false);
  // Narrow screens show the form or the document, not both.
  const [isPreviewing, setIsPreviewing] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [fileProblem, setFileProblem] = useState<string | null>(null);
  const photoInput = useRef<HTMLInputElement>(null);
  const docInput = useRef<HTMLInputElement>(null);
  const dialogRef = useDialogFocus();

  const setIntake = (patch: Partial<ContractorIntake>) => setDraft((current) => ({ ...current, intake: { ...current.intake, ...patch } }));
  const setContact = (patch: NonNullable<ContractorIntake["contact"]>) => setIntake({ contact: { ...draft.intake.contact, ...patch } });

  // eslint-disable-next-line react-hooks/exhaustive-deps -- re-read whenever the saved list changes
  const nextVersion = useMemo(() => nextReportVersion(browserStore, propertyId), [propertyId, versions]);
  const report = useMemo(
    () => buildContractorReport({ plan, estimate, timeline, intake: draft.intake, edits: draft.edits, generatedOn: new Date(), propertyId, version: nextVersion }),
    [plan, estimate, timeline, draft.intake, draft.edits, propertyId, nextVersion],
  );
  const shown = viewing?.report ?? report;

  const inclusionOf = (id: PackageId): Inclusion =>
    draft.edits.excluded?.includes(id) ? "excluded" : draft.edits.optional?.includes(id) ? "optional" : "included";
  const setInclusion = (id: PackageId, next: Inclusion) =>
    setDraft((current) => {
      const excluded = (current.edits.excluded ?? []).filter((item) => item !== id);
      const optional = (current.edits.optional ?? []).filter((item) => item !== id);
      if (next === "excluded") excluded.push(id);
      if (next === "optional") optional.push(id);
      return { ...current, edits: { excluded, optional } };
    });
  const allPackages = [...report.packages, ...report.excludedPackages].sort((a, b) => a.number - b.number);

  const docPhotos: DocumentPhoto[] = photos.filter((photo) => photo.url).map((photo) => ({ id: photo.id, url: photo.url, name: photo.name, kind: photo.kind, caption: draft.captions[photo.id] ?? "" }));

  const addPhotos = (event: ChangeEvent<HTMLInputElement>) => {
    const { accepted, problems } = readPhotoFiles("kitchen", Array.from(event.target.files ?? []), photos.length);
    event.target.value = "";
    setFileProblem(problems.length > 0 ? problems.join(" ") : null);
    if (accepted.length > 0) onAddPhotos(accepted);
  };
  const addDocuments = (event: ChangeEvent<HTMLInputElement>) => {
    const chosen = Array.from(event.target.files ?? []);
    const files = chosen.filter((file) => file.size <= MAX_ATTACHMENT_BYTES);
    const refused = chosen.filter((file) => file.size > MAX_ATTACHMENT_BYTES);
    setFileProblem(refused.length > 0 ? refused.map((file) => `${file.name} is larger than 25 MB.`).join(" ") : null);
    setAttachments((current) => [
      ...current,
      ...files.map((file, index) => ({ id: `doc-${Date.now()}-${index}`, name: file.name, detail: `${(file.name.split(".").pop() ?? "file").toUpperCase()} · ${sizeLabel(file.size)}` })),
    ]);
    event.target.value = "";
  };

  const saveVersion = () => {
    const saved = saveReportVersion(browserStore, propertyId, report);
    if (!saved) {
      setNotice("This version could not be saved in this browser (storage is full or blocked). You can still print it.");
      return;
    }
    setVersions(listReportVersions(browserStore, propertyId));
    setNotice(`Saved as version ${saved.version}. Photos and documents are not kept with saved versions.`);
  };

  const measurements = plan.measurements as KitchenMeasurements;
  const setMeasure = (key: keyof KitchenMeasurements) => (value: number | undefined) => onMeasurements({ ...measurements, [key]: value });
  const done = useCallback(() => setIsPrinting(false), []);

  // Escape closes the builder, unless it is for the search menu open over it; the page under it does not scroll meanwhile.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape" && !isPrinting && document.querySelector("dialog[open]") === null) onClose(); };
    window.addEventListener("keydown", onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", onKey); document.body.style.overflow = previous; };
  }, [onClose, isPrinting]);

  const missingCount = report.project.filter((field) => !field.isConfirmed).length;
  const fileName = `${shown.reference.ref} v${shown.reference.version} ${shown.title}`.replace(/[^\w .-]+/g, "");

  return (
    <motion.div
      ref={dialogRef} tabIndex={-1}
      role="dialog" aria-modal="true" aria-label="Contractor-ready report"
      className="ws-root fixed inset-0 z-[1200] flex flex-col no-print focus:outline-none"
      style={{ backgroundColor: COLORS.canvas }}
      initial={{ opacity: 0, y: ENTRANCE_RISE_PX }} animate={{ opacity: 1, y: 0 }} transition={{ duration: seconds(INTERACTION_MS.dialog), ease: EASE_EDITORIAL }}
    >
      {/* Bar */}
      <header className="flex flex-wrap items-center gap-x-2 gap-y-2 px-4 lg:px-6 py-3" style={{ borderBottom: `1px solid ${COLORS.hairline}`, backgroundColor: COLORS.paper }}>
        <div className="min-w-0 flex-1">
          <span style={{ ...TYPE.fieldLabel, color: COLORS.accent }}>Contractor-ready report</span>
          <p className="truncate" style={{ ...TYPE.body, fontWeight: 600, color: COLORS.ink }}>
            {shown.title} <span style={{ ...TYPE.figure, fontSize: "14px", color: COLORS.inkMuted }}>· {shown.reference.ref} · v{shown.reference.version}{viewing ? " (saved)" : " (draft)"}</span>
          </p>
        </div>
        {/* On a phone Close stays beside the title and the other two get a line of their own. */}
        <div className="order-2 md:order-none basis-full md:basis-auto flex flex-wrap items-center gap-2">
          <PrimaryButton size="sm" onClick={() => setIsPrinting(true)} disabled={!shown.hasWork}>Print or save as PDF</PrimaryButton>
          {viewing ? <SecondaryButton onClick={() => setViewing(null)}>Back to the draft</SecondaryButton> : <SecondaryButton onClick={saveVersion} disabled={!report.hasWork}>Save version {nextVersion}</SecondaryButton>}
        </div>
        <SecondaryButton onClick={onClose} ariaLabel="Close the report" className="order-1 md:order-none">Close</SecondaryButton>
        <SlidingTabs label="Show" options={PANES} active={isPreviewing ? "preview" : "edit"} onChange={(pane) => setIsPreviewing(pane === "preview")} className="order-3 lg:hidden w-full" />
      </header>
      {isDraftRefused && <p role="alert" className="px-4 lg:px-6 py-2" style={{ ...TYPE.caption, color: COLORS.clay, borderBottom: `1px solid ${COLORS.hairline}` }}>This browser did not save your last change, because its storage is full or blocked. Print the report before you close it.</p>}
      {notice && <p role="status" className="px-4 lg:px-6 py-2" style={{ ...TYPE.caption, color: COLORS.inkMuted, borderBottom: `1px solid ${COLORS.hairline}` }}>{notice}</p>}

      <div className="flex-1 min-h-0 grid lg:grid-cols-12">
        {/* Form */}
        <div className={`${isPreviewing ? "hidden lg:flex" : "flex"} lg:col-span-5 xl:col-span-4 overflow-y-auto px-4 lg:px-5 py-4 flex-col gap-3`} style={{ borderRight: `1px solid ${COLORS.hairline}` }}>
          <p style={{ ...TYPE.caption, color: COLORS.inkMuted }}>
            Fill in what you know. Nothing is required: anything left blank prints as &ldquo;{TO_BE_CONFIRMED}&rdquo; so the contractor knows to check it.
            {missingCount > 0 ? ` ${missingCount} project fact${missingCount === 1 ? "" : "s"} still blank.` : ""}
          </p>

          <Group number={1} title="Project" hint={draft.intake.projectTitle || "Title, address, objectives, finish"} isOpen={open === 1} onToggle={() => setOpen(open === 1 ? 0 : 1)}>
            <TextInput label="Project title" value={draft.intake.projectTitle ?? ""} placeholder="Kitchen renovation" onChange={(projectTitle) => setIntake({ projectTitle })} />
            <TextInput label="Property address" value={draft.intake.address ?? ""} placeholder="Street, city, state, ZIP" onChange={(address) => setIntake({ address })} />
            <div className="grid grid-cols-2 gap-3">
              <TextInput label="Property type" value={draft.intake.propertyType ?? ""} placeholder="Single-family home" onChange={(propertyType) => setIntake({ propertyType })} />
              <TextInput label="Area" value={draft.intake.area ?? ""} placeholder="Kitchen" onChange={(area) => setIntake({ area })} />
            </div>
            <TextInput label="What you want to achieve" multiline value={draft.intake.objectives ?? ""} placeholder="More storage, an island, brighter lighting…" onChange={(objectives) => setIntake({ objectives })} />
            <div className="grid grid-cols-2 gap-3">
              <TextInput label="Desired finish" value={draft.intake.finishQuality ?? ""} placeholder="Mid-range, durable" onChange={(finishQuality) => setIntake({ finishQuality })} />
              <label className="block">
                <span className="block mb-1.5" style={{ ...TYPE.fieldLabel, fontWeight: 400, color: COLORS.inkMuted }}>Budget ($)</span>
                <input
                  type="number" min={0} step={1000} value={draft.intake.budget ?? ""} placeholder="Prefer not to say"
                  onChange={(event) => { const v = Number(event.target.value); setIntake({ budget: event.target.value === "" || !Number.isFinite(v) || v <= 0 ? null : v }); }}
                  className="ws-input w-full h-11 px-3 border" style={{ ...INPUT_STYLE, ...TYPE.body, color: COLORS.ink }}
                />
              </label>
            </div>
            <TextInput label="Preferred materials" multiline value={draft.intake.preferredMaterials ?? ""} placeholder="Quartz countertops, matte white cabinets…" onChange={(preferredMaterials) => setIntake({ preferredMaterials })} />
          </Group>

          <Group number={2} title="Measurements" hint="Correct or add what you have measured" isOpen={open === 2} onToggle={() => setOpen(open === 2 ? 0 : 2)}>
            <div className="grid grid-cols-2 gap-3">
              <MeasureInput label="Floor area" unit="sq ft" value={measurements.floorAreaSqFt} onChange={setMeasure("floorAreaSqFt")} />
              <MeasureInput label="Cabinet run" unit="linear ft" value={measurements.cabinetRunFt} onChange={setMeasure("cabinetRunFt")} />
              <MeasureInput label="Countertop area" unit="sq ft" value={measurements.countertopAreaSqFt} onChange={setMeasure("countertopAreaSqFt")} />
              <MeasureInput label="Backsplash area" unit="sq ft" value={measurements.backsplashAreaSqFt} onChange={setMeasure("backsplashAreaSqFt")} />
              <MeasureInput label="Ceiling height" unit="ft" value={measurements.ceilingHeightFt} onChange={setMeasure("ceilingHeightFt")} />
              <MeasureInput label="Light fixtures" unit="each" value={measurements.lightFixtures} onChange={setMeasure("lightFixtures")} />
            </div>
            <p style={{ ...TYPE.caption, color: COLORS.inkMuted }}>These are the kitchen planner&apos;s measurements: changing them here changes the estimate there too.</p>
          </Group>

          <Group number={3} title="Work packages" hint={`${report.packages.length} in the job · ${report.excludedPackages.length} excluded`} isOpen={open === 3} onToggle={() => setOpen(open === 3 ? 0 : 3)}>
            {allPackages.length === 0 ? (
              <p style={{ ...TYPE.body, color: COLORS.inkMuted }}>No work is selected in the kitchen planner yet. Choose cabinets, countertops, flooring or extras there first.</p>
            ) : (
              <ul>{allPackages.map((pkg) => <PackageRow key={pkg.id} pkg={pkg} state={inclusionOf(pkg.id)} onChange={(next) => setInclusion(pkg.id, next)} />)}</ul>
            )}
            <p style={{ ...TYPE.caption, color: COLORS.inkMuted }}>Optional work is priced separately and left out of the totals. Excluded work is listed as not part of the job.</p>
          </Group>

          <Group number={4} title="Photos & documents" hint={`${photos.length} photo${photos.length === 1 ? "" : "s"} · ${attachments.length} document${attachments.length === 1 ? "" : "s"}`} isOpen={open === 4} onToggle={() => setOpen(open === 4 ? 0 : 4)}>
            <div className="grid grid-cols-2 gap-3 empty:hidden">
              {photos.map((photo) => (
                <figure key={photo.id} className="flex flex-col gap-1">
                  {/* eslint-disable-next-line @next/next/no-img-element -- local object URL */}
                  <img src={photo.url} alt={photo.name} className="w-full object-cover" style={{ aspectRatio: "4 / 3", borderRadius: "var(--ws-radius)" }} />
                  {PHOTO_KIND_NOTE[photo.kind] && <span style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{PHOTO_KIND_NOTE[photo.kind]}, not on the cover</span>}
                  <input
                    aria-label={`Caption for ${photo.name}`} placeholder="Caption" value={draft.captions[photo.id] ?? ""}
                    onChange={(event) => setDraft((current) => ({ ...current, captions: { ...current.captions, [photo.id]: event.target.value } }))}
                    className="ws-input w-full h-10 px-3 border" style={{ ...INPUT_STYLE, ...TYPE.caption, color: COLORS.ink }}
                  />
                  <span><TextAction onClick={() => onRemovePhoto(photo.id)}>Remove<span className="sr-only"> {photo.name}</span></TextAction></span>
                </figure>
              ))}
            </div>
            <div className="flex flex-wrap gap-2">
              <SecondaryButton onClick={() => photoInput.current?.click()}>Add photos</SecondaryButton>
              <SecondaryButton onClick={() => docInput.current?.click()}>Add documents</SecondaryButton>
            </div>
            <input ref={photoInput} type="file" accept={PHOTO_ACCEPT} multiple className="sr-only" tabIndex={-1} onChange={addPhotos} />
            <input ref={docInput} type="file" accept=".pdf,.doc,.docx,.xls,.xlsx,.dwg,.dxf,.txt,image/*" multiple className="sr-only" tabIndex={-1} onChange={addDocuments} />
            {fileProblem && <p role="alert" style={{ ...TYPE.caption, color: COLORS.clay }}>{fileProblem}</p>}
            {attachments.length > 0 && (
              <ul className="flex flex-col gap-1.5">
                {attachments.map((doc) => (
                  <li key={doc.id} className="flex items-center justify-between gap-3" style={{ ...TYPE.caption, color: COLORS.ink }}>
                    <span className="truncate">{doc.name} <span style={{ color: COLORS.inkMuted }}>· {doc.detail}</span></span>
                    <TextAction onClick={() => setAttachments((current) => current.filter((item) => item.id !== doc.id))}>Remove<span className="sr-only"> {doc.name}</span></TextAction>
                  </li>
                ))}
              </ul>
            )}
            <p style={{ ...TYPE.caption, color: COLORS.inkMuted }}>Photos print in the report; documents are listed so you can send them alongside. Both stay in this browser tab and are not uploaded.</p>
          </Group>

          <Group number={5} title="Requirements & people" hint="Access, constraints, prepared for and by" isOpen={open === 5} onToggle={() => setOpen(open === 5 ? 0 : 5)}>
            <TextInput label="Known constraints" multiline value={draft.intake.constraints ?? ""} placeholder="Occupied home, HOA hours 8–5, street parking only…" onChange={(constraints) => setIntake({ constraints })} />
            <TextInput label="Must include or keep" multiline value={draft.intake.requirements ?? ""} placeholder="Keep the window, gas range stays…" onChange={(requirements) => setIntake({ requirements })} />
            <div className="grid grid-cols-2 gap-3">
              <TextInput label="Prepared for" value={draft.intake.preparedFor ?? ""} onChange={(preparedFor) => setIntake({ preparedFor })} />
              <TextInput label="Prepared by" value={draft.intake.preparedBy ?? ""} onChange={(preparedBy) => setIntake({ preparedBy })} />
              <TextInput label="Email" type="email" value={draft.intake.contact?.email ?? ""} onChange={(email) => setContact({ email })} />
              <TextInput label="Phone" type="tel" value={draft.intake.contact?.phone ?? ""} onChange={(phone) => setContact({ phone })} />
            </div>
          </Group>

          <Group number={6} title="Saved versions" hint={versions.length ? `${versions.length} saved in this browser` : "None yet"} isOpen={open === 6} onToggle={() => setOpen(open === 6 ? 0 : 6)}>
            {versions.length === 0 ? (
              <p style={{ ...TYPE.body, color: COLORS.inkMuted }}>Save a version before sending it, so you can see later exactly what each contractor received.</p>
            ) : (
              <ul>
                {versions.map((version) => (
                  <li key={version.version} className="flex items-center justify-between gap-3 py-2.5" style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
                    <span>
                      <span className="block" style={{ ...TYPE.body, color: COLORS.ink }}>Version {version.version} · {formatCurrency(version.report.cost.total.expected)}</span>
                      <span className="block" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{new Date(version.savedAt).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })}</span>
                    </span>
                    <TextAction onClick={() => setViewing(version)}>{viewing?.version === version.version ? "Showing" : "View"}</TextAction>
                  </li>
                ))}
              </ul>
            )}
          </Group>
        </div>

        {/* Preview */}
        <div className={`${isPreviewing ? "block" : "hidden"} lg:block lg:col-span-7 xl:col-span-8 overflow-y-auto px-3 py-4 lg:px-8 lg:py-8`} style={{ backgroundColor: COLORS.sidebar }}>
          <div style={{ boxShadow: SHADOW.sheet }}>
            <ContractorDocument report={shown} photos={viewing ? [] : docPhotos} attachments={viewing ? [] : attachments} />
          </div>
        </div>
      </div>

      {isPrinting && (
        <PrintLayer fileName={fileName} onDone={done}>
          <ContractorDocument report={shown} photos={viewing ? [] : docPhotos} attachments={viewing ? [] : attachments} />
        </PrintLayer>
      )}
    </motion.div>
  );
}
