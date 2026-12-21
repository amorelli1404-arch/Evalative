import { describe, expect, it } from "vitest";
import { calculateKitchenEstimate, type KitchenConfig, type KitchenMeasurements } from "../kitchenRenovation/estimate";
import type { KitchenPlan } from "../kitchenRenovation/planStorage";
import { DEFAULT_ADJUSTMENTS, EMPTY_ASSESSMENT, SCOPE_PRESETS } from "../kitchenRenovation/presets";
import { buildTimeline } from "../kitchenRenovation/timeline";
import {
  COST_BASIS,
  MAX_REPORT_VERSIONS,
  NOT_INSPECTED_NOTE,
  REPORT_DISCLAIMER,
  TO_BE_CONFIRMED,
  buildContractorReport,
  figureSource,
  listReportVersions,
  nextReportVersion,
  readReportVersion,
  reportRef,
  saveReportVersion,
  type ContractorIntake,
  type ContractorReport,
  type PackageEdits,
  type PackageId,
} from "./index";

const NOW = new Date(2026, 11, 21, 15, 0, 0);
const MEASURED: KitchenMeasurements = { floorAreaSqFt: 150, cabinetRunFt: 20, lightFixtures: 4 };
const NO_EXTRAS: KitchenConfig["extras"] = {
  backsplash: false, sinkAndTap: false, appliances: false, lighting: false, plumbingRelocation: false,
  electricalUpgrade: false, wallPainting: false, ceilingWork: false, island: false,
};
const NOTHING: KitchenConfig = { quality: "mid_range", cabinets: "retain", worktop: "retain", flooring: "retain", extras: NO_EXTRAS, layoutChange: false };
const FULL: KitchenConfig = {
  quality: "mid_range", cabinets: "semi_custom", worktop: "quartz", flooring: "porcelain", layoutChange: true,
  extras: { backsplash: true, sinkAndTap: true, appliances: true, lighting: true, plumbingRelocation: true, electricalUpgrade: true, wallPainting: true, ceilingWork: true, island: true },
};

function plan(config: KitchenConfig, overrides: Partial<KitchenPlan> = {}): KitchenPlan {
  return {
    description: "", assessment: EMPTY_ASSESSMENT, measurements: MEASURED, config, stateCode: null,
    adjustments: DEFAULT_ADJUSTMENTS, overrides: {}, ownValue: { isEdited: false }, afterValue: undefined, saved: [], ...overrides,
  } as KitchenPlan;
}

function build(config: KitchenConfig, options: { plan?: Partial<KitchenPlan>; intake?: ContractorIntake; edits?: PackageEdits; version?: number } = {}): ContractorReport {
  const p = plan(config, options.plan);
  const estimate = calculateKitchenEstimate(p.config, p.measurements, p.adjustments, p.overrides);
  return buildContractorReport({ plan: p, estimate, timeline: buildTimeline(p.config), intake: options.intake, edits: options.edits, generatedOn: NOW, propertyId: "prop-1", version: options.version });
}

function estimateOf(config: KitchenConfig, p: Partial<KitchenPlan> = {}) {
  const full = plan(config, p);
  return calculateKitchenEstimate(full.config, full.measurements, full.adjustments, full.overrides);
}

const ids = (report: ContractorReport): PackageId[] => report.packages.map((p) => p.id);

