/**
 * lib/rentAllocation.ts
 *
 * Where one month's rent goes: the mortgage, the running costs, management
 * and vacancy, and whatever is left over or still owed. It arranges monthly
 * amounts calculateFinancing has already produced (lib/premiumTypes.ts) for
 * a single stacked bar -- no new figures.
 */

export interface RentAllocationInput {
  monthlyRent: number;
  mortgage: number;
  /** Tax, insurance, HOA and maintenance. */
  runningCosts: number;
  management: number;
  vacancy: number;
}

export type OutgoingKey = "mortgage" | "runningCosts" | "management" | "vacancy";

export interface RentSegment {
  key: OutgoingKey;
  amount: number;
  /** Share of the bar's full length. */
  share: number;
}

export interface RentAllocation {
  segments: RentSegment[];
  totalOutgoings: number;
  /** Rent minus every outgoing; negative when the rent does not cover them. */
  cashFlow: number;
  surplus: number;
  shortfall: number;
  /** The bar's full length in dollars: the rent or the outgoings, whichever is larger. */
  scale: number;
  /** Where the rent ends along the bar. */
  rentShare: number;
}

const OUTGOING_ORDER: OutgoingKey[] = ["mortgage", "runningCosts", "management", "vacancy"];

export function allocateMonthlyRent(input: RentAllocationInput): RentAllocation | null {
  if (input.monthlyRent <= 0) return null;
  const outgoings = OUTGOING_ORDER.map((key) => ({ key, amount: input[key] })).filter((outgoing) => outgoing.amount > 0);
  const totalOutgoings = outgoings.reduce((sum, outgoing) => sum + outgoing.amount, 0);
  const scale = Math.max(input.monthlyRent, totalOutgoings);
  const cashFlow = input.monthlyRent - totalOutgoings;
  return {
    segments: outgoings.map((outgoing) => ({ ...outgoing, share: outgoing.amount / scale })),
    totalOutgoings,
    cashFlow,
    surplus: Math.max(0, cashFlow),
    shortfall: Math.max(0, -cashFlow),
    scale,
    rentShare: input.monthlyRent / scale,
  };
}
