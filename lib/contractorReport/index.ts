/**
 * lib/contractorReport/index.ts
 *
 * Builds a Contractor-Ready Renovation Report for a kitchen from what the
 * kitchen planner already holds: the homeowner's choices (KitchenConfig),
 * their measurements, their own condition checklist, and the cost estimate
 * and timeline calculated from them (lib/kitchenRenovation).
 *
 * What this module adds is organization, not new figures:
 *   - the selected work grouped into packages in the order it is built;
 *   - every quantity labelled with where it came from;
 *   - costs regrouped by package, so excluding a package or pricing it as
 *     an option changes the totals by exactly that package's lines;
 *   - the questions a contractor has to answer.
 *
 * Only work the homeowner selected appears. Nothing is added "while you are
 * at it". Costs are the estimate's own lines; with nothing excluded the
 * totals equal KitchenEstimate's to the dollar. Nothing here is an
 * inspection, an approval or a quotation, and the report says so.
 */

import { formatCalendarDate } from "../sourceMeta";
import type { EstimateLine, KitchenEstimate, QuantitySource } from "../kitchenRenovation/estimate";
import type { KitchenPlan } from "../kitchenRenovation/planStorage";
import { ASSESSED_PARTS, type AssessedPart, type Condition } from "../kitchenRenovation/presets";
import { QUALITY_LABELS, type PriceId } from "../kitchenRenovation/pricing";
import type { RenovationTimeline } from "../kitchenRenovation/timeline";
import {
  TO_BE_CONFIRMED,
  type ConditionRow,
  type ContractorIntake,
  type ContractorReport,
  type CostCategoryRow,
  type CostRange,
  type FigureSource,
  type MaterialRow,
  type PackageEdits,
  type PackageId,
  type ReportCost,
  type ReportField,
  type ReportQuantity,
  type ReportTimeline,
  type SavedReportVersion,
  type WorkPackage,
} from "./types";

export * from "./types";

export const REPORT_DISCLAIMER =
  "This document is a homeowner's renovation brief prepared to request quotations. It is not an inspection, an engineering or code-compliance assessment, a permit, or a contractor's quotation. Costs are preliminary estimates from published national price ranges. Quantities and site conditions must be verified on site by the contractor before quoting.";

export const COST_BASIS =
  "Preliminary estimate, not a contractor quotation. Figures are national published price ranges applied to the quantities in this report; a contractor's own measurements and local prices will differ.";

export const NOT_INSPECTED_NOTE =
  "Condition is as reported by the homeowner from a visual check. Nothing was inspected, opened up or tested, and hidden conditions (wiring, plumbing, subfloor, moisture, structure) are unknown.";

export const CONDITION_NOT_REPORTED = "Condition not reported by the homeowner; to be assessed on site.";

export const TIMELINE_NOTE =
  "Provisional. Durations are planning assumptions in working days, not a contractor's schedule. Ordering lead times, inspections and the contractor's availability are not included.";

const CONDITION_LABELS: Record<Condition, string> = { good: "Good", worn: "Worn", damaged: "Damaged", unknown: "Not assessed" };
const PART_LABELS: Record<AssessedPart, string> = {
  cabinets: "Cabinet boxes",
  worktops: "Countertops",
  flooring: "Flooring",
  walls: "Walls and ceiling",
  plumbing: "Plumbing",
  electrical: "Electrical",
};

const CABINET_WORDS: Record<KitchenPlan["config"]["cabinets"], string> = {
  retain: "existing cabinets kept as they are",
  repaint: "existing cabinets repainted",
  reface: "existing cabinet boxes kept, with new doors and fronts",
  stock: "new stock cabinets",
  semi_custom: "new semi-custom cabinets",
  custom: "new custom cabinets",
};
const COUNTERTOP_WORDS: Record<KitchenPlan["config"]["worktop"], string> = {
  retain: "existing countertops kept",
  laminate: "new laminate countertops",
  wood: "new wood (butcher block) countertops",
  quartz: "new quartz countertops",
  granite: "new granite countertops",
  marble: "new marble countertops",
  porcelain: "new porcelain slab countertops",
};
const FLOORING_WORDS: Record<KitchenPlan["config"]["flooring"], string> = {
  retain: "existing floor kept",
  ceramic: "new ceramic tile floor",
  porcelain: "new porcelain tile floor",
  stone: "new natural stone floor",
  engineered_wood: "new engineered wood floor",
  vinyl: "new luxury vinyl plank floor",
};
const SLAB_COUNTERTOPS: readonly KitchenPlan["config"]["worktop"][] = ["quartz", "granite", "marble", "porcelain"];
const NEW_CABINETS: readonly KitchenPlan["config"]["cabinets"][] = ["stock", "semi_custom", "custom"];
const CABINET_LINES: readonly PriceId[] = ["cabinetsRepaint", "cabinetsReface", "cabinetsStock", "cabinetsSemiCustom", "cabinetsCustom"];
const COUNTERTOP_LINES: readonly PriceId[] = ["worktopLaminate", "worktopWood", "worktopQuartz", "worktopGranite", "worktopMarble", "worktopPorcelain"];
const FLOOR_LINES: readonly PriceId[] = ["floorCeramic", "floorPorcelain", "floorStone", "floorEngineeredWood", "floorVinyl"];

const money = (value: number): string => `$${Math.round(value).toLocaleString("en-US")}`;
const clean = (text: string | null | undefined): string => (text ?? "").replace(/\s+/g, " ").trim();

// ---------------------------------------------------------------------------
// Quantities
// ---------------------------------------------------------------------------

/** measured / the homeowner's own override -> user; derived by a stated rule -> calculated; one job -> estimated; unknown -> contractor. */
export function figureSource(source: QuantitySource): FigureSource {
  if (source === "measured" || source === "override") return "user";
  if (source === "estimated") return "calculated";
  if (source === "fixed") return "estimated";
  return "contractor";
}