describe("packages", () => {
  it("lists a full renovation in build order, numbered from 1", () => {
    const report = build(FULL);
    expect(ids(report)).toEqual([
      "protection", "removal", "layout", "plumbing", "electrical", "surface_prep", "flooring", "cabinets",
      "island", "countertops", "backsplash", "sink_faucet", "painting", "appliances", "lighting", "handover",
    ]);
    expect(report.packages.map((p) => p.number)).toEqual(Array.from({ length: 16 }, (_, i) => i + 1));
    expect(report.hasWork).toBe(true);
  });

  it("includes only what was selected: a cosmetic refresh has no removal, flooring or countertops", () => {
    const report = build(SCOPE_PRESETS.cosmetic.config);
    expect(ids(report)).not.toContain("removal");
    expect(ids(report)).not.toContain("flooring");
    expect(ids(report)).not.toContain("countertops");
    expect(ids(report)).not.toContain("layout");
    expect(ids(report)[0]).toBe("protection");
    expect(ids(report)[ids(report).length - 1]).toBe("handover");
  });

  it("a single item gives exactly that package between protection and handover", () => {
    const report = build({ ...NOTHING, extras: { ...NO_EXTRAS, sinkAndTap: true } });
    expect(ids(report)).toEqual(["protection", "sink_faucet", "handover"]);
    expect(report.packages[1].dependsOn).toEqual(["protection"]);
    expect(report.packages[2].dependsOn).toEqual(["sink_faucet"]);
  });

  it("every dependency points at an earlier package in the report", () => {
    for (const config of [FULL, SCOPE_PRESETS.cosmetic.config, SCOPE_PRESETS.partial.config, SCOPE_PRESETS.complete.config, SCOPE_PRESETS.premium.config]) {
      const report = build(config);
      const order = ids(report);
      for (const p of report.packages) {
        for (const dependency of p.dependsOn) expect(order.indexOf(dependency)).toBeLessThan(order.indexOf(p.id));
        expect(order.indexOf(p.id)).toBeGreaterThanOrEqual(0);
      }
    }
  });

  it("with no work selected there are no packages and the summary says so", () => {
    const report = build(NOTHING);
    expect(report.hasWork).toBe(false);
    expect(report.packages).toEqual([]);
    expect(report.quantitySchedule).toEqual([]);
    expect(report.technical).toEqual([]);
    expect(report.summary[0]).toContain("No renovation work is selected");
    expect(report.cost.total).toEqual({ low: 0, expected: 0, high: 0 });
  });

  it("a layout change is listed with no price and a clear statement that none is held", () => {
    const report = build({ ...NOTHING, layoutChange: true });
    expect(ids(report)).toEqual(["protection", "layout", "handover"]);
    const layout = report.packages[1];
    expect(layout.toConfirm.join(" ")).toContain("holds no figure");
    expect(layout.toConfirm.join(" ")).toContain("neither is selected");
    // The permit line belongs to the package that causes it.
    expect(layout.quantities.map((q) => q.label)).toEqual(["Building and trade permits"]);
    expect(report.cost.exclusions.join(" ")).toContain("The layout change itself");
    expect(report.technical[0]).toContain("load-bearing");
  });

  it("the permit is counted once, with the first package that needs it", () => {
    const report = build({ ...NOTHING, extras: { ...NO_EXTRAS, plumbingRelocation: true, electricalUpgrade: true } });
    const withPermit = report.packages.filter((p) => p.quantities.some((q) => q.label === "Building and trade permits"));
    expect(withPermit.map((p) => p.id)).toEqual(["plumbing"]);
  });
});

