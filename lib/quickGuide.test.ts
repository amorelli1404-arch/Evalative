import { describe, expect, test } from "vitest";
import { DEFAULT_ASSUMPTIONS } from "./premiumTypes";
import {
  GUIDE_SNAPSHOT_KEY,
  GUIDE_STEPS,
  PUT_BACK,
  changedFigures,
  guideSnapshotKey,
  hasSameMarks,
  parseGuideSnapshot,
  takeGuideSnapshot,
  type GuideTopic,
} from "./quickGuide";
import { viewOf } from "./workspaceNav";

const TOPICS: GuideTopic[] = ["navigation", "inputs", "decisions", "results", "assumptions", "reports"];
const words = (text: string) => text.split(/\s+/).filter(Boolean).length;
const LIMITS = { homeValue: { min: 0 }, downPaymentPercent: { min: 0, max: 100 } };
const none = () => false;

describe.each(["max", "pro"] as const)("the steps on %s", (tier) => {
  const steps = GUIDE_STEPS[tier];

  test("cover the six topics in order", () => {
    expect(steps.map((step) => step.topic)).toEqual(TOPICS);
  });

  test("have a title of two to four words and at most three short sentences", () => {
    for (const { title, text } of steps) {
      expect(words(title), title).toBeGreaterThanOrEqual(2);
      expect(words(title), title).toBeLessThanOrEqual(4);
      expect(text.split(/[.!?](?:\s|$)/).filter(Boolean).length, text).toBeLessThanOrEqual(2);
      expect(words(text), text).toBeLessThanOrEqual(25);
    }
  });

  test("can be read in under a minute", () => {
    expect(steps.reduce((sum, { title, text }) => sum + words(title) + words(text), 0)).toBeLessThanOrEqual(150);
  });

  test("point at a control on a view this plan has", () => {
    for (const { target, view } of steps) {
      expect(target).toMatch(/^\[data-guide="[a-z-]+"\]/);
      if (view === null) continue;
      const found = viewOf(view.key);
      expect(found, view.key).toBeDefined();
      expect(tier === "max" || !found?.maxOnly).toBe(true);
    }
  });

  test("are in plain words", () => {
    const copy = [...steps.flatMap(({ title, text }) => [title, text]), ...Object.values(PUT_BACK)].join(" ");
    expect(copy).not.toMatch(/—|coming soon|prototype|early version|\bAI\b|leverage|ROI|NOI/);
  });
});

test("Pro is never told about a comparison only Max has", () => {
  const copy = GUIDE_STEPS.pro.map(({ text }) => text).join(" ");
  expect(copy).not.toMatch(/capital decisions|refinance|four decisions/i);
});

test("Pro's steps use the names its menu has", () => {
  const copy = GUIDE_STEPS.pro.map(({ text }) => text).join(" ");
  for (const key of ["financial", "rental", "renovation"]) expect(copy).toContain(viewOf(key)!.label);
});

describe("the snapshot", () => {
  const typedRent = (key: string) => key === "monthlyRent";
  const taken = takeGuideSnapshot({ ...DEFAULT_ASSUMPTIONS, monthlyRent: 3100 }, typedRent, false);

  test("comes back from storage as it was", () => {
    expect(parseGuideSnapshot(JSON.stringify(taken), LIMITS)).toEqual(taken);
    expect(taken.typed).toEqual(["monthlyRent"]);
  });

  test("is a copy, not the live set", () => {
    const live = { ...DEFAULT_ASSUMPTIONS };
    expect(takeGuideSnapshot(live, none, false).assumptions).not.toBe(live);
  });

  test.each([
    ["nothing stored", null],
    ["not JSON", "{oops"],
    ["a list", "[]"],
    ["no figures", JSON.stringify({ typed: [], isReset: false })],
    ["a figure missing", JSON.stringify({ ...taken, assumptions: { ...taken.assumptions, homeValue: undefined } })],
    ["a figure that is text", JSON.stringify({ ...taken, assumptions: { ...taken.assumptions, homeValue: "425000" } })],
    ["a figure outside its limits", JSON.stringify({ ...taken, assumptions: { ...taken.assumptions, downPaymentPercent: 400 } })],
    ["no list of typed figures", JSON.stringify({ ...taken, typed: "monthlyRent" })],
    ["no word on a reset", JSON.stringify({ ...taken, isReset: undefined })],
  ])("is refused with %s", (_name, raw) => {
    expect(parseGuideSnapshot(raw, LIMITS)).toBeNull();
  });

  test("drops unknown names from the typed figures", () => {
    expect(parseGuideSnapshot(JSON.stringify({ ...taken, typed: ["monthlyRent", "nonsense", 4] }), LIMITS)?.typed).toEqual(["monthlyRent"]);
  });

  test("has a place of its own for each home", () => {
    expect(guideSnapshotKey(null)).toBe(GUIDE_SNAPSHOT_KEY);
    expect(guideSnapshotKey("own:1 a")).toBe(`${GUIDE_SNAPSHOT_KEY}:own%3A1%20a`);
  });
});

describe("what changed", () => {
  test("names the figures that differ, and only those", () => {
    expect(changedFigures(DEFAULT_ASSUMPTIONS, { ...DEFAULT_ASSUMPTIONS })).toEqual([]);
    expect(changedFigures(DEFAULT_ASSUMPTIONS, { ...DEFAULT_ASSUMPTIONS, monthlyRent: 1, homeValue: 2 }).sort()).toEqual(["homeValue", "monthlyRent"]);
  });

  test("notices a figure typed again at the same value", () => {
    const snapshot = takeGuideSnapshot(DEFAULT_ASSUMPTIONS, none, false);
    expect(hasSameMarks(snapshot, none, false)).toBe(true);
    expect(hasSameMarks(snapshot, (key) => key === "homeValue", false)).toBe(false);
    expect(hasSameMarks(snapshot, none, true)).toBe(false);
  });
});
