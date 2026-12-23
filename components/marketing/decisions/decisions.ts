// components/marketing/decisions/decisions.ts
//
// The four decisions of chapter 03: their words, their photo and what the
// formulas weigh. A decision without a `goal` is not in the demo yet.

import type { ConditionSurveyAnswers } from "../../../lib/types";
import type { PhotoKey } from "../chapters/photos";

export type Goal = NonNullable<ConditionSurveyAnswers["primary_goal"]>;

export const GOALS: Goal[] = ["renovation_evaluation", "sell_vs_rent", "rent_vs_buy"];

export const isGoal = (value: unknown): value is Goal => typeof value === "string" && (GOALS as string[]).includes(value);

// Longer forms of the cover card's tabs (SAMPLES[id].tab in lib/marketingSamples.ts).
export const GOAL_LABEL: Record<Goal, string> = {
  renovation_evaluation: "Renovate or wait",
  sell_vs_rent: "Sell or rent it out",
  rent_vs_buy: "Keep renting or buy",
};

export interface Decision {
  id: string;
  /** Absent = not in the demo yet. */
  goal?: Goal;
  /** The question in its two lines. */
  question: [string, string];
  /** What the verdict tells you. */
  gets: string;
  /** What the formulas count; shown while the questions are open. */
  weighs?: string;
  photo: PhotoKey;
  /** object-position of the photo in its place. */
  position: string;
  /** Which part of the wide picture shows while it is narrow, across and (on phones) down: 0 to 1. */
  focus: [number, number];
  /** Where the upright master is cut out of the photo: the middle of the cut, 0 to 1 (scripts/build-photos.mjs). */
  uprightAt: number;
}

export const DECISIONS: Decision[] = [
  {
    id: "renovate",
    goal: "renovation_evaluation",
    question: ["Renovate now,", "or wait?"],
    gets: "What the work costs, and how much of it comes back.",
    weighs: "what the project costs, about how much of that comes back when you sell, and local prices (a made-up figure in the demo)",
    photo: "kitchen",
    position: "30% 50%",
    focus: [0.5, 0.4],
    uprightAt: 0.4,
  },
  {
    id: "sell",
    goal: "sell_vs_rent",
    question: ["Sell, or", "rent it out?"],
    gets: "Which one leaves you with more money, and how much more.",
    weighs: "what you'd keep after selling, the rent left after expenses, how fast home prices rise (a made-up figure in the demo) and how long you'd keep the home",
    photo: "farmhouse",
    position: "52% 50%",
    focus: [0.5, 0.62],
    uprightAt: 0.5,
  },
  {
    id: "buy",
    goal: "rent_vs_buy",
    question: ["Keep renting,", "or buy?"],
    gets: "Which costs less over the years you'd stay, and by how much.",
    weighs: "rent, purchase price, mortgage rate, down payment, taxes, insurance, upkeep, how fast home prices rise (a made-up figure in the demo) and the cost of selling later",
    photo: "facade",
    position: "48% 50%",
    focus: [0.5, 0.52],
    uprightAt: 0.49,
  },
  {
    id: "refinance",
    question: ["Refinance, or", "keep my rate?"],
    gets: "Not in this demo yet. You can try it in the sample Max dashboard.",
    photo: "lakeHouse",
    position: "50% 50%",
    focus: [0.7, 0.9],
    uprightAt: 0.52,
  },
];

export const decisionFor = (goal: Goal) => DECISIONS.find((d) => d.goal === goal) as Decision;

/** The demo opened on one decision, also as a shared link. */
export const demoHref = (goal: Goal) => `/?decision=${goal}#demo`;