describe("cost", () => {
  it("with nothing excluded the totals equal the kitchen estimate to the dollar", () => {
    for (const config of [FULL, SCOPE_PRESETS.cosmetic.config, SCOPE_PRESETS.partial.config, SCOPE_PRESETS.complete.config, SCOPE_PRESETS.premium.config]) {
      for (const adjustments of [DEFAULT_ADJUSTMENTS, { localLaborPercent: 12, salesTaxPercent: 7.25, contingencyPercent: 15 }]) {
        const estimate = estimateOf(config, { adjustments });
        const report = build(config, { plan: { adjustments } });
        expect(report.cost.total).toEqual({ low: estimate.low.total, expected: estimate.expected.total, high: estimate.high.total });
        expect(report.cost.subtotal.expected).toBe(estimate.expected.subtotal);
        expect(report.cost.salesTax.expected).toBe(estimate.expected.salesTax);
        expect(report.cost.contingency.expected).toBe(estimate.expected.contingency);
        expect(report.cost.materials).toBe(estimate.materials);
        expect(report.cost.labor).toBe(estimate.labor);
        const packageSum = report.packages.reduce((sum, p) => sum + (p.cost?.expected ?? 0), 0);
        expect(packageSum).toBe(estimate.expected.subtotal);
        expect(report.cost.byCategory.reduce((sum, row) => sum + row.expected, 0)).toBe(estimate.expected.subtotal);
      }
    }
  });

  it("excluding a package removes exactly its lines and lists it as excluded", () => {
    const base = build(FULL);
    const without = build(FULL, { edits: { excluded: ["island"] } });
    const island = base.packages.find((p) => p.id === "island")!;
    expect(ids(without)).not.toContain("island");
    expect(without.excludedPackages.map((p) => p.id)).toEqual(["island"]);
    expect(without.excludedPackages[0].excluded).toBe(true);
    expect(base.cost.subtotal.expected - without.cost.subtotal.expected).toBe(island.cost!.expected);
    expect(base.cost.subtotal.low - without.cost.subtotal.low).toBe(island.cost!.low);
    expect(without.cost.exclusions).toContain("Kitchen island: excluded by the homeowner.");
    expect(without.packages.map((p) => p.number)).toEqual(Array.from({ length: 15 }, (_, i) => i + 1));
    // Countertops depended on the island; with it gone they wait on what the island waited on.
    expect(without.packages.find((p) => p.id === "countertops")!.dependsOn).toEqual(["cabinets"]);
    expect(without.quotationRequest.responseRows.map((r) => r.title)).not.toContain("Kitchen island");
  });

  it("an optional package stays in the brief but outside the totals", () => {
    const base = build(FULL);
    const optional = build(FULL, { edits: { optional: ["backsplash"] } });
    const backsplash = optional.packages.find((p) => p.id === "backsplash")!;
    expect(backsplash.optional).toBe(true);
    expect(optional.cost.options).toEqual([{ id: "backsplash", title: "Backsplash", cost: backsplash.cost }]);
    expect(base.cost.subtotal.expected - optional.cost.subtotal.expected).toBe(backsplash.cost!.expected);
    expect(optional.quotationRequest.responseRows.find((r) => r.title === "Backsplash")!.isOption).toBe(true);
    expect(optional.summary[1]).toContain("1 of them to be priced as an option");
    // Base work never waits on an option: handover waited on lighting, now on what lighting waited on.
    const lit = build(FULL, { edits: { optional: ["lighting"] } });
    expect(lit.packages.find((p) => p.id === "handover")!.dependsOn).toEqual(["painting"]);
    expect(lit.packages.find((p) => p.id === "lighting")!.dependsOn).toEqual(["painting"]);
    for (const p of lit.packages) if (!p.optional) for (const d of p.dependsOn) expect(lit.packages.find((q) => q.id === d)!.optional).toBe(false);
  });

  it("protection and handover cannot be excluded or made optional; unknown ids are ignored", () => {
    const report = build(FULL, { edits: { excluded: ["protection", "handover"], optional: ["protection"] } });
    expect(ids(report)).toContain("protection");
    expect(ids(report)).toContain("handover");
    expect(report.excludedPackages).toEqual([]);
    expect(build(SCOPE_PRESETS.cosmetic.config, { edits: { excluded: ["island"] } }).excludedPackages).toEqual([]);
  });

  it("excluded wins when a package is both excluded and optional", () => {
    const report = build(FULL, { edits: { excluded: ["island"], optional: ["island"] } });
    expect(report.cost.options).toEqual([]);
    expect(report.excludedPackages.map((p) => p.id)).toEqual(["island"]);
  });

  it("states the sales tax assumption either way", () => {
    expect(build(FULL).cost.salesTaxAssumption).toContain("No sales tax is included");
    expect(build(FULL).cost.exclusions).toContain("Sales tax.");
    const taxed = build(FULL, { plan: { adjustments: { ...DEFAULT_ADJUSTMENTS, salesTaxPercent: 8 } } });
    expect(taxed.cost.salesTaxAssumption).toContain("8% on materials only");
    expect(taxed.cost.exclusions).not.toContain("Sales tax.");
    expect(taxed.cost.salesTax.expected).toBeGreaterThan(0);
  });

  it("compares the homeowner's budget with the range, or says nothing without one", () => {
    const report = build(FULL);
    expect(report.cost.budgetNote).toBeNull();
    const { low, expected, high } = report.cost.total;
    expect(build(FULL, { intake: { budget: high + 1 } }).cost.budgetNote).toContain("above the high end");
    expect(build(FULL, { intake: { budget: expected + 1 } }).cost.budgetNote).toContain("above the expected figure");
    expect(build(FULL, { intake: { budget: expected - 1000 } }).cost.budgetNote).toContain("by $1,000");
    expect(build(FULL, { intake: { budget: low - 1 } }).cost.budgetNote).toContain("below the low end");
    expect(build(FULL, { intake: { budget: 0 } }).cost.budgetNote).toBeNull();
    expect(build(FULL, { intake: { budget: null } }).cost.budgetNote).toBeNull();
  });

  it("always carries the not-a-quotation line", () => {
    expect(build(FULL).cost.basis).toBe(COST_BASIS);
    expect(COST_BASIS).toContain("not a contractor quotation");
  });
});

