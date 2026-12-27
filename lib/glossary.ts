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
    label: "Home price growth",
    definition: "How much a property gains in value each year, also called appreciation. Nobody can know it in advance, so try a lower number too.",
    example: "At 3% a year, a $400,000 home is worth about $412,000 after one year.",
  },
  holdingPeriod: {
    label: "Expected time in the home",
    definition: "How many years the property is kept before it is sold. A longer hold spreads the cost of buying and selling over more years.",
    example: "Buy this year and sell seven years from now: 7 years.",
  },
  closingCosts: {
    label: "Closing costs",
    definition: "The one-time fees of a purchase, such as the lender's fees, the title search and transfer taxes. They are often 2% to 5% of the price.",
    example: "3% of a $400,000 price is $12,000.",
  },
  sellingCosts: {
    label: "Selling costs",
    definition: "What it costs to sell the property, such as agent commissions, transfer taxes and small repairs. It comes off the sale price.",
    example: "7% of a $400,000 sale is $28,000.",
  },
  breakEven: {
    label: "Break-even",
    definition: "The point where both choices end with the same amount. On one side of it the first choice is better, on the other side the second.",
    example: "If buying breaks even in year 5, moving out sooner favors renting.",
  },
  grossYield: {
    label: "Gross yield",
    definition: "A year of rent as a share of the price, before any costs. It is a first look, not what the owner keeps.",
  },
  netYield: {
    label: "Net yield",
    definition: "A year of rent less running costs, as a share of the total cost to buy. The mortgage is not taken off.",
  },
  capRate: {
    label: "Cap rate",
    definition: "A year of rent less running costs, as a share of the price. It leaves the mortgage out, so two properties can be compared fairly.",
  },
  dscr: {
    label: "DSCR (debt service coverage ratio)",
    definition: "How many times the rent left after running costs would pay the mortgage. Above 1.0 it covers the loan; lenders often want 1.20 or more.",
  },
  cashOnCash: {
    label: "Cash-on-cash return",
    definition: "The cash left in a year after every cost and the mortgage, divided by the cash invested at the start, such as the down payment and closing costs.",
  },
  equity: {
    label: "Equity",
    definition: "The part of the property the owner holds outright: its estimated value minus what is still owed on the mortgage.",
  },
  ltv: {
    label: "LTV (loan-to-value)",
    definition: "The loan as a share of the property's price or value. A higher figure means a smaller down payment and less room if prices fall.",
  },
  avm: {
    label: "Computer estimate",
    definition: "A value worked out by computer from recent sales and listings of comparable properties nearby. It is an estimate, not an appraisal.",
  },
  vacancyAllowance: {
    label: "Empty months",
    definition: "The part of the year the property may stand empty between tenants. We take it off the rent before working out the rest.",
    example: "8% is about one empty month a year.",
  },
  dataConfidence: {
    label: "How reliable the figures are",
    definition: "How far the figures can be trusted: High, Medium or Low, from measures such as where the property's value came from, how many comparables back it up and how old it is.",
  },
  riskGrade: {
    label: "Risk grade",
    definition: "Evalative's own Low, Moderate or High rating, from warning signs such as rent that doesn't cover the costs, or a large loan. It is a judgment, not a market standard.",
  },
} as const satisfies Record<string, GlossaryEntry>;

export type GlossaryTerm = keyof typeof GLOSSARY;

export const GLOSSARY_TERMS = Object.keys(GLOSSARY) as GlossaryTerm[];

/** The entry for a term. */
export function glossaryEntry(term: GlossaryTerm): GlossaryEntry {
  return GLOSSARY[term];
}