function lineQuantity(line: EstimateLine): ReportQuantity {
  const source = figureSource(line.quantitySource);
  const method =
    line.quantitySource === "measured"
      ? "Measured by the homeowner."
      : line.quantitySource === "override"
        ? "Entered by the homeowner for this item."
        : line.quantitySource === "estimated"
          ? `Calculated: ${line.quantityBasis ?? "from the homeowner's other measurements"}. Verify on site.`
          : line.quantitySource === "fixed"
            ? "Priced as one job; the scope is described in the work package."
            : "Not measured. Contractor to measure on site.";
  return { label: line.label, value: line.quantity, unit: line.unit, source, method };
}

// ---------------------------------------------------------------------------
// Packages
// ---------------------------------------------------------------------------

interface PackageDraft {
  id: PackageId;
  title: string;
  description: string;
  work: string[];
  materials: string[];
  lineIds: readonly PriceId[];
  hasQuality: boolean;
  dependsOn: PackageId[];
  toConfirm: string[];
}

/** The packages the homeowner's choices call for, in build order. Nothing is added that was not selected. */
function draftPackages(plan: KitchenPlan, estimate: KitchenEstimate): PackageDraft[] {
  const { config } = plan;
  const { extras } = config;
  const has = (id: PriceId) => estimate.lines.some((line) => line.id === id);
  const hasAnyWork = estimate.lines.length > 0 || config.layoutChange;
  if (!hasAnyWork) return [];

  const newCabinets = NEW_CABINETS.includes(config.cabinets);
  const drafts: PackageDraft[] = [];
  const add = (draft: PackageDraft) => drafts.push(draft);
  // The permit line sits with the first package that causes it.
  const permitOwner: PackageId | null = !has("permit") ? null : config.layoutChange ? "layout" : extras.plumbingRelocation ? "plumbing" : "electrical";
  const withPermit = (id: PackageId, lines: PriceId[]): PriceId[] => (permitOwner === id ? [...lines, "permit"] : lines);
  const permitTask = "Obtain the building and trade permits this work requires and arrange the inspections.";

  add({
    id: "protection",
    title: "Site preparation and protection",
    description: "Protect the rest of the home and set up the work area before any work starts.",
    work: [
      "Protect floors, doorways and finishes on the route between the entrance and the kitchen.",
      "Seal the kitchen off from the rest of the home to contain dust.",
      "Agree where materials are stored, where waste is collected and which hours work takes place.",
      "Shut off and make safe the services to the kitchen as the work requires.",
    ],
    materials: [],
    lineIds: [],
    hasQuality: false,
    dependsOn: [],
    toConfirm: ["How the home will be protected and kept usable during the work.", "Whether a temporary sink or cooking area is needed, and who provides it."],
  });

  if (has("demolition")) {
    const removed = [
      newCabinets ? "cabinets" : null,
      config.worktop !== "retain" ? "countertops" : null,
      config.flooring !== "retain" ? "floor covering" : null,
    ].filter((item): item is string => item !== null);
    add({
      id: "removal",
      title: "Removal and disposal",
      description: `Remove the existing ${removed.join(", ")} and dispose of the waste.`,
      work: [
        `Carefully remove the existing ${removed.join(", ")}.`,
        "Disconnect and cap plumbing and electrical connections to the items removed.",
        "Remove all waste from the property and dispose of it lawfully.",
        "Leave surfaces clean and ready for the next trade.",
      ],
      materials: [],
      lineIds: ["demolition"],
      hasQuality: false,
      dependsOn: ["protection"],
      toConfirm: [
        "What is found behind and under the items removed, and any repair it needs (priced separately, with the homeowner's agreement before proceeding).",
        "Whether any existing item is to be kept, reused or set aside for the homeowner.",
      ],
    });
  }

  if (config.layoutChange) {
    add({
      id: "layout",
      title: "Layout changes",
      description: "The homeowner wants to change the kitchen layout. The extent of the change is to be agreed on site.",
      work: [
        "Review the intended new layout with the homeowner and confirm what moves.",
        "Identify every wall, opening or structure affected and whether it is load-bearing before any alteration.",
        ...(permitOwner === "layout" ? [permitTask] : []),
      ],
      materials: [],
      lineIds: withPermit("layout", []),
      hasQuality: false,
      dependsOn: has("demolition") ? ["removal"] : ["protection"],
      toConfirm: [
        "The scope and price of the layout change itself: this estimate holds no figure for altering walls or openings.",
        "Whether a structural engineer's input is needed.",
        ...(!extras.plumbingRelocation && !extras.electricalUpgrade ? ["Whether the new layout requires plumbing or electrical work; neither is selected in this brief."] : []),
      ],
    });
  }

  if (extras.plumbingRelocation) {
    add({
      id: "plumbing",
      title: "Plumbing rough-in",
      description: "Move or extend water supply and drain lines to suit the new arrangement.",
      work: [
        "Move or extend hot and cold supply lines and the drain to the new positions.",
        "Pressure-test new pipework before surfaces are closed.",
        ...(permitOwner === "plumbing" ? [permitTask] : []),
      ],
      materials: ["Supply and drain pipework and fittings to suit the existing system."],
      lineIds: withPermit("plumbing", ["plumbingRelocation"]),
      hasQuality: false,
      dependsOn: [config.layoutChange ? "layout" : has("demolition") ? "removal" : "protection"],
      toConfirm: ["The condition, material and routing of the existing supply and drain lines.", "New positions of the sink, dishwasher and any other water connection.", "Venting of the relocated drain."],
    });
  }

  if (extras.electricalUpgrade) {
    add({
      id: "electrical",
      title: "Electrical rough-in",
      description: "Upgrade kitchen wiring and circuits.",
      work: [
        "Upgrade or add circuits, outlets and switches for the kitchen as specified.",
        "Test new circuits and label them at the panel.",
        ...(permitOwner === "electrical" ? [permitTask] : []),
      ],
      materials: ["Cable, boxes, outlets, switches and breakers to suit."],
      lineIds: withPermit("electrical", ["electricalUpgrade"]),
      hasQuality: false,
      dependsOn: [config.layoutChange ? "layout" : has("demolition") ? "removal" : "protection"],
      toConfirm: ["Capacity and condition of the existing electrical panel.", "Number and position of outlets, dedicated appliance circuits and switches.", "Ground-fault and arc-fault protection required for the kitchen."],
    });
  }

  if (extras.ceilingWork || extras.wallPainting || config.flooring !== "retain") {
    const tasks = [
      extras.ceilingWork ? "Repair the ceiling drywall and repaint the ceiling." : null,
      extras.wallPainting ? "Patch, fill and sand the walls ready for painting." : null,
      config.flooring !== "retain" ? "Check the subfloor is sound, level and dry, and prepare it for the new floor." : null,
    ].filter((item): item is string => item !== null);
    const before: PackageId = extras.electricalUpgrade ? "electrical" : extras.plumbingRelocation ? "plumbing" : config.layoutChange ? "layout" : has("demolition") ? "removal" : "protection";
    add({
      id: "surface_prep",
      title: "Wall, ceiling and floor preparation",
      description: "Make the surfaces ready before new finishes go in.",
      work: tasks,
      materials: extras.ceilingWork ? ["Drywall, joint compound and ceiling paint."] : [],
      lineIds: extras.ceilingWork ? ["ceilingWork"] : [],
      hasQuality: false,
      dependsOn: [before],
      toConfirm: [
        ...(config.flooring !== "retain" ? ["Condition of the subfloor once the old floor is lifted, and any leveling or repair needed (priced separately)."] : []),
        ...(extras.ceilingWork ? ["Extent of the ceiling repair."] : []),
      ],
    });
  }

  const prepOrBefore = (): PackageId => (drafts.some((d) => d.id === "surface_prep") ? "surface_prep" : drafts[drafts.length - 1].id);

  if (config.flooring !== "retain") {
    add({
      id: "flooring",
      title: "Flooring",
      description: `Supply and install a ${FLOORING_WORDS[config.flooring].replace(/^new /, "")}.`,
      work: ["Supply and install the new floor, including underlayment, transitions and trim.", "Finish neatly at doorways and against adjoining floors."],
      materials: [`${FLOORING_WORDS[config.flooring].replace(/^new /, "").replace(/^./, (c) => c.toUpperCase())}, with underlayment, adhesive or grout, transitions and trim to suit.`],
      lineIds: FLOOR_LINES,
      hasQuality: true,
      dependsOn: [prepOrBefore()],
      toConfirm: ["Whether the floor runs under the cabinets and appliances or stops at them.", "Product, color, size and layout pattern.", "Height difference at doorways to adjoining rooms."],
    });
  }

  if (config.cabinets !== "retain") {
    const isNew = newCabinets;
    add({
      id: "cabinets",
      title: isNew ? "Cabinets" : config.cabinets === "repaint" ? "Cabinet repainting" : "Cabinet refacing",
      description: `${CABINET_WORDS[config.cabinets].replace(/^./, (c) => c.toUpperCase())}.`,
      work: isNew
        ? ["Supply and install base, wall and tall cabinets, level and secured.", "Fit doors, drawers, hardware, fillers, end panels and toe kicks.", "Adjust doors and drawers after installation."]
        : config.cabinets === "repaint"
          ? ["Remove doors and drawer fronts, clean, sand and prime all surfaces to be painted.", "Apply a durable cabinet-grade finish to doors, fronts and visible boxes.", "Refit and adjust doors, drawers and hardware."]
          : ["Keep the existing cabinet boxes.", "Supply and fit new doors and drawer fronts, and cover visible box surfaces to match.", "Fit hardware and adjust."],
      materials: isNew
        ? [`${CABINET_WORDS[config.cabinets].replace(/^new /, "").replace(/^./, (c) => c.toUpperCase())}, with hardware, fillers, end panels and toe kicks.`]
        : config.cabinets === "repaint"
          ? ["Primer and cabinet-grade paint."]
          : ["New doors, drawer fronts and matching veneer or panels for visible box surfaces."],
      lineIds: CABINET_LINES,
      hasQuality: true,
      dependsOn: [config.flooring !== "retain" ? "flooring" : prepOrBefore()],
      toConfirm: isNew
        ? ["Cabinet layout, sizes and door style, from the contractor's own site measurement.", "Lead time for ordering.", "Hardware (hinges, slides, pulls) and any interior fittings."]
        : ["That the existing boxes are sound enough to keep.", "Color or finish, and door style where new fronts are supplied.", "Whether hardware is reused or replaced."],
    });
  }

  if (extras.island) {
    add({
      id: "island",
      title: "Kitchen island",
      description: "Supply and install a kitchen island.",
      work: ["Supply, set and fix the island.", "Connect any services the island needs, where those are in scope."],
      materials: ["Island cabinetry and top to match or complement the kitchen."],
      lineIds: ["island"],
      hasQuality: true,
      dependsOn: [config.cabinets !== "retain" ? "cabinets" : config.flooring !== "retain" ? "flooring" : prepOrBefore()],
      toConfirm: ["Island size, position and clearances around it.", "Whether the island needs power, water or a drain; none is assumed.", "Whether the island top is part of the countertop package."],
    });
  }

  if (config.worktop !== "retain") {
    const isSlab = SLAB_COUNTERTOPS.includes(config.worktop);
    add({
      id: "countertops",
      title: "Countertops",
      description: `Supply and install ${COUNTERTOP_WORDS[config.worktop].replace(/^new /, "")}.`,
      work: [
        ...(isSlab ? ["Template on site once the cabinets are installed, then fabricate."] : ["Measure on site once the cabinets are installed."]),
        "Install the countertops, including cut-outs for the sink and cooktop, joints and edge finishing.",
        ...(isSlab ? ["Seal the surface where the material requires it."] : []),
      ],
      materials: [`${COUNTERTOP_WORDS[config.worktop].replace(/^new /, "").replace(/^./, (c) => c.toUpperCase())}.`],
      lineIds: COUNTERTOP_LINES,
      hasQuality: true,
      dependsOn: [extras.island ? "island" : config.cabinets !== "retain" ? "cabinets" : prepOrBefore()],
      toConfirm: [
        "Final dimensions from the contractor's own template or measurement.",
        "Color, thickness, edge profile and the position of joints.",
        ...(isSlab ? ["Fabrication lead time.", "That the cabinets can carry the weight of the slab."] : []),
        ...(config.cabinets === "retain" || config.cabinets === "repaint" || config.cabinets === "reface" ? ["That the existing cabinets are level and sound enough for the new countertops."] : []),
      ],
    });
  }

  const afterTops = (): PackageId => (config.worktop !== "retain" ? "countertops" : drafts[drafts.length - 1].id);

  if (extras.backsplash) {
    add({
      id: "backsplash",
      title: "Backsplash",
      description: "Supply and install a new tile backsplash.",
      work: ["Prepare the wall, set the tile, grout and seal.", "Cut neatly around outlets, switches and windows."],
      materials: ["Wall tile, adhesive, grout, sealant and edge trim."],
      lineIds: ["backsplash"],
      hasQuality: true,
      dependsOn: [afterTops()],
      toConfirm: ["Tile, grout color and layout pattern.", "How high the backsplash runs and where it ends."],
    });
  }

  if (extras.sinkAndTap) {
    add({
      id: "sink_faucet",
      title: "Sink and faucet",
      description: "Supply and install a new sink and faucet.",
      work: ["Install the sink and faucet and connect supply and drain.", "Test for leaks."],
      materials: ["Sink, faucet, drain assembly, supply lines and shut-off valves."],
      lineIds: ["sinkAndTap"],
      hasQuality: true,
      dependsOn: [afterTops()],
      toConfirm: ["Sink type (undermount or drop-in), size and material.", "Faucet model.", "Whether a garbage disposal, filter or dishwasher connection is included; none is assumed."],
    });
  }

  if (extras.wallPainting) {
    add({
      id: "painting",
      title: "Painting",
      description: "Paint the kitchen walls.",
      work: ["Prime where needed and apply two finish coats to the walls.", "Protect new cabinets, countertops and floors while painting."],
      materials: ["Primer and washable interior paint suited to kitchens."],
      lineIds: ["wallPainting"],
      hasQuality: true,
      dependsOn: [drafts[drafts.length - 1].id],
      toConfirm: ["Color and sheen.", "Whether trim, doors and windows are included; only walls are assumed."],
    });
  }

  if (extras.appliances) {
    add({
      id: "appliances",
      title: "Appliances",
      description: "A new appliance package.",
      work: ["Confirm the appliances fit the openings before the cabinets and countertops are ordered."],
      materials: ["Appliance package as chosen by the homeowner."],
      lineIds: ["appliances"],
      hasQuality: true,
      dependsOn: [afterTops()],
      toConfirm: [
        "Which appliances are included and who supplies them.",
        "Delivery, placement and hook-up: these are not in the cost estimate.",
        "Gas, water, vent and electrical requirements of each appliance.",
      ],
    });
  }

  if (extras.lighting) {
    add({
      id: "lighting",
      title: "Lighting",
      description: "Supply and install new light fixtures.",
      work: ["Install the new fixtures and connect them to the existing or new circuits.", "Test each fixture and its switch."],
      materials: ["Light fixtures, lamps and controls."],
      lineIds: ["lighting"],
      hasQuality: true,
      dependsOn: [extras.wallPainting ? "painting" : extras.electricalUpgrade ? "electrical" : afterTops()],
      toConfirm: ["Fixture type and position.", "Whether new wiring or switches are needed for them; the electrical upgrade package covers that only where selected."],
    });
  }

  add({
    id: "handover",
    title: "Cleaning and handover",
    description: "Finish, clean and hand the kitchen back.",
    work: [
      "Complete sealing, caulking, touch-ups and adjustments.",
      "Remove all remaining waste, protection and equipment and clean the work area.",
      "Walk through the finished work with the homeowner and agree a list of anything outstanding.",
      "Hand over warranties, manuals, permit sign-offs and care instructions.",
    ],
    materials: [],
    lineIds: [],
    hasQuality: false,
    dependsOn: [drafts[drafts.length - 1].id],
    toConfirm: ["Warranty on workmanship and on materials.", "How outstanding items are handled after handover."],
  });

  return drafts;
}

