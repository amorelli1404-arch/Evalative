/**
 * lib/investorReport.ts
 *
 * The figures of the Deal Analyzer as a report for an investor: what the
 * property earns and costs, what a different price, rent or rate would do,
 * and the total return with every dollar the owner puts in. It prints on the
 * same paper as the listing presentation (lib/listingPresentation.ts).
 *
 * The agent's client reads the paper, so on it "you" is the client. Every
 * figure is worked out from the assumptions, which the last section lists
 * with where each one comes from. A cost nobody entered is said to be missing.
 */

import type { ReportBranding } from "./api/client";
import { NO_CASH_NOTE, NOTHING_TO_VARY, SENSITIVITY, SENSITIVITY_KEYS, dealFigures, hasLoan, sensitivityRows, stepLabel, type DealFigures, type SensitivityKey } from "./dealAnalysis";
import { emptySection, factsLine, figure, fileNameOf, money, preparer, text, type PresentationDocument, type PresentationInput, type PresentationSection } from "./listingPresentation";
import { calculateFinancing, calculateInvestmentScenario, toFinancingInputs, toInvestmentScenarioInputs, type PropertyAssumptions } from "./premiumTypes";
import { REPORT_DISCLAIMER } from "./reportDocument";
import { formatAsOf } from "./sourceMeta";

export const INVESTOR_REPORT_TITLE = "Investor report";
const SAMPLE_BANNER = "SAMPLE DATA: the property and every figure here are made up. This is not a real property.";
const MONTHS = 12;
const FULL = 100;
const NONE_ENTERED = "None entered";

type FigureKey = keyof PropertyAssumptions;
/** Where a figure comes from. A starting figure was filled in by Evalative and nobody has confirmed it. */
export type FigureOrigin = "entered" | "lookup" | "starting" | "sample";
export type Lookups = Partial<Record<FigureKey, { source: string; asOf: string | null }>>;
const ORIGIN_LABEL: Record<Exclude<FigureOrigin, "lookup">, string> = {
  entered: "Entered by your agent",
  starting: "Starting figure, not confirmed",
  sample: "Sample figure",
};

export interface InvestorReportInput {
  property: PresentationInput["property"];
  assumptions: PropertyAssumptions;
  origins: Record<FigureKey, FigureOrigin>;
  /** What each looked-up figure is and when it dates from. */
  lookups: Lookups;
  client: { name: string; isUnnamed?: true } | null;
  branding: ReportBranding | null;
  generatedOn: Date;
  isSample: boolean;
}

const plain = (value: number, digits: number): string => value.toLocaleString("en-US", { maximumFractionDigits: digits });
const percent = (value: number | null): string => {
  if (value === null) return "Not available";
  const size = Math.abs(value).toFixed(1);
  return `${value < 0 && Number(size) !== 0 ? "\u2212" : ""}${size}%`;
};
const typed = (value: number): string => `${plain(value, 3)}%`;
const signed = (value: number): string => (Math.round(value) < 0 ? `\u2212${money(Math.abs(value))}` : money(Math.abs(value)));
const less = (value: number): string => (Math.round(value) === 0 ? money(0) : `\u2212${money(value)}`);
const years = (count: number): string => `${plain(count, 1)} ${count === 1 ? "year" : "years"}`;

/** The assumptions the report rests on, in the order it lists them. */
const FIGURES: readonly { key: FigureKey; label: string; format: (value: number) => string }[] = [
  { key: "homeValue", label: "Price", format: money },
  { key: "downPaymentPercent", label: "Down payment", format: typed },
  { key: "interestRatePercent", label: "Mortgage rate", format: typed },
  { key: "loanTermYears", label: "Loan term", format: years },
  { key: "closingCostPercent", label: "Buyer's closing costs, share of the price", format: typed },
  { key: "renovationBudget", label: "Renovation", format: money },
  { key: "monthlyRent", label: "Rent per month", format: money },
  { key: "vacancyPercent", label: "Empty months, share of the rent", format: typed },
  { key: "managementPercent", label: "Management fee, share of the rent collected", format: typed },
  { key: "annualPropertyTaxPercent", label: "Property tax per year, share of the price", format: typed },
  { key: "annualInsurance", label: "Insurance per year", format: money },
  { key: "annualHoa", label: "HOA per year", format: money },
  { key: "annualMaintenancePercent", label: "Maintenance per year, share of the price", format: typed },
  { key: "annualRentGrowthPercent", label: "Rent increase per year", format: typed },
  { key: "annualCostInflationPercent", label: "Cost increase per year", format: typed },
  { key: "annualAppreciationPercent", label: "Change in value per year", format: typed },
  { key: "holdingYears", label: "Years held", format: years },
  { key: "sellingCostPercent", label: "Selling costs, share of the sale price", format: typed },
];

