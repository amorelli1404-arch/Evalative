/**
 * lib/verdictRisks.ts
 *
 * The verdict's findings and the risk grade's warning signs as one list, so
 * the same shortfall is not reported twice in two places. Each entry has a
 * short title, the evidence (the sentence its engine wrote, figures and all),
 * what it means for the reader and the view where it can be looked into.
 * Nothing is judged here: lib/workspaceAnalytics.ts and lib/riskGrade.ts
 * decide what is a risk, this only names and orders it.
 */

import type { RiskFactor } from "./riskGrade";
import type { AssessmentFinding, AssessmentFindingKey, AssessmentReliability } from "./workspaceAnalytics";

export type FindingView = "financial" | "valuation" | "properties";

export interface VerdictPoint {
  id: string;
  title: string;
  evidence: string;
  meaning: string;
  view: FindingView;
  /** One of the five warning signs the risk grade counts. */
  isWarningSign: boolean;
}

type PointCopy = Pick<VerdictPoint, "title" | "meaning" | "view">;

const RISK_COPY: Record<AssessmentFindingKey, PointCopy> = {
  reliability: { title: "Little evidence for the value", meaning: "Read the gap between the price and the estimate as a rough guide.", view: "valuation" },
  cash_flow: { title: "Monthly shortfall", meaning: "The owner would add money every month until the rent rises or the costs fall.", view: "financial" },
  debt_cover: { title: "Rent barely covers the loan", meaning: "A lender may want a larger down payment, and there is little room if the rent drops.", view: "financial" },
  value_gap: { title: "Priced above the estimate", meaning: "A buyer would start with less equity than the cash put in, unless the estimate is too low.", view: "valuation" },
  yield: { title: "Low rent for the price", meaning: "The return would depend on the property gaining value, not on the rent.", view: "financial" },
};

/** Only where the evidence really kept the rating from going higher. */
const HELD_BACK_MEANING = "The verdict is held back until stronger evidence arrives.";
/** A home the reader saved in the browser: the address is real, what it is compared with is not. */
const OWN_RELIABILITY: PointCopy = { title: "Sample comparables", meaning: "Real comparables nearby could give a different picture.", view: "valuation" };
/** In place of the engine's sentence, which calls the figures themselves samples. */
const OWN_RELIABILITY_EVIDENCE = "This property is compared with sample listings, not real ones.";
const SAMPLE_RELIABILITY: PointCopy = { title: "Sample data", meaning: "Nothing here describes a real address.", view: "properties" };

const STRENGTH_COPY: Partial<Record<AssessmentFindingKey, PointCopy>> = {
  cash_flow: { title: "Pays its own way", meaning: "There is no monthly shortfall to fund.", view: "financial" },
  value_gap: { title: "Priced below the estimate", meaning: "There is room between the price and the value, if the estimate holds.", view: "valuation" },
  yield: { title: "Strong rent for the price", meaning: "More rent for the price makes surprises easier to absorb.", view: "financial" },
};

const SIGN_COPY: Record<RiskFactor["id"], PointCopy> = {
  cash_flow: RISK_COPY.cash_flow,
  debt_cover: RISK_COPY.debt_cover,
  price_gap: RISK_COPY.value_gap,
  leverage: { title: "Large loan", meaning: "The larger the loan, the less the value has to fall before more is owed than the property is worth.", view: "financial" },
  vacancy: { title: "No allowance for empty months", meaning: "A gap between tenants would come straight out of the cash flow.", view: "financial" },
};

/** The warning sign that reports the same thing as a finding. */
const SAME_SIGN: Partial<Record<AssessmentFindingKey, RiskFactor["id"]>> = { cash_flow: "cash_flow", debt_cover: "debt_cover", value_gap: "price_gap" };

export interface RiskEvidence {
  reliability: AssessmentReliability;
  /** The rating would have been higher on stronger evidence. */
  isCapped?: boolean;
  /** The figures are the reader's own, compared with sample listings. */
  isOwnFigures?: boolean;
}

function reliabilityCopy({ reliability, isCapped = false, isOwnFigures = false }: RiskEvidence): PointCopy {
  if (reliability === "sample") return isOwnFigures ? OWN_RELIABILITY : SAMPLE_RELIABILITY;
  return isCapped ? { ...RISK_COPY.reliability, meaning: HELD_BACK_MEANING } : RISK_COPY.reliability;
}

/** The engine's own sentence, except where another says it better. */
function evidenceFor(finding: AssessmentFinding, sign: RiskFactor | undefined, { reliability, isOwnFigures = false }: RiskEvidence): string {
  // The cash flow finding has no figure in it; the warning sign for it does.
  if (finding.key === "cash_flow" && sign) return sign.text;
  return finding.key === "reliability" && reliability === "sample" && isOwnFigures ? OWN_RELIABILITY_EVIDENCE : finding.text;
}

/** Findings against the purchase in the order given, then the warning signs no finding already covers. */
export function listRiskPoints(findings: readonly AssessmentFinding[], signs: readonly RiskFactor[], evidenceState: RiskEvidence): VerdictPoint[] {
  const against = findings.filter((finding) => finding.direction === "against");
  const covered = against.map((finding) => SAME_SIGN[finding.key]);
  const fromFindings = against.map((finding): VerdictPoint => {
    const sign = signs.find((entry) => entry.id === SAME_SIGN[finding.key]);
    const copy = finding.key === "reliability" ? reliabilityCopy(evidenceState) : RISK_COPY[finding.key];
    return { id: finding.key, ...copy, evidence: evidenceFor(finding, sign, evidenceState), isWarningSign: sign !== undefined };
  });
  const fromSigns = signs
    .filter((sign) => !covered.includes(sign.id))
    .map((sign): VerdictPoint => ({ id: `sign:${sign.id}`, ...SIGN_COPY[sign.id], evidence: sign.text, isWarningSign: true }));
  return [...fromFindings, ...fromSigns];
}

/** What speaks for the purchase, in the engine's own order. */
export function listStrengthPoints(findings: readonly AssessmentFinding[]): VerdictPoint[] {
  return findings.flatMap((finding): VerdictPoint[] => {
    const copy = STRENGTH_COPY[finding.key];
    if (finding.direction !== "for" || !copy) return [];
    return [{ id: finding.key, ...copy, evidence: finding.text, isWarningSign: false }];
  });
}
