/**
 * lib/propertySlots.ts
 *
 * Where each home's work is kept in this browser: its scenarios, kitchen
 * plan, renovation plan, notes, contractor drafts and saved reports. The
 * keys sit together so a home can be removed completely, and so work done
 * before a home was saved can be copied onto it.
 *
 * A null id is the sample property. Its slot may hold work for a home that
 * had no slot of its own yet. Nobody can tell which home, so it is only
 * copied when the user asks, and never deleted here.
 */

import { reportVersionsKey } from "./contractorReport";
import { perHomePersonalKeys } from "./personalSlots";
import { hasPlanChoices, readKitchenPlan, writeKitchenPlan } from "./kitchenRenovation/planStorage";
import { defaultPlanProjects, planSettingsKey, planStorageKey, readPlan, readPlanSettings, writePlan, writePlanSettings, type PlanProject } from "./renovationPlan";
import { notesStorageKey, readNotes, writeNotes } from "./reportPersonalisation";
import { clearScenarios, readScenarios, writeScenarios } from "./scenarioCompare";

export interface SlotStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/** The same string lib/kitchenRenovation/planStorage.ts writes to; the tests hold them together. */
export function kitchenPlanKey(id: string | null): string {
  const base = "evalative.dashboard.kitchenPlan.v1";
  return id ? `${base}:${encodeURIComponent(id)}` : base;
}

const slotKey = (prefix: string, id: string | null): string => `${prefix}:${id ? encodeURIComponent(id) : "sample"}`;

export const contractorDraftKey = (id: string | null): string => slotKey("evalative.contractorReport.draft.v1", id);
export const propertyReportVersionsKey = (id: string): string => slotKey("evalative.propertyReport.v1", id);
export const reportLayoutKey = (id: string | null): string => slotKey("evalative.report.layout.v1", id);

/** The parts of a plan the user can change, in a fixed order, so two plans can be compared. */
const planContent = (projects: readonly PlanProject[]): string =>
  JSON.stringify(projects.map((project) => [project.id, project.label, project.cost, project.valueAdded, project.isSelected, project.basis]));

interface WorkKind {
  /** As the user would name it. */
  label: string;
  isIn: (store: SlotStore, id: string | null) => boolean;
  /** Copies the sample's work of this kind. False when the browser refused. */
  copyFromSample: (store: SlotStore, toId: string) => boolean;
}

const WORK_KINDS: readonly WorkKind[] = [
  {
    label: "scenarios",
    isIn: (store, id) => readScenarios(store, id).length > 0,
    copyFromSample: (store, toId) => writeScenarios(store, toId, readScenarios(store, null)),
  },
  {
    label: "kitchen plan",
    // A plan that only records what the second photo shows is not work.
    isIn: (store, id) => hasPlanChoices(readKitchenPlan(store, id)),
    // What the home's own second photo shows stays as the user said.
    copyFromSample: (store, toId) => writeKitchenPlan(store, toId, JSON.stringify({ ...readKitchenPlan(store, null), afterPhotoKind: readKitchenPlan(store, toId)?.afterPhotoKind })),
  },
  {
    label: "renovation plan",
    // A plan that was opened and left as it starts is not work.
    isIn: (store, id) => planContent(readPlan(store, id)) !== planContent(defaultPlanProjects()),
    copyFromSample: (store, toId) => writePlan(store, toId, readPlan(store, null)) && writePlanSettings(store, toId, readPlanSettings(store, null)),
  },
  {
    label: "notes",
    isIn: (store, id) => readNotes(store, id).trim() !== "",
    copyFromSample: (store, toId) => writeNotes(store, toId, readNotes(store, null)),
  },
];

/** True when the home (null: the sample) has scenarios, a kitchen plan, a renovation plan or notes. */
export function hasSlotWork(store: SlotStore, id: string | null): boolean {
  // An empty id is not a home, and must not read as the sample.
  return id !== "" && WORK_KINDS.some((kind) => kind.isIn(store, id));
}

export interface CopiedWork {
  /** The kinds of work copied, in words for the user. */
  copied: string[];
  /** The kinds the browser refused to store. */
  failed: string[];
}

/** Copies the sample's work onto a home, only where that home has none of that kind. The sample keeps its own. */
export function copySampleWork(store: SlotStore, toId: string): CopiedWork {
  if (toId === "") return { copied: [], failed: [] };
  return WORK_KINDS.filter((kind) => kind.isIn(store, null) && !kind.isIn(store, toId)).reduce<CopiedWork>(
    (result, kind) =>
      kind.copyFromSample(store, toId)
        ? { ...result, copied: [...result.copied, kind.label] }
        : { ...result, failed: [...result.failed, kind.label] },
    { copied: [], failed: [] },
  );
}

function removeKey(store: SlotStore, key: string): boolean {
  try {
    store.removeItem(key);
    return true;
  } catch {
    return false;
  }
}

/**
 * Permanently removes everything kept for one home. Refuses an empty id,
 * which would be the sample. False when anything could not be removed.
 */
export function removePropertySlots(store: SlotStore, id: string): boolean {
  if (id === "") return false;
  const keys = [kitchenPlanKey(id), contractorDraftKey(id), reportVersionsKey(id), planStorageKey(id), planSettingsKey(id), notesStorageKey(id), propertyReportVersionsKey(id), reportLayoutKey(id), ...perHomePersonalKeys(id)];
  // Every key is tried, even after one fails.
  return [clearScenarios(store, id), ...keys.map((key) => removeKey(store, key))].every(Boolean);
}