type Figures = Pick<InvestorReportInput, "assumptions" | "origins">;
/** A zero nobody entered is a gap, not a free item. */
const isMissing = ({ assumptions, origins }: Figures, key: FigureKey): boolean => assumptions[key] === 0 && (origins[key] === "starting" || origins[key] === "sample");
const unlessMissing = (input: InvestorReportInput, key: FigureKey, shown: string): string => (isMissing(input, key) ? NONE_ENTERED : shown);
const shortLabel = (label: string): string => label.split(",")[0].replace(/ per (month|year)$/, "");
/** The costs counted as zero because none was entered. */
const RUNNING_COSTS: readonly FigureKey[] = ["vacancyPercent", "managementPercent", "annualHoa", "annualInsurance", "annualMaintenancePercent", "annualPropertyTaxPercent"];
const COSTS: readonly FigureKey[] = ["closingCostPercent", "renovationBudget", ...RUNNING_COSTS];
export const costsNotEntered = (figures: Figures): string[] => FIGURES.filter(({ key }) => COSTS.includes(key) && isMissing(figures, key)).map(({ label }) => shortLabel(label));

/** "RentCast value estimate, Dec 2, 2026" */
function lookupText({ lookups }: InvestorReportInput, key: FigureKey): string {
  const { source, asOf } = lookups[key] ?? { source: "Property lookup", asOf: null };
  return `${source}, ${formatAsOf(asOf) ?? "date not known"}`;
}

function summarySection(input: InvestorReportInput, deal: DealFigures): PresentationSection {
  const { holdingYears, monthlyRent } = input.assumptions;
  const gap = deal.breakEvenRent === null ? null : monthlyRent - deal.breakEvenRent;
  const result = `${Math.round(deal.netProfit) < 0 ? "Loss" : "Profit"} of ${money(Math.abs(deal.netProfit))} if sold then`;
  const added = deal.cashAddedLater > 0 ? ` and the ${money(deal.cashAddedLater)} you would add in years the rent falls short` : "";
  return {
    ...emptySection(1, "The figures at a glance"),
    rows: [
      { label: "Net operating income", value: `${signed(deal.noiAnnual)} a year`, note: "First-year rent collected, less management and running costs. Before the mortgage." },
      { label: "Cap rate", value: percent(deal.capRatePercent), note: "Net operating income as a share of the price." },
      { label: "Cash flow", value: `${signed(deal.monthlyCashFlow)} a month`, note: `${signed(deal.annualCashFlow)} in the first year, after the mortgage.` },
      { label: "Cash-on-cash return", value: percent(deal.cashOnCashPercent), note: deal.cashOnCashPercent === null ? NO_CASH_NOTE : `First-year cash flow as a share of the ${money(deal.cashAtStart)} paid at the start.` },
      {
        label: "Break-even rent", value: deal.breakEvenRent === null ? "Not available" : `${money(deal.breakEvenRent)} a month`,
        note: gap === null ? undefined : `The rent at which cash flow is zero. The rent used here is ${Math.round(gap) === 0 ? "the same" : `${money(Math.abs(gap))} ${gap > 0 ? "above" : "below"} it`}.`,
      },
      { label: `Total return over ${years(holdingYears)}`, value: percent(deal.totalReturnPercent), note: deal.totalReturnPercent === null ? `${NO_CASH_NOTE} ${result}.` : `${result}, as a share of the ${money(deal.cashAtStart)} paid at the start${added}. Not per year.` },
    ],
  };
}

function purchaseSection(input: InvestorReportInput): PresentationSection {
  const { homeValue, downPaymentPercent, closingCostPercent, renovationBudget, interestRatePercent, loanTermYears } = input.assumptions;
  const { loanAmount, monthlyMortgagePayment } = calculateFinancing(toFinancingInputs(input.assumptions));
  const down = homeValue * (downPaymentPercent / FULL);
  const closing = homeValue * (closingCostPercent / FULL);
  const loan = loanAmount > 0 ? `The loan is ${money(loanAmount)} over ${years(loanTermYears)} at ${typed(interestRatePercent)}, a payment of ${money(monthlyMortgagePayment)} a month.` : "No loan is used.";
  const price = input.origins.homeValue === "lookup" ? `The price used is an automated estimate of the value, ${money(homeValue)}, not a list price or an agreed price.` : `The price is ${money(homeValue)}.`;
  const hasGap = isMissing(input, "closingCostPercent") || isMissing(input, "renovationBudget");
  return {
    ...emptySection(2, "Buying the property"),
    lines: [`${price} ${loan}`],
    notes: hasGap ? ["A cost with none entered counts as zero. If you do have it, you need more cash and the returns are lower than shown."] : [],
    tables: [{
      caption: "Cash needed at the start", columns: [text("Item"), figure("Amount")],
      rows: [
        [`Down payment (${typed(downPaymentPercent)})`, money(down)],
        ["Closing costs", unlessMissing(input, "closingCostPercent", money(closing))],
        ["Renovation", unlessMissing(input, "renovationBudget", money(renovationBudget))],
        ["Cash at the start", money(down + closing + renovationBudget)],
      ],
      resultRows: 1,
    }],
  };
}

