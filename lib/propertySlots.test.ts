import { describe, expect, test } from "vitest";
import { listReportVersions, reportVersionsKey } from "./contractorReport";
import { readKitchenPlan, writeAfterPhotoKind, writeKitchenPlan } from "./kitchenRenovation/planStorage";
import { DEFAULT_ASSUMPTIONS } from "./premiumTypes";
import {
  contractorDraftKey,
  copySampleWork,
  hasSlotWork,
  kitchenPlanKey,
  propertyReportVersionsKey,
  removePropertySlots,
  reportLayoutKey,
  type SlotStore,
} from "./propertySlots";
import { defaultPlanProjects, planSettingsKey, planStorageKey, readPlan, readPlanSettings, writePlan, writePlanSettings } from "./renovationPlan";
import { notesStorageKey, readNotes, writeNotes } from "./reportPersonalisation";
import { SCENARIOS_STORAGE_KEY, addScenario, readScenarios, writeScenarios } from "./scenarioCompare";

const A = "local-a";
const B = "local-b";

function memory(): SlotStore & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => { data.set(key, value); },
    removeItem: (key) => { data.delete(key); },
  };
}

const refuse = (): never => {
  throw new Error("blocked");
};
const blocked: SlotStore = { getItem: refuse, setItem: refuse, removeItem: refuse };

const ownPlan = () => defaultPlanProjects().map((project, index) => (index === 0 ? { ...project, isSelected: true } : project));
const kitchen = (description: string) => JSON.stringify({ description });

/** Every kind of work, saved for one home (null is the sample). */
function fill(store: SlotStore, id: string | null, label: string): void {
  writeScenarios(store, id, addScenario([], label, DEFAULT_ASSUMPTIONS));
  writeKitchenPlan(store, id, kitchen(label));
  writePlan(store, id, ownPlan());
  writeNotes(store, id, label);
}

describe("keys", () => {
  test("finds the kitchen plan, renovation plan and notes the workspace writes", () => {
    const store = memory();

    fill(store, "local/ü 1", "x");
    fill(store, null, "sample work");

    expect(store.getItem(kitchenPlanKey("local/ü 1"))).toBe(kitchen("x"));
    expect(store.getItem(kitchenPlanKey(null))).toBe(kitchen("sample work"));
    expect(store.getItem(planStorageKey("local/ü 1"))).not.toBeNull();
    expect(store.getItem(notesStorageKey("local/ü 1"))).toBe("x");
  });

  test("keeps the contractor draft's strings as they are in use, and names the new ones", () => {
    expect(contractorDraftKey(null)).toBe("evalative.contractorReport.draft.v1:sample");
    expect(contractorDraftKey("a b")).toBe("evalative.contractorReport.draft.v1:a%20b");
    expect(propertyReportVersionsKey("a b")).toBe("evalative.propertyReport.v1:a%20b");
    expect(reportLayoutKey("a b")).toBe("evalative.report.layout.v1:a%20b");
  });

  test("two browser-kept homes never read each other's work", () => {
    const store = memory();

    fill(store, A, "for A");

    expect(readScenarios(store, B)).toEqual([]);
    expect(readKitchenPlan(store, B)).toBeNull();
    expect(readPlan(store, B)).toEqual(defaultPlanProjects());
    expect(readNotes(store, B)).toBe("");
    expect(readScenarios(store, A)[0].name).toBe("for A");
  });
});

describe("hasSlotWork", () => {
  test("is true for any one kind of work and false for a home without any", () => {
    const writers: ((store: SlotStore) => void)[] = [
      (store) => writeScenarios(store, A, addScenario([], "one", DEFAULT_ASSUMPTIONS)),
      (store) => writeKitchenPlan(store, A, kitchen("one")),
      (store) => writePlan(store, A, ownPlan()),
      (store) => writeNotes(store, A, "one"),
    ];

    writers.forEach((write) => {
      const store = memory();
      write(store);
      expect(hasSlotWork(store, A)).toBe(true);
      expect(hasSlotWork(store, B)).toBe(false);
      expect(hasSlotWork(store, null)).toBe(false);
    });
  });

  test("does not count an untouched renovation plan, an empty scenario list or an empty id", () => {
    const store = memory();
    writePlan(store, A, defaultPlanProjects());
    writeScenarios(store, A, []);
    fill(store, null, "sample work");

    expect(hasSlotWork(store, A)).toBe(false);
    expect(hasSlotWork(store, "")).toBe(false);
  });
});

