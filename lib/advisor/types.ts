/**
 * lib/advisor/types.ts
 *
 * The shapes the property advisor works with: the questions it knows, the
 * number a question can carry, everything it may read about the open home,
 * and the structured answer. Nothing here is generated text from a model:
 * every answer is built from the workspace's own calculators.
 */

import type { ConfirmedFigures } from "../enteredFigures";
import type { TabKey } from "../../components/dashboard/PremiumDashboard";
import type { RelevanceComparable, RelevanceSubject } from "../comparableRelevance";
import type { DecisionId } from "../decisions";
import type { KitchenPlan } from "../kitchenRenovation/planStorage";
import type { PropertyAssumptions } from "../premiumTypes";
import type { PlanProject } from "../renovationPlan";
import type { RentalCompSummary } from "../rentalAnalytics";
import type { ValuationComparison } from "../valuationHistory";
import type { LiveAssumptionSeeds, MissingInformationItem, VerdictChange } from "../verdictSensitivity";
import type { InvestmentAssessment } from "../workspaceAnalytics";

export const QUESTION_IDS = [
  "value", "value_change", "comparables",
  "rent", "equity", "sell_later",
  "price_change", "rate_change",
  "kitchen", "renovation_plan",
  "sell_or_rent", "verdict", "before_buying",
] as const;
export type QuestionId = (typeof QUESTION_IDS)[number];

/** The number a question carries. All optional: without one the answer says which it used. */
export interface QuestionParams {
  years?: number;
  /** Change in prices, in percent. Negative is a fall. */
  percent?: number;
  /** Change in the mortgage rate, in points. Negative is a cut. */
  points?: number;
  /** A rate named outright ("goes to 7%"), used instead of `points`. */
  targetRate?: number;
}

export interface AdvisorQuestion {
  id: QuestionId;
  params: QuestionParams;
}

/**
 * Whose figures are on screen. "own" is a home kept in this browser: its
 * figures are the user's and the comparables around it are samples.
 */
export type HomeKind = "sample" | "own" | "syncing" | "failed" | "synced";

/** The part of useValuationEvidence the answers read. */
export interface AdvisorEvidence {
  estimatedValue: number | null;
  confidencePercent: number | null;
  rangeLow: number | null;
  rangeHigh: number | null;
  asOf: string | null;
  compEstimate: number | null;
  compCount: number;
  usingRealAvm: boolean;
  isStartingPrice: boolean;
  isStartingArea: boolean;
  isPriceFromValuation: boolean;
}

export interface AdvisorListing extends RelevanceComparable {
  formatted_address: string;
  listing_price: number | null;
}

export interface NumberLimits {
  min: number;
  max: number;
}

export interface AdvisorContext {
  kind: HomeKind;
  tier: "pro" | "max";
  assumptions: PropertyAssumptions;
  /** Figures equal to the model's starting ones that the user did type. */
  confirmed: ConfirmedFigures;
  live: LiveAssumptionSeeds;
  /** What the workspace's own fields accept. */
  limits: { years: NumberLimits; rate: NumberLimits };
  evidence: AdvisorEvidence;
  /** Live data for a synced home is still on its way. */
  isLoading: boolean;
  /** Why live data could not be read, else null. */
  loadError: string | null;
  comparison: ValuationComparison | null;
  /** Typed in by the user; never estimated. */
  purchasePrice: number | null;
  rentEstimate: { value: number; asOf: string | null; confidence: number | null } | null;
  rentListings: RentalCompSummary | null;
  listings: readonly AdvisorListing[];
  relevance: { subject: RelevanceSubject; today: Date; similarityLabel?: string };
  assessment: Pick<InvestmentAssessment, "rating" | "isCapped" | "capReason">;
  verdictChanges: readonly VerdictChange[];
  missing: readonly MissingInformationItem[];
  /** Null when no kitchen has been planned for this home. */
  kitchenPlan: KitchenPlan | null;
  renovationProjects: readonly PlanProject[];
  renovationMonths: number;
}

export type AssumptionSource = "live" | "entered" | "starting" | "sample" | "question" | "plan" | "published";

export interface AnswerFigure {
  label: string;
  value: string;
  isStrong?: boolean;
}

export interface AnswerAssumption {
  label: string;
  value: string;
  source: AssumptionSource;
}

export interface AnswerItem {
  title: string;
  detail: string;
  value?: string;
}

export interface AnswerSource {
  name: string;
  asOf: string | null;
  note: string | null;
  /** "data" has a date to report; "user" is what the user typed in; "published" carries its year in its name; "demo" is sample data. */
  kind: "data" | "user" | "published" | "demo";
}

export interface AnswerAction {
  label: string;
  tab: TabKey;
  /** The decision to open the decisions view on. */
  decision?: DecisionId;
}

/** "partial": answered, but something in it is a starting figure or missing. "missing": no figure is given. */
export type AnswerStatus = "answered" | "partial" | "missing" | "locked";

export interface AnswerBody {
  status: AnswerStatus;
  /** One sentence. */
  headline: string;
  figures?: AnswerFigure[];
  items?: { title: string; entries: AnswerItem[] };
  assumptions?: AnswerAssumption[];
  /** How it was worked out, in plain words. Null when nothing was. */
  method?: string;
  sources?: AnswerSource[];
  /** What is missing or uncertain, as sentences. */
  gaps: string[];
  actions: AnswerAction[];
}

export interface AdvisorAnswer extends Required<Omit<AnswerBody, "items" | "method">> {
  id: QuestionId;
  title: string;
  isSample: boolean;
  items: AnswerBody["items"] | null;
  method: string | null;
  followUps: AdvisorQuestion[];
}