function rangeOf(lines: EstimateLine[]): CostRange | null {
  const priced = lines.filter((line) => line.quantity !== null);
  if (priced.length === 0) return null;
  return {
    low: priced.reduce((sum, line) => sum + line.low, 0),
    expected: priced.reduce((sum, line) => sum + line.expected, 0),
    high: priced.reduce((sum, line) => sum + line.high, 0),
  };
}

// ---------------------------------------------------------------------------
// Cost
// ---------------------------------------------------------------------------

function scenario(subtotal: number, materials: number, salesTaxPercent: number, contingencyPercent: number) {
  const salesTax = Math.round(materials * (salesTaxPercent / 100));
  const contingency = Math.round((subtotal + salesTax) * (contingencyPercent / 100));
  return { subtotal, salesTax, contingency, total: subtotal + salesTax + contingency };
}

function buildCost(
  plan: KitchenPlan,
  estimate: KitchenEstimate,
  baseLines: EstimateLine[],
  packages: WorkPackage[],
  excluded: WorkPackage[],
  intake: ContractorIntake,
): ReportCost {
  const { salesTaxPercent, contingencyPercent } = plan.adjustments;
  const sum = (pick: (line: EstimateLine) => number) => baseLines.reduce((total, line) => total + pick(line), 0);
  const materials = sum((line) => line.material);
  const labor = sum((line) => line.labor);
  const expectedSubtotal = sum((line) => line.expected);
  const lowSubtotal = sum((line) => line.low);
  const highSubtotal = sum((line) => line.high);
  // The same rule the estimate uses: low and high materials scale with their subtotals.
  const materialShare = expectedSubtotal > 0 ? materials / expectedSubtotal : 0;
  const low = scenario(lowSubtotal, lowSubtotal * materialShare, salesTaxPercent, contingencyPercent);
  const expected = scenario(expectedSubtotal, materials, salesTaxPercent, contingencyPercent);
  const high = scenario(highSubtotal, highSubtotal * materialShare, salesTaxPercent, contingencyPercent);

  const baseIds = new Set(baseLines.map((line) => line.id));
  const byCategory: CostCategoryRow[] = estimate.categories
    .map((category) => {
      const own = category.lines.filter((line) => baseIds.has(line.id));
      return {
        category: category.label,
        materials: own.reduce((total, line) => total + line.material, 0),
        labor: own.reduce((total, line) => total + line.labor, 0),
        low: own.reduce((total, line) => total + line.low, 0),
        expected: own.reduce((total, line) => total + line.expected, 0),
        high: own.reduce((total, line) => total + line.high, 0),
        count: own.length,
      };
    })
    .filter((row) => row.count > 0)
    .map(({ count: _count, ...row }) => row);

  const exclusions = [
    "Repair of hidden conditions found once work starts (wiring, plumbing, subfloor, moisture, structure).",
    "Design, engineering and architectural fees.",
    ...(packages.some((p) => p.id === "appliances") ? ["Appliance delivery, placement and hook-up."] : []),
    ...(packages.some((p) => p.id === "layout") ? ["The layout change itself (altering walls or openings): no figure is held for it."] : []),
    ...(estimate.lines.some((line) => line.id === "permit") ? [] : ["Permit fees: none are included, because no work that normally needs a permit is selected. The contractor is asked to confirm."]),
    ...(salesTaxPercent === 0 ? ["Sales tax."] : []),
    "Temporary kitchen, storage and accommodation during the work.",
    ...excluded.map((p) => `${p.title}: excluded by the homeowner.`),
  ];

  const budget = typeof intake.budget === "number" && Number.isFinite(intake.budget) && intake.budget > 0 ? intake.budget : null;
  const budgetNote =
    budget === null
      ? null
      : expected.total === 0
        ? `The homeowner's budget is ${money(budget)}. Nothing in this brief is priced yet.`
        : budget >= high.total
          ? `The homeowner's budget is ${money(budget)}, above the high end of this preliminary range (${money(high.total)}).`
          : budget >= expected.total
            ? `The homeowner's budget is ${money(budget)}, above the expected figure (${money(expected.total)}) but below the high end of the range (${money(high.total)}).`
            : budget >= low.total
              ? `The homeowner's budget is ${money(budget)}, below the expected figure (${money(expected.total)}) by ${money(expected.total - budget)}. Please say where the scope or specification could change to meet it.`
              : `The homeowner's budget is ${money(budget)}, below the low end of this preliminary range (${money(low.total)}). Please say what could be achieved within it.`;

  return {
    byCategory,
    materials,
    labor,
    subtotal: { low: low.subtotal, expected: expected.subtotal, high: high.subtotal },
    salesTax: { low: low.salesTax, expected: expected.salesTax, high: high.salesTax },
    salesTaxAssumption:
      salesTaxPercent > 0
        ? `Sales tax at ${salesTaxPercent}% on materials only, as entered by the homeowner. Rates and what is taxable vary by state and locality.`
        : "No sales tax is included: the homeowner has not entered a rate. Rates and what is taxable vary by state and locality.",
    contingency: { low: low.contingency, expected: expected.contingency, high: high.contingency },
    contingencyPercent,
    total: { low: low.total, expected: expected.total, high: high.total },
    options: packages.filter((p) => p.optional).map((p) => ({ id: p.id, title: p.title, cost: p.cost })),
    exclusions,
    unpriced: estimate.missing,
    budgetNote,
    basis: COST_BASIS,
  };
}