function incomeSection(input: InvestorReportInput, deal: DealFigures): PresentationSection {
  const { assumptions } = input;
  const costs = calculateFinancing(toFinancingInputs(assumptions));
  const row = (label: string, monthly: number, format: (value: number) => string, key?: FigureKey): string[] =>
    key !== undefined && isMissing(input, key) ? [label, NONE_ENTERED, NONE_ENTERED] : [label, format(monthly), format(monthly * MONTHS)];
  const columns = [text("Item"), figure("Per month"), figure("Per year")];
  return {
    ...emptySection(3, "Income and costs in the first year"),
    tables: [
      {
        caption: "Net operating income", columns, resultRows: 1,
        rows: [
          row("Rent, if let all year", assumptions.monthlyRent, money),
          row("Empty months", costs.monthlyVacancyLoss, less, "vacancyPercent"),
          row("Management", costs.monthlyManagement, less, "managementPercent"),
          row("Property tax", costs.monthlyPropertyTax, less, "annualPropertyTaxPercent"),
          row("Insurance", costs.monthlyInsurance, less, "annualInsurance"),
          row("HOA", costs.monthlyHoa, less, "annualHoa"),
          row("Maintenance", costs.monthlyMaintenance, less, "annualMaintenancePercent"),
          row("Net operating income", deal.noiAnnual / MONTHS, signed),
        ],
      },
      {
        caption: "Cash flow", columns, resultRows: 1,
        rows: [row("Net operating income", deal.noiAnnual / MONTHS, signed), row("Mortgage payments", costs.monthlyMortgagePayment, less), row("Cash flow", deal.monthlyCashFlow, signed)],
      },
    ],
    notes: RUNNING_COSTS.some((key) => isMissing(input, key)) ? ["A cost with none entered counts as zero. If you do have it, income and cash flow are lower than shown."] : [],
  };
}

const valueText = (key: SensitivityKey, value: number): string => (key === "rate" ? `${value.toFixed(2)}%` : money(value));

function sensitivitySection({ assumptions }: InvestorReportInput, deal: DealFigures): PresentationSection {
  const used = SENSITIVITY_KEYS.filter((key) => sensitivityRows(assumptions, key).length > 0);
  const unused = SENSITIVITY_KEYS.filter((key) => !used.includes(key));
  return {
    ...emptySection(4, "If the price, rent or rate is different"),
    lines: ["In each table one figure changes and the others stay as they are."],
    tables: used.map((key) => ({
      caption: SENSITIVITY[key].label,
      columns: [text("Change"), figure(SENSITIVITY[key].label), figure("Net operating income"), figure("Cap rate"), figure("Cash flow a month"), figure("Cash-on-cash"), figure("Total return")],
      rows: sensitivityRows(assumptions, key).map(({ step, value, figures }) => [
        stepLabel(key, step), valueText(key, value), signed(figures.noiAnnual), percent(figures.capRatePercent), signed(figures.monthlyCashFlow), percent(figures.cashOnCashPercent), percent(figures.totalReturnPercent),
      ]),
    })),
    notes: [
      ...used.map((key) => `${SENSITIVITY[key].label}: ${SENSITIVITY[key].note}`),
      ...unused.map((key) => NOTHING_TO_VARY[key]),
      ...(deal.totalReturnPercent === null ? [NO_CASH_NOTE] : []),
    ],
  };
}

