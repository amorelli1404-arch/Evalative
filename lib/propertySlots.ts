/**
 * lib/propertySlots.ts
 *
 * Where each property's work is kept in this browser: its scenarios,
 * renovation plan, notes and saved reports. The keys sit together so a
 * property can be removed completely, and so work done before a property
 * was saved can be copied onto it.
 *
 * The kitchen planner, renovation projects and contractor brief are gone.
 * What they stored is never read or copied, and goes only when its property
 * is removed.
 *
 * A null id is the sample property. Its slot may hold work for a property
 * that had no slot of its own yet. Nobody can tell which one, so it is only
 * copied when the user asks, and never deleted here.
 */

import { perHomePersonalKeys } from "./personalSlots";
import { kitchenPlanKey } from "./kitchenRenovation/planStorage";
import { defaultPlanProjects, planSettingsKey, planStorageKey, readPlan, readPlanSettings, writePlan, writePlanSettings, type PlanProject } from "./renovationPlan";
import { notesStorageKey, readNotes, writeNotes } from "./reportPersonalisation";
import { clearScenarios, readScenarios, writeScenarios } from "./scenarioCompare";

export interface SlotStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

const slotKey = (prefix: string, id: string | null): string => `${prefix}:${id ? encodeURIComponent(id) : "sample"}`;

/** The former contractor brief: its draft and its saved versions. */
export const contractorDraftKey = (id: string | null): string => slotKey("evalative.contractorReport.draft.v1", id);
export const contractorVersionsKey = (id: string | null): string => slotKey("evalative.contractorReport.v1", id);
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

/** True when the property (null: the sample) has scenarios, a renovation plan or notes. */
export function hasSlotWork(store: SlotStore, id: string | null): boolean {
  // An empty id is not a property, and must not read as the sample.
  return id !== "" && WORK_KINDS.some((kind) => kind.isIn(store, id));
}

export interface CopiedWork {
  /** The kinds of work copied, in words for the user. */
  copied: string[];
  /** The kinds the browser refused to store. */
  failed: string[];
}

/** Copies the sample's work onto a property, only where it has none of that kind. The sample keeps its own. */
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
 * Permanently removes everything kept for one property. Refuses an empty id,
 * which would be the sample. False when anything could not be removed.
 */
export function removePropertySlots(store: SlotStore, id: string): boolean {
  if (id === "") return false;
  const keys = [kitchenPlanKey(id), contractorDraftKey(id), contractorVersionsKey(id), planStorageKey(id), planSettingsKey(id), notesStorageKey(id), propertyReportVersionsKey(id), reportLayoutKey(id), ...perHomePersonalKeys(id)];
  // Every key is tried, even after one fails.
  return [clearScenarios(store, id), ...keys.map((key) => removeKey(store, key))].every(Boolean);
}