// ---------------------------------------------------------------------------
// The report
// ---------------------------------------------------------------------------

function field(label: string, value: string | null | undefined): ReportField {
  const text = clean(value);
  return text === "" ? { label, value: TO_BE_CONFIRMED, isConfirmed: false } : { label, value: text, isConfirmed: true };
}

/** A short, stable reference: the same property on the same day always gets the same one. */
export function reportRef(propertyId: string | null, generatedOn: Date): string {
  const seed = propertyId ?? "sample";
  let hash = 0x811c9dc5;
  for (let index = 0; index < seed.length; index += 1) {
    hash ^= seed.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  const pad = (value: number) => (value < 10 ? `0${value}` : String(value));
  const valid = !Number.isNaN(generatedOn.getTime());
  const stamp = valid ? `${pad(generatedOn.getFullYear() % 100)}${pad(generatedOn.getMonth() + 1)}${pad(generatedOn.getDate())}` : "000000";
  return `EV-K-${stamp}-${(hash & 0xffff).toString(16).toUpperCase().padStart(4, "0")}`;
}

function buildTimelineSection(timeline: RenovationTimeline): ReportTimeline {
  const days = (min: number, max: number) => (min === max ? `${min} working ${min === 1 ? "day" : "days"}` : `${min}-${max} working days`);
  return {
    phases: timeline.phases.map((phase) => ({
      key: phase.key,
      label: phase.label,
      duration: days(phase.minDays, phase.maxDays),
      detail: phase.detail,
      dependsOn: phase.dependsOn,
      isWaiting: phase.isWaiting === true,
      // Waiting for a fabricator does not stop other trades working on site.
      canOverlap: phase.isWaiting === true,
    })),
    total:
      timeline.phases.length === 0
        ? "No work selected"
        : timeline.minWeeks === timeline.maxWeeks
          ? `About ${timeline.minWeeks} ${timeline.minWeeks === 1 ? "week" : "weeks"}`
          : `${timeline.minWeeks} to ${timeline.maxWeeks} weeks`,
    note: TIMELINE_NOTE,
  };
}

function technicalItems(plan: KitchenPlan, packages: WorkPackage[]): string[] {
  const { config, assessment } = plan;
  const present = (id: PackageId) => packages.some((p) => p.id === id);
  const items: string[] = [];
  if (present("layout")) items.push("Layout change: whether any wall or opening affected is load-bearing must be determined by a qualified structural professional before it is altered.");
  if (present("plumbing")) items.push("Plumbing: the existing supply, drain and vent lines should be inspected by a licensed plumber before relocation is priced.");
  if (present("electrical")) items.push("Electrical: the panel's capacity and the condition of existing wiring should be inspected by a licensed electrician.");
  if (present("lighting") && !present("electrical")) items.push("Lighting: a licensed electrician should confirm the existing circuits can serve the new fixtures.");
  if (present("appliances")) items.push("Appliances: any gas connection must be made and tested by a suitably licensed professional; venting and electrical requirements should be checked against each appliance's installation instructions.");
  if (present("countertops") && SLAB_COUNTERTOPS.includes(config.worktop) && !NEW_CABINETS.includes(config.cabinets)) {
    items.push("Countertops: the existing cabinets should be checked for their ability to carry a stone or porcelain slab.");
  }
  if (present("removal") || present("painting") || present("cabinets")) {
    items.push("Older homes: if the home was built before 1978, painted surfaces to be disturbed should be tested for lead; older flooring, adhesives and wall materials may contain asbestos and should be tested before removal.");
  }
  if (present("flooring")) items.push("Subfloor: its condition and moisture level can only be assessed once the existing floor is lifted.");
  for (const part of ASSESSED_PARTS) {
    if (assessment[part] === "damaged" && (part === "plumbing" || part === "electrical")) {
      items.push(`${PART_LABELS[part]}: the homeowner reports damage. It should be inspected by a licensed professional whether or not it is in this brief's scope.`);
    }
  }
  items.push("Permits and code: which permits and inspections this work requires is to be confirmed with the local building department by the contractor.");
  return items;
}

export interface BuildContractorReportInput {
  plan: KitchenPlan;
  estimate: KitchenEstimate;
  timeline: RenovationTimeline;
  intake?: ContractorIntake;
  edits?: PackageEdits;
  /** When the report is produced. Passed in; this module never reads the clock. */
  generatedOn: Date;
  /** The property the plan belongs to; null for the sample property. */
  propertyId: string | null;
  /** The version this report will be saved as. Defaults to 1. */
  version?: number;
}

export function buildContractorReport(input: BuildContractorReportInput): ContractorReport {
  const { plan, estimate, timeline, generatedOn, propertyId } = input;
  const intake = input.intake ?? {};
  const edits = input.edits ?? {};
  const { config } = plan;
  const quality = QUALITY_LABELS[config.quality];

  const drafts = draftPackages(plan, estimate);
  const draftIds = new Set(drafts.map((draft) => draft.id));
  // Protection and handover belong to every job; they cannot be dropped or made optional.
  const fixed: PackageId[] = ["protection", "handover"];
  const excludedIds = new Set((edits.excluded ?? []).filter((id) => draftIds.has(id) && !fixed.includes(id)));
  const optionalIds = new Set((edits.optional ?? []).filter((id) => draftIds.has(id) && !fixed.includes(id) && !excludedIds.has(id)));
  const keptIds = new Set(drafts.filter((draft) => !excludedIds.has(draft.id)).map((draft) => draft.id));

  // Base work never waits on a package that is excluded or only an option:
  // the link passes through to whatever that package itself depended on.
  const byId = new Map(drafts.map((draft) => [draft.id, draft]));
  const isFirm = (id: PackageId) => keptIds.has(id) && !optionalIds.has(id);
  const resolveDependencies = (draft: PackageDraft): PackageId[] => {
    const found: PackageId[] = [];
    const visit = (id: PackageId) => {
      if (isFirm(id) || (optionalIds.has(id) && optionalIds.has(draft.id))) {
        if (!found.includes(id)) found.push(id);
        return;
      }
      for (const next of byId.get(id)?.dependsOn ?? []) visit(next);
    };
    for (const id of draft.dependsOn) visit(id);
    return found;
  };

  const linesOf = (draft: PackageDraft) => estimate.lines.filter((line) => draft.lineIds.includes(line.id));
  const toPackage = (draft: PackageDraft, number: number): WorkPackage => {
    const lines = linesOf(draft);
    return {
      id: draft.id,
      number,
      title: draft.title,
      description: draft.description,
      work: draft.work,
      materials: draft.materials,
      quantities: lines.map(lineQuantity),
      quality: draft.hasQuality ? quality : null,
      dependsOn: resolveDependencies(draft),
      toConfirm: [...draft.toConfirm, ...lines.filter((line) => line.quantity === null).map((line) => `${line.label}: quantity not measured; please measure and price.`)],
      cost: rangeOf(lines),
      optional: optionalIds.has(draft.id),
      excluded: excludedIds.has(draft.id),
    };
  };

  const kept = drafts.filter((draft) => !excludedIds.has(draft.id));
  const packages = kept.map((draft, index) => toPackage(draft, index + 1));
  const excludedPackages = drafts.filter((draft) => excludedIds.has(draft.id)).map((draft) => toPackage(draft, 0));
  const baseLines = kept.filter((draft) => !optionalIds.has(draft.id)).flatMap(linesOf);
  const cost = buildCost(plan, estimate, baseLines, packages, excludedPackages, intake);

  const keptLines = kept.flatMap(linesOf);
  const MATERIAL_CATEGORY: Partial<Record<PackageId, string>> = {
    flooring: "Flooring", cabinets: "Cabinetry", island: "Island", countertops: "Countertops", backsplash: "Backsplash",
    sink_faucet: "Sink and faucet", appliances: "Appliances", lighting: "Lighting", painting: "Paint",
  };
  const materialsSchedule: MaterialRow[] = kept.flatMap((draft) => {
    const category = MATERIAL_CATEGORY[draft.id];
    if (!category) return [];
    return linesOf(draft).map((line) => ({
      category,
      specification: line.label,
      quality,
      finish: null,
      dimensions: null,
      quantity: line.quantity,
      unit: line.unit,
      source: figureSource(line.quantitySource),
      alternatives: [],
      provisional: true,
    }));
  });

  const m = plan.measurements;
  const measured = (label: string, value: number | undefined, unit: string): ReportQuantity =>
    typeof value === "number" && value > 0
      ? { label, value, unit, source: "user", method: "Measured by the homeowner." }
      : { label, value: null, unit, source: "contractor", method: "Not supplied. Contractor to measure on site." };
  const quantitySchedule: ReportQuantity[] =
    drafts.length === 0
      ? []
      : [
          measured("Kitchen floor area", m.floorAreaSqFt, "sq ft"),
          measured("Cabinet run", m.cabinetRunFt, "linear ft"),
          measured("Ceiling height", m.ceilingHeightFt, "ft"),
          ...keptLines.map(lineQuantity).filter((quantity) => quantity.source !== "user" || quantity.unit === "each"),
        ];

  const address = clean(intake.address);
  const title = clean(intake.projectTitle) || (address ? `Kitchen renovation, ${address}` : "Kitchen renovation");
  const scope = [CABINET_WORDS[config.cabinets], COUNTERTOP_WORDS[config.worktop], FLOORING_WORDS[config.flooring]];
  const listed = packages.filter((p) => !fixed.includes(p.id));
  const summary: string[] =
    drafts.length === 0
      ? ["No renovation work is selected in the kitchen plan yet, so there is nothing to send to a contractor. Choose the work in the kitchen planner first."]
      : [
          `This brief describes a kitchen renovation at a ${quality.toLowerCase()} finish level: ${scope.join(", ")}.`,
          `It is organized into ${packages.length} work packages${cost.options.length > 0 ? `, ${cost.options.length} of them to be priced as ${cost.options.length === 1 ? "an option" : "options"}` : ""}: ${listed.map((p) => p.title.toLowerCase()).join(", ")}, with site protection at the start and cleaning and handover at the end.`,
          ...(clean(intake.objectives) ? [`The homeowner's aims: ${clean(intake.objectives)}`] : []),
          cost.total.expected > 0
            ? `A preliminary estimate from published national prices puts the work at ${money(cost.total.low)} to ${money(cost.total.high)}, with ${money(cost.total.expected)} expected. This is not a quotation.`
            : "None of the selected work could be priced yet, because the measurements it depends on are missing.",
          ...(estimate.missing.length > 0 ? [`${estimate.missing.length} selected ${estimate.missing.length === 1 ? "item is" : "items are"} not priced because a measurement is missing; ${estimate.missing.length === 1 ? "it is" : "they are"} listed under the cost summary.`] : []),
          "Contractors are asked to visit, verify every quantity and condition, and quote each package separately so that quotes can be compared.",
        ];

  const conditionRows: ConditionRow[] = ASSESSED_PARTS.map((part) => ({
    part,
    label: PART_LABELS[part],
    condition: plan.assessment[part],
    conditionLabel: CONDITION_LABELS[plan.assessment[part]],
    source: "Homeowner-reported",
  }));

  const isReported = conditionRows.some((row) => row.condition !== "unknown");

  const budget = typeof intake.budget === "number" && Number.isFinite(intake.budget) && intake.budget > 0 ? money(intake.budget) : "";
  const contact = intake.contact ?? {};
  const parties = [
    field("Prepared for", intake.preparedFor),
    field("Prepared by", intake.preparedBy),
    field("Email", contact.email),
    field("Phone", contact.phone),
    field("Website", contact.website),
  ].filter((entry) => entry.isConfirmed);

  const valid = !Number.isNaN(generatedOn.getTime());
  return {
    kind: "kitchen",
    reference: {
      ref: reportRef(propertyId, generatedOn),
      version: input.version && input.version > 0 ? Math.floor(input.version) : 1,
      date: valid ? formatCalendarDate({ year: generatedOn.getFullYear(), month: generatedOn.getMonth() + 1, day: generatedOn.getDate() }) : "Date not available",
    },
    title,
    project: [
      field("Property address", intake.address),
      field("Property type", intake.propertyType),
      { label: "Renovation area", value: clean(intake.area) || "Kitchen", isConfirmed: true },
      field("Objectives", intake.objectives),
      { label: "Finish quality", value: clean(intake.finishQuality) || quality, isConfirmed: true },
      field("Preferred materials", intake.preferredMaterials),
      budget ? { label: "Budget", value: budget, isConfirmed: true } : { label: "Budget", value: "Not stated", isConfirmed: false },
      field("Site constraints", intake.constraints),
      field("Other requirements", intake.requirements),
      ...(clean(plan.description) ? [{ label: "Homeowner's description", value: clean(plan.description), isConfirmed: true }] : []),
    ],
    parties,
    summary,
    condition: {
      rows: conditionRows,
      isReported,
      note: isReported ? NOT_INSPECTED_NOTE : `${CONDITION_NOT_REPORTED} ${NOT_INSPECTED_NOTE.replace("Condition is as reported by the homeowner from a visual check. ", "")}`,
    },
    packages,
    excludedPackages,
    materialsSchedule,
    quantitySchedule,
    cost,
    timeline: buildTimelineSection(timeline),
    quotationRequest: {
      intro: "Please quote each work package separately, using the numbers in this brief, so that quotations can be compared like for like. Where you would do something differently, say so and price both.",
      requirements: [
        "A price for each package, split into materials and labor, and the total.",
        "What is included and what is excluded, in writing.",
        "Waste removal and disposal: confirm it is included.",
        "How the home will be protected, and how access, parking and working hours will be handled.",
        "Your start date, duration, and who will be on site.",
        "Proof of license and insurance (liability and workers' compensation) valid for this location.",
        "Permits: which are needed, who obtains them and what they cost.",
        "Warranty on workmanship and on materials.",
        "A proposed payment schedule tied to completed stages, for discussion.",
        "How changes and unforeseen conditions are priced and approved before any extra work is done.",
        "How long the quotation remains valid.",
      ],
      responseRows: packages.map((p) => ({ number: p.number, title: p.title, isOption: p.optional })),
    },
    technical: drafts.length === 0 ? [] : technicalItems(plan, packages),
    checklist: {
      before: [
        "Get at least three written quotations against this brief.",
        "Check each contractor's license and insurance with the issuing body.",
        "Confirm in writing who obtains permits.",
        "Agree a written contract with scope, price, payment stages, start date and duration.",
        "Choose and confirm every product marked provisional in the materials schedule.",
        "Empty the cabinets and clear the kitchen and the access route.",
      ],
      during: [
        "Agree any change in writing, with its price, before the work is done.",
        "Ask to see what is found behind and under removed items before it is covered.",
        "Keep a record of payments and what each one was for.",
        "Confirm inspections have passed before surfaces are closed.",
      ],
      after: [
        "Walk through the finished work and agree a written list of anything outstanding.",
        "Test every faucet, drain, outlet, light and appliance.",
        "Collect warranties, manuals, permit sign-offs and care instructions.",
        "Make the final payment only when the outstanding list is complete.",
      ],
    },
    disclaimer: REPORT_DISCLAIMER,
    hasWork: drafts.length > 0,
  };
}

// ---------------------------------------------------------------------------
// Saved versions, kept in this browser per property
// ---------------------------------------------------------------------------

const VERSIONS_KEY = "evalative.contractorReport.v1";
export const MAX_REPORT_VERSIONS = 5;

export interface VersionStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export function reportVersionsKey(propertyId: string | null): string {
  return `${VERSIONS_KEY}:${propertyId ? encodeURIComponent(propertyId) : "sample"}`;
}

function isSavedVersion(raw: unknown): raw is SavedReportVersion {
  if (typeof raw !== "object" || raw === null) return false;
  const r = raw as { version?: unknown; savedAt?: unknown; report?: { kind?: unknown; packages?: unknown; reference?: unknown; cost?: unknown } };
  return (
    typeof r.version === "number" && Number.isInteger(r.version) && r.version > 0 &&
    typeof r.savedAt === "string" && !Number.isNaN(Date.parse(r.savedAt)) &&
    typeof r.report === "object" && r.report !== null &&
    r.report.kind === "kitchen" && Array.isArray(r.report.packages) &&
    typeof r.report.reference === "object" && r.report.reference !== null &&
    typeof r.report.cost === "object" && r.report.cost !== null
  );
}

function readAll(store: VersionStore, propertyId: string | null): SavedReportVersion[] {
  try {
    const parsed: unknown = JSON.parse(store.getItem(reportVersionsKey(propertyId)) ?? "null");
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isSavedVersion).sort((a, b) => a.version - b.version);
  } catch {
    return [];
  }
}