function returnSection({ assumptions }: InvestorReportInput, deal: DealFigures): PresentationSection {
  const scenario = calculateInvestmentScenario(toInvestmentScenarioInputs(assumptions));
  const { holdingYears, sellingCostPercent, annualAppreciationPercent } = assumptions;
  const sellingCosts = scenario.projectedValueAtExit * (sellingCostPercent / FULL);
  const columns = [text("Item"), figure("Amount")];
  return {
    ...emptySection(5, `Total return over ${years(holdingYears)}`),
    lines: [`The property is held for ${years(holdingYears)} and then sold. Its value is taken to change by ${typed(annualAppreciationPercent)} a year, which nobody can promise.`],
    tables: [
      {
        caption: "Money you put in", columns, resultRows: 1,
        rows: [["Cash at the start", money(deal.cashAtStart)], ["Added later, in years the rent does not cover the costs", money(deal.cashAddedLater)], ["All the money put in", money(deal.cashAtStart + deal.cashAddedLater)]],
      },
      {
        caption: "Money that comes back", columns, resultRows: 1,
        rows: [
          ["Sale price", money(scenario.projectedValueAtExit)],
          ["Loan still owed", less(scenario.remainingLoanBalanceAtExit)],
          ["Selling costs", less(sellingCosts)],
          ["Cash left over from the rent, in years it covers the costs", money(Math.max(0, scenario.cumulativeCashFlow + scenario.cashAddedLater))],
          ["All the money that comes back", signed(scenario.netSaleProceedsAtExit + scenario.cumulativeCashFlow + scenario.cashAddedLater)],
        ],
      },
      { caption: "Result", columns, resultRows: 1, rows: [[deal.netProfit < 0 ? "Loss" : "Profit", signed(deal.netProfit)], ["Total return on all the money put in", percent(deal.totalReturnPercent)]] },
    ],
    notes: ["Before income tax and depreciation. The total return is for the whole period, not per year."],
  };
}

/** A row of the last table. The rate and the term of a loan nobody takes are not used. */
function assumptionRow(input: InvestorReportInput, { key, label, format }: (typeof FIGURES)[number]): string[] {
  if ((key === "interestRatePercent" || key === "loanTermYears") && !hasLoan(input.assumptions)) return [label, "Not used", "No loan"];
  if (isMissing(input, key)) return [label, NONE_ENTERED, "Counted as zero"];
  const origin = input.origins[key];
  return [label, format(input.assumptions[key]), origin === "lookup" ? lookupText(input, key) : ORIGIN_LABEL[origin]];
}

function assumptionsSection(input: InvestorReportInput): PresentationSection {
  return {
    ...emptySection(6, "What the figures rest on"),
    tables: [{
      caption: "Every assumption, and where it comes from", columns: [text("Assumption"), figure("Figure"), text("Source")],
      rows: FIGURES.map((entry) => assumptionRow(input, entry)),
    }],
  };
}

/** Every assumption nobody has spoken for: a starting figure, or a cost with none entered. */
export const uncheckedKeys = ({ origins }: Pick<Figures, "origins">): FigureKey[] => FIGURES.filter(({ key }) => origins[key] === "starting").map(({ key }) => key);

/** The assumptions still at the figure Evalative filled in, for the agent to check before the report is handed over. */
export const unconfirmedFigures = (figures: Figures): string[] => FIGURES.filter(({ key }) => figures.origins[key] === "starting" && !isMissing(figures, key)).map(({ label }) => shortLabel(label));

function sourcesOf(input: InvestorReportInput): string[] {
  const isLoanUsed = hasLoan(input.assumptions);
  const shown = FIGURES.filter(({ key }) => isLoanUsed || (key !== "interestRatePercent" && key !== "loanTermYears"));
  const used = new Set(shown.map(({ key }) => input.origins[key]));
  return [
    ...(used.has("entered") ? ["Figures entered by your agent, as marked under What the figures rest on."] : []),
    ...shown.filter(({ key }) => input.origins[key] === "lookup").map(({ key, label }) => `${shortLabel(label)}: ${lookupText(input, key)}.`),
    ...(used.has("starting") ? ["Starting figures that nobody has confirmed for this property, as marked there."] : []),
    ...(used.has("sample") ? ["Sample figures, made up."] : []),
    "Everything else is worked out from those figures and rounded, so a total can differ by a dollar or two.",
  ];
}

export function buildInvestorReport(input: InvestorReportInput): PresentationDocument {
  const { property, client, branding, generatedOn, isSample, assumptions } = input;
  const deal = dealFigures(assumptions);
  return {
    title: INVESTOR_REPORT_TITLE,
    sampleBanner: SAMPLE_BANNER,
    fileName: fileNameOf(property.title, generatedOn, isSample, "investor-report"),
    agencyName: branding?.agency_name || null,
    preparedOn: generatedOn.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" }),
    isSample,
    address: property.title,
    locality: property.locality,
    facts: factsLine(property),
    preparedFor: client === null || client.isUnnamed || client.name === "" ? null : client.name,
    ...preparer(branding, ""),
    sections: [summarySection(input, deal), purchaseSection(input), incomeSection(input, deal), sensitivitySection(input, deal), returnSection(input, deal), assumptionsSection(input)],
    sources: sourcesOf(input),
    disclaimer: `${REPORT_DISCLAIMER} Returns are estimates and are not guaranteed.`,
    gaps: costsNotEntered(input),
  };
}
