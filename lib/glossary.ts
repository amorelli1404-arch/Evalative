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
    definition: "How much a home gains in value each year, also called appreciation. Nobody can know it in advance, so try a lower number too.",
    example: "At 3% a year, a $400,000 home is worth about $412,000 after one year.",
  },
  holdingPeriod: {
    label: "Expected time in the home",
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
    label: "Return before costs",
    definition: "A year of rent as a share of the price, before any costs; investors call it gross yield. It is a first look, not what you keep.",
  },
  netYield: {
    label: "Return after costs",
    definition: "A year of rent less running costs, as a share of everything you paid to buy. The mortgage is not taken off; investors call this net yield.",
  },
  capRate: {
    label: "Return without a loan (cap rate)",
    definition: "A year of rent less running costs, as a share of the price; investors call it the cap rate. It leaves the mortgage out, so you can compare two homes fairly.",
  },
  dscr: {
    label: "Mortgage covered by rent (DSCR)",
    definition: "How many times the rent left after running costs would pay the mortgage. Above 1.0 it covers the loan; lenders often want 1.20 or more and call this DSCR.",
  },
  cashOnCash: {
    label: "Yearly return on your cash (cash-on-cash)",
    definition: "The cash left in a year after every cost and the mortgage, divided by the cash you put in at the start, such as the down payment and closing costs.",
  },
  equity: {
    label: "Equity",
    definition: "The part of the property you own outright: its estimated value minus what is still owed on the mortgage.",
  },
  ltv: {
    label: "Loan compared with price",
    definition: "The loan as a share of the home's price or value, which lenders call LTV. A higher figure means a smaller down payment and less room if prices fall.",
  },
  avm: {
    label: "Computer estimate",
    definition: "A value worked out by computer from recent sales and listings of similar homes nearby. It is an estimate, not an appraisal.",
  },
  vacancyAllowance: {
    label: "Empty months",
    definition: "The part of the year the home may stand empty between tenants. We take it off the rent before working out the rest.",
    example: "8% is about one empty month a year.",
  },
  dataConfidence: {
    label: "How reliable the figures are",
    definition: "How far the figures can be trusted: High, Medium or Low, from measures such as where the home's value came from, how many similar homes back it up and how old it is.",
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