describe("quantities and provenance", () => {
  it("maps where a figure came from", () => {
    expect(figureSource("measured")).toBe("user");
    expect(figureSource("override")).toBe("user");
    expect(figureSource("estimated")).toBe("calculated");
    expect(figureSource("fixed")).toBe("estimated");
    expect(figureSource("missing")).toBe("contractor");
  });

  it("labels measured, calculated and one-job quantities on the packages", () => {
    const report = build(FULL);
    const quantity = (id: PackageId) => report.packages.find((p) => p.id === id)!.quantities[0];
    expect(quantity("flooring")).toMatchObject({ value: 150, unit: "sq ft", source: "user" });
    expect(quantity("cabinets")).toMatchObject({ value: 20, unit: "linear ft", source: "user" });
    expect(quantity("countertops")).toMatchObject({ value: 42.5, unit: "sq ft", source: "calculated" });
    expect(quantity("countertops").method).toContain("25.5 in countertop depth");
    expect(quantity("sink_faucet")).toMatchObject({ value: 1, unit: "job", source: "estimated" });
    expect(quantity("lighting")).toMatchObject({ value: 4, unit: "each", source: "user" });
  });

  it("an unmeasured quantity is empty, marked for the contractor, unpriced and asked about", () => {
    const report = build({ ...NOTHING, flooring: "vinyl" }, { plan: { measurements: {} } });
    const flooring = report.packages.find((p) => p.id === "flooring")!;
    expect(flooring.quantities[0]).toMatchObject({ value: null, source: "contractor" });
    expect(flooring.cost).toBeNull();
    expect(flooring.toConfirm[flooring.toConfirm.length - 1]).toContain("quantity not measured");
    expect(report.cost.unpriced.length).toBeGreaterThan(0);
    expect(report.quantitySchedule.slice(0, 3).every((q) => q.value === null && q.source === "contractor")).toBe(true);
    expect(report.summary.join(" ")).toContain("could be priced yet");
  });

  it("the homeowner's own override counts as supplied by them", () => {
    const report = build({ ...NOTHING, worktop: "quartz" }, { plan: { overrides: { worktopQuartz: { quantity: 55 } } } });
    expect(report.packages.find((p) => p.id === "countertops")!.quantities[0]).toMatchObject({ value: 55, source: "user" });
  });

  it("the quantity schedule starts with the three site measurements, then what is not directly measured", () => {
    const schedule = build(FULL).quantitySchedule;
    expect(schedule.slice(0, 3).map((q) => q.label)).toEqual(["Kitchen floor area", "Cabinet run", "Ceiling height"]);
    expect(schedule[2]).toMatchObject({ value: null, source: "contractor" });
    expect(schedule.some((q) => q.source === "calculated")).toBe(true);
  });

  it("the materials schedule has one provisional row per material line and nothing for labor-only packages", () => {
    const rows = build(FULL).materialsSchedule;
    expect(rows.map((r) => r.category)).toEqual(["Flooring", "Cabinetry", "Island", "Countertops", "Backsplash", "Sink and faucet", "Paint", "Appliances", "Lighting"]);
    expect(rows.every((r) => r.provisional && r.quality === "Mid-range" && r.alternatives.length === 0 && r.finish === null)).toBe(true);
    expect(rows[3]).toMatchObject({ specification: "Quartz countertop", quantity: 42.5, unit: "sq ft", source: "calculated" });
  });
});