/** Saved versions, newest first. */
export function listReportVersions(store: VersionStore, propertyId: string | null): SavedReportVersion[] {
  return readAll(store, propertyId).reverse();
}

/** The version number the next save will get. */
export function nextReportVersion(store: VersionStore, propertyId: string | null): number {
  const all = readAll(store, propertyId);
  return all.length === 0 ? 1 : all[all.length - 1].version + 1;
}

export function readReportVersion(store: VersionStore, propertyId: string | null, version: number): SavedReportVersion | null {
  return readAll(store, propertyId).find((saved) => saved.version === version) ?? null;
}

/**
 * Saves the report as the next version and returns it, or null when the
 * browser refused. The report's own version number is set to the one saved.
 * Only the newest MAX_REPORT_VERSIONS are kept; numbering never restarts.
 */
export function saveReportVersion(store: VersionStore, propertyId: string | null, report: ContractorReport, now: Date = new Date()): SavedReportVersion | null {
  const all = readAll(store, propertyId);
  const version = all.length === 0 ? 1 : all[all.length - 1].version + 1;
  const saved: SavedReportVersion = { version, savedAt: now.toISOString(), report: { ...report, reference: { ...report.reference, version } } };
  try {
    store.setItem(reportVersionsKey(propertyId), JSON.stringify([...all, saved].slice(-MAX_REPORT_VERSIONS)));
    return saved;
  } catch {
    return null;
  }
}