describe("copySampleWork", () => {
  test("copies everything into a home without work and leaves the sample as it was", () => {
    const store = memory();
    fill(store, null, "sample work");
    const before = Array.from(store.data).filter(([key]) => key !== SCENARIOS_STORAGE_KEY);

    const result = copySampleWork(store, A);

    expect(result).toEqual({ copied: ["scenarios", "kitchen plan", "renovation plan", "notes"], failed: [] });
    expect(readScenarios(store, A)).toEqual(readScenarios(store, null));
    expect(readScenarios(store, null)).toHaveLength(1);
    expect(readKitchenPlan(store, A)?.description).toBe("sample work");
    expect(readPlan(store, A)).toEqual(ownPlan());
    expect(readNotes(store, A)).toBe("sample work");
    before.forEach(([key, value]) => expect(store.getItem(key)).toBe(value));
  });

  test("never overwrites what the home already has", () => {
    const store = memory();
    fill(store, null, "sample work");
    fill(store, A, "A's own");
    store.removeItem(notesStorageKey(A));

    const result = copySampleWork(store, A);

    expect(result.copied).toEqual(["notes"]);
    expect(readScenarios(store, A)[0].name).toBe("A's own");
    expect(readKitchenPlan(store, A)?.description).toBe("A's own");
  });

  test("copies nothing without an id, and says what a full store refused", () => {
    const store = memory();
    fill(store, null, "sample work");
    const full: SlotStore = { ...store, setItem: refuse };

    expect(copySampleWork(store, "")).toEqual({ copied: [], failed: [] });
    expect(copySampleWork(full, A)).toEqual({ copied: [], failed: ["scenarios", "kitchen plan", "renovation plan", "notes"] });
  });
});

describe("work that belongs together", () => {
  test("a copied renovation plan brings its budget and months", () => {
    const store = memory();
    writePlan(store, null, defaultPlanProjects().map((project, index) => (index === 0 ? { ...project, isSelected: !project.isSelected } : project)));
    writePlanSettings(store, null, { budget: 42000, monthsOfWork: 5 });

    copySampleWork(store, A);

    expect(readPlanSettings(store, A)).toEqual({ budget: 42000, monthsOfWork: 5 });
  });

  test("saying only what the second photo shows does not count as a kitchen plan", () => {
    const store = memory();
    writeAfterPhotoKind(store, A, "concept");

    expect(hasSlotWork(store, A)).toBe(false);
  });

  test("copying a kitchen plan keeps what the home's own second photo shows", () => {
    const store = memory();
    fill(store, null, "sample work");
    writeAfterPhotoKind(store, A, "inspiration");

    copySampleWork(store, A);

    expect(readKitchenPlan(store, A)).toMatchObject({ description: "sample work", afterPhotoKind: "inspiration" });
  });
});

describe("removePropertySlots", () => {
  const extraKeys = (id: string) => [contractorDraftKey(id), reportVersionsKey(id), propertyReportVersionsKey(id), reportLayoutKey(id), planSettingsKey(id)];

  test("clears one home and leaves other homes and the sample untouched", () => {
    const store = memory();
    [A, B].forEach((id) => {
      fill(store, id, id);
      extraKeys(id).forEach((key) => store.setItem(key, "[]"));
    });
    fill(store, null, "sample work");
    store.setItem(contractorDraftKey(null), "{}");

    const isDone = removePropertySlots(store, A);

    expect(isDone).toBe(true);
    expect(hasSlotWork(store, A)).toBe(false);
    expect(Array.from(store.data.keys()).filter((key) => key.includes(A))).toEqual([]);
    expect(store.getItem(SCENARIOS_STORAGE_KEY)).not.toContain(A);
    expect(readScenarios(store, B)[0].name).toBe(B);
    expect(readNotes(store, B)).toBe(B);
    extraKeys(B).forEach((key) => expect(store.getItem(key)).toBe("[]"));
    expect(readScenarios(store, null)[0].name).toBe("sample work");
    expect(readKitchenPlan(store, null)?.description).toBe("sample work");
    expect(store.getItem(contractorDraftKey(null))).toBe("{}");
  });

  test("refuses an empty id, which would be the sample", () => {
    const store = memory();
    fill(store, null, "sample work");
    const before = Array.from(store.data);

    expect(removePropertySlots(store, "")).toBe(false);
    expect(Array.from(store.data)).toEqual(before);
  });
});

test("blocked storage reads as empty and never throws", () => {
  expect(hasSlotWork(blocked, A)).toBe(false);
  expect(copySampleWork(blocked, A)).toEqual({ copied: [], failed: [] });
  expect(removePropertySlots(blocked, A)).toBe(false);
  expect(listReportVersions(blocked, A)).toEqual([]);
});
