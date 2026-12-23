/**
 * lib/glossary.ts
 *
 * Plain explanations of the property-investment terms the workspace uses.
 * One or two sentences each, read in a tooltip (components/dashboard/Term.tsx),
 * so every screen explains a word the same way.
 */

export interface GlossaryEntry {
  /** The term as it is usually written. */
  label: string;
  /** What it means, in one or two plain sentences. */
  definition: string;
  /** One everyday case with round numbers, for the words a first-time reader meets beside the inputs. */
  example?: string;
}

/** Longest definition a tooltip holds comfortably on a 375px screen. */
export const DEFINITION_MAX_LENGTH = 220;
/** The same, for a definition and its example together. */
export const ENTRY_MAX_LENGTH = 260;

export const GLOSSARY = {
  appreciation: {
    label: "Appreciation",
    definition: "How much a home gains in value each year. Nobody can know it in advance, so try a lower number too.",
    example: "At 3% a year, a $400,000 home is worth about $412,000 after one year.",
  },
  holdingPeriod: {
    label: "Holding period",
    definition: "How many years you expect to keep the home before you sell it. A longer stay spreads the cost of buying and selling over more years.",
    example: "Buy this year and sell seven years from now: 7 years.",
  },
  closingCosts: {
    label: "Closing costs",
    definition: "The one-time fees for buying a home, such as the lender's fees, the title search and transfer taxes. They are often 2% to 5% of the price.",
    example: "3% of a $400,000 home is $12,000.",
  },
  sellingCosts: {
    label: "Selling costs",
    definition: "What it costs to sell the home, such as agent commissions, transfer taxes and small repairs. It comes off the sale price.",
    example: "7% of a $400,000 sale is $28,000.",
  },
  breakEven: {
    label: "Break-even",
    definition: "The point where both choices leave you with the same amount. On one side of it the first choice is better, on the other side the second.",
    example: "If buying breaks even in year 5, moving out sooner favors renting.",
  },
  grossYield: {
    label: "Gross yield",
    definition: "A year of rent divided by the purchase price, as a percentage. It ignores running costs and the mortgage, so it is a first look, not the return you keep.",
  },
  netYield: {
    label: "Net yield",
    definition: "A year of rent minus running costs such as tax, insurance, upkeep and empty months, divided by everything the purchase costs: price, closing costs and renovation. Mortgage payments are not taken off.",
  },
  capRate: {
    label: "Cap rate",
    definition: "Capitalization rate: the yearly income left after running costs, divided by the property's price or value. It leaves the mortgage out, so two properties can be compared whatever their loans.",
  },
  dscr: {
    label: "DSCR",
    definition: "Debt service coverage ratio: the yearly income left after running costs, divided by a year of mortgage payments. Above 1.0 the rent covers the loan; lenders often want 1.20 or more.",
  },
  cashOnCash: {
    label: "Cash-on-cash return",
    definition: "The cash left in a year after every cost and the mortgage, divided by the cash you put in at the start, such as the down payment and closing costs.",
  },
  equity: {
    label: "Equity",
    definition: "The part of the property you own outright: its estimated value minus what is still owed on the mortgage.",
  },
  ltv: {
    label: "LTV",
    definition: "Loan-to-value: the loan as a percentage of the property's price or value. A higher figure means a smaller down payment and less room if prices fall.",
  },
  avm: {
    label: "AVM",
    definition: "Automated valuation model: a computer estimate of a home's value worked out from recent sales and listings of similar homes nearby. It is an estimate, not an appraisal.",
  },
  vacancyAllowance: {
    label: "Vacancy allowance",
    definition: "The share of the year the property is assumed to sit empty between tenants, taken off the rent before any return is worked out.",
    example: "8% is about one empty month a year.",
  },
  dataConfidence: {
    label: "Data confidence",
    definition: "How far the figures can be trusted: High, Medium or Low, from measures such as where the valuation came from, how many comparables back it and how old it is.",
  },
  riskGrade: {
    label: "Risk grade",
    definition: "Evalative's own Low, Moderate or High rating, from warning signs in the model such as negative cash flow or a large loan. It is a judgment, not a market standard.",
  },
} as const satisfies Record<string, GlossaryEntry>;

export type GlossaryTerm = keyof typeof GLOSSARY;

export const GLOSSARY_TERMS = Object.keys(GLOSSARY) as GlossaryTerm[];

/** The entry for a term. */
export function glossaryEntry(term: GlossaryTerm): GlossaryEntry {
  return GLOSSARY[term];
}
