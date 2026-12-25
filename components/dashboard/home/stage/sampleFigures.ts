/**
 * components/dashboard/home/stage/sampleFigures.ts
 *
 * The four key figures of the sample home, read from the same metrics the
 * Property analysis shows (useWorkspaceMetrics), so the two pages cannot
 * differ. Nothing is worked out here. The sample has no source date: its
 * figures are made up, and their tag says so.
 */

import type { FigureKind } from "../../../../lib/figureKinds";
import type { FigureOrigin } from "../../../../lib/ownFigures";
import { roundEstimate } from "../../../../lib/workspaceAnalytics";
import type { TabKey } from "../../PremiumDashboard";
import { formatCurrency, formatSignedCurrency } from "../../ui";
import type { WorkspaceMetrics } from "../../useWorkspaceMetrics";
import { A_MONTH, CASH_LABEL, cashColor, cashMeaning, type KeyFigure } from "./keyFigures";

const LOAN = ["homeValue", "downPaymentPercent"] as const;
const COSTS = ["interestRatePercent", "loanTermYears", "annualHoa", "annualInsurance", "annualMaintenancePercent", "annualPropertyTaxPercent", "vacancyPercent", "managementPercent"] as const;

interface SampleInputs {
  metrics: WorkspaceMetrics;
  monthlyRent: number;
  kindOf: (origin: FigureOrigin) => FigureKind;
  onNavigate: (view: TabKey) => void;
}

export function sampleFigures({ metrics, monthlyRent, kindOf, onNavigate }: SampleInputs): KeyFigure[] {
  const { evidence, dayOneEquity, baseCase } = metrics;
  const value = evidence.estimatedValue === null ? null : roundEstimate(evidence.estimatedValue);
  const cash = baseCase.monthlyCashFlow;
  // The estimate comes from the sample homes switched on in the valuation; with none, there is nothing to go by.
  const add = value === null ? { label: "Choose similar homes", onAdd: () => onNavigate("cma") } : undefined;
  return [
    {
      key: "value", label: "Estimated value", value, format: formatCurrency, kind: kindOf({ workedOutFrom: ["livingAreaSqft"] }), add,
      meaning: value === null ? "Needs at least one similar home." : "What it is likely worth today.",
      opens: "Opens the valuation", onOpen: () => onNavigate("valuation"),
    },
    {
      key: "equity", label: "Equity", value: dayOneEquity === null ? null : roundEstimate(dayOneEquity.equity), format: formatCurrency, kind: kindOf({ workedOutFrom: ["livingAreaSqft", ...LOAN] }), add,
      meaning: dayOneEquity === null ? "Needs an estimated value first." : "The value less the loan on it.",
      opens: "Opens the investment view", onOpen: () => onNavigate("financial"),
    },
    {
      key: "rent", label: "Monthly rent", value: monthlyRent, format: formatCurrency, unit: A_MONTH, kind: kindOf({ copyOf: "monthlyRent" }),
      meaning: "What the home could rent for.",
      opens: "Opens the rental view", onOpen: () => onNavigate("rental"),
    },
    {
      key: "cash", label: CASH_LABEL, value: cash, format: formatSignedCurrency, unit: A_MONTH, kind: kindOf({ workedOutFrom: ["monthlyRent", ...LOAN, ...COSTS] }),
      color: cashColor(cash), meaning: cashMeaning(cash),
      opens: "Opens the investment view", onOpen: () => onNavigate("financial"),
    },
  ];
}