describe("the rest of the brief", () => {
  it("fills missing project facts with 'to be confirmed' and never invents them", () => {
    const report = build(FULL);
    const value = (label: string) => report.project.find((f) => f.label === label)!;
    expect(value("Property address")).toEqual({ label: "Property address", value: TO_BE_CONFIRMED, isConfirmed: false });
    expect(value("Renovation area").value).toBe("Kitchen");
    expect(value("Finish quality").value).toBe("Mid-range");
    expect(value("Budget")).toEqual({ label: "Budget", value: "Not stated", isConfirmed: false });
    expect(report.parties).toEqual([]);
    expect(report.title).toBe("Kitchen renovation");
  });

  it("uses what the homeowner supplied, tidied", () => {
    const report = build(FULL, {
      intake: { address: " 12 Oak St,  Austin TX ", objectives: "Open, bright and easy to clean.", budget: 60000, preparedFor: "Dana Reyes", contact: { email: "dana@example.com" } },
      plan: { description: "Galley kitchen, original 1990s." },
    });
    expect(report.title).toBe("Kitchen renovation, 12 Oak St, Austin TX");
    expect(report.project.find((f) => f.label === "Budget")!.value).toBe("$60,000");
    expect(report.project.find((f) => f.label === "Homeowner's description")!.value).toBe("Galley kitchen, original 1990s.");
    expect(report.parties.map((f) => f.label)).toEqual(["Prepared for", "Email"]);
    expect(report.summary.join(" ")).toContain("Open, bright and easy to clean.");
    expect(build(FULL, { intake: { projectTitle: "Reyes kitchen" } }).title).toBe("Reyes kitchen");
  });

  it("reports condition as the homeowner's own, with the not-inspected note", () => {
    const report = build(FULL, { plan: { assessment: { ...EMPTY_ASSESSMENT, cabinets: "worn", plumbing: "damaged" } } });
    expect(report.condition.note).toBe(NOT_INSPECTED_NOTE);
    expect(report.condition.isReported).toBe(true);
    const silent = build(FULL).condition;
    expect(silent.isReported).toBe(false);
    expect(silent.note).toMatch(/^Condition not reported by the homeowner; to be assessed on site\. Nothing was inspected/);
    expect(report.condition.rows).toHaveLength(6);
    expect(report.condition.rows.every((row) => row.source === "Homeowner-reported")).toBe(true);
    expect(report.condition.rows.find((row) => row.part === "cabinets")!.conditionLabel).toBe("Worn");
    expect(report.condition.rows.find((row) => row.part === "walls")!.conditionLabel).toBe("Not assessed");
    expect(report.technical.join(" ")).toContain("Plumbing: the homeowner reports damage");
  });

  it("technical items ask for inspection and never state approval", () => {
    const technical = build(FULL).technical;
    expect(technical.length).toBeGreaterThan(5);
    expect(technical[technical.length - 1]).toContain("local building department");
    expect(technical.join(" ")).not.toMatch(/\b(approved|complies|compliant|is safe|certified)\b/i);
    const stoneOnOldBoxes = build({ ...NOTHING, worktop: "granite" }).technical.join(" ");
    expect(stoneOnOldBoxes).toContain("carry a stone or porcelain slab");
  });

  it("carries the kitchen timeline as provisional, with fabrication able to overlap", () => {
    const report = build(FULL);
    const timeline = buildTimeline(FULL);
    expect(report.timeline.phases.map((p) => p.key)).toEqual(timeline.phases.map((p) => p.key));
    expect(report.timeline.total).toBe(`${timeline.minWeeks} to ${timeline.maxWeeks} weeks`);
    expect(report.timeline.note).toContain("Provisional");
    const fabrication = report.timeline.phases.find((p) => p.key === "worktop_fabrication")!;
    expect(fabrication).toMatchObject({ isWaiting: true, canOverlap: true, duration: "5-15 working days", label: "Countertop templating and fabrication" });
    expect(report.timeline.phases.find((p) => p.key === "appliances")!.duration).toBe("1 working day");
    expect(build(NOTHING).timeline.total).toBe("No work selected");
  });

  it("asks for one priced row per package and the standard assurances", () => {
    const request = build(FULL).quotationRequest;
    expect(request.responseRows).toHaveLength(16);
    const text = request.requirements.join(" ");
    for (const word of ["disposal", "protected", "license and insurance", "Warranty", "payment schedule", "Permits"]) expect(text).toContain(word);
  });

  it("has a three-part checklist and the disclaimer", () => {
    const report = build(FULL);
    expect(report.checklist.before.length).toBeGreaterThan(3);
    expect(report.checklist.during.length).toBeGreaterThan(2);
    expect(report.checklist.after.length).toBeGreaterThan(2);
    expect(report.disclaimer).toBe(REPORT_DISCLAIMER);
  });

  it("uses US terms and never prints a broken value", () => {
    for (const config of [FULL, SCOPE_PRESETS.cosmetic.config, NOTHING]) {
      const text = JSON.stringify(build(config, { plan: { measurements: {} } }));
      expect(text).not.toMatch(/NaN|undefined|Infinity|\[object/);
      const printed = text.replace(/"(key|dependsOn|part)":"[a-z_]*"/g, "");
      expect(printed).not.toMatch(/worktop|\btap\b|labour|€|\bVAT\b|m²|skirting|licence|organis/i);
    }
  });
});

describe("reference and versions", () => {
  function memory(initial: Record<string, string> = {}) {
    const data = { ...initial };
    return { data, getItem: (k: string) => (k in data ? data[k] : null), setItem: (k: string, v: string) => { data[k] = v; } };
  }

  it("gives a stable reference per property and day", () => {
    expect(reportRef("prop-1", NOW)).toMatch(/^EV-K-261221-[0-9A-F]{4}$/);
    expect(reportRef("prop-1", NOW)).toBe(reportRef("prop-1", new Date(2026, 11, 21, 1)));
    expect(reportRef("prop-1", NOW)).not.toBe(reportRef("prop-2", NOW));
    expect(reportRef(null, NOW)).toMatch(/^EV-K-261221-/);
    expect(reportRef("prop-1", new Date("nope"))).toMatch(/^EV-K-000000-/);
    const report = build(FULL, { version: 3 });
    expect(report.reference).toEqual({ ref: reportRef("prop-1", NOW), version: 3, date: "Dec 21, 2026" });
    expect(build(FULL).reference.version).toBe(1);
  });

  it("saves numbered versions per property and reads them back", () => {
    const store = memory();
    expect(nextReportVersion(store, "prop-1")).toBe(1);
    const first = saveReportVersion(store, "prop-1", build(FULL), NOW)!;
    const second = saveReportVersion(store, "prop-1", build(SCOPE_PRESETS.cosmetic.config), new Date(2026, 11, 22))!;
    expect([first.version, second.version]).toEqual([1, 2]);
    expect(second.report.reference.version).toBe(2);
    expect(nextReportVersion(store, "prop-1")).toBe(3);
    expect(listReportVersions(store, "prop-1").map((v) => v.version)).toEqual([2, 1]);
    expect(listReportVersions(store, "prop-1")[1].report.title).toBe("Kitchen renovation");
    expect(saveReportVersion(memory(), "prop-1", build(FULL))!.version).toBe(1);
    expect(readReportVersion(store, "prop-1", 1)!.report.packages).toHaveLength(16);
    expect(readReportVersion(store, "prop-1", 9)).toBeNull();
    expect(listReportVersions(store, "prop-2")).toEqual([]);
    expect(listReportVersions(store, null)).toEqual([]);
  });

  it("keeps only the newest few and never reuses a number", () => {
    const store = memory();
    for (let i = 0; i < MAX_REPORT_VERSIONS + 2; i += 1) saveReportVersion(store, null, build(FULL), NOW);
    const versions = listReportVersions(store, null).map((v) => v.version);
    expect(versions).toHaveLength(MAX_REPORT_VERSIONS);
    expect(versions[0]).toBe(MAX_REPORT_VERSIONS + 2);
    expect(nextReportVersion(store, null)).toBe(MAX_REPORT_VERSIONS + 3);
  });

  it("ignores damaged storage and reports a refused save", () => {
    const key = "evalative.contractorReport.v1:prop-1";
    expect(listReportVersions(memory({ [key]: "{oops" }), "prop-1")).toEqual([]);
    expect(listReportVersions(memory({ [key]: JSON.stringify([{ version: 1 }, "x", { version: 2, savedAt: "2026-12-21T00:00:00Z", report: { kind: "bathroom" } }]) }), "prop-1")).toEqual([]);
    const blocked = { getItem: () => null, setItem: () => { throw new Error("full"); } };
    expect(saveReportVersion(blocked, "prop-1", build(FULL), NOW)).toBeNull();
  });
});
