/**
 * lib/advisor/buildAnswer.ts
 *
 * One question and the open home's figures in, one structured answer out.
 * Pure, so an answer is worked out again whenever a figure changes.
 */

import { answerEquity, answerPriceChange, answerRateChange, answerRent, answerSellLater } from "./futureAnswers";
import { resolveParams } from "./params";
import { answerBeforeBuying, answerKitchen, answerRenovationPlan, answerSellOrRent, answerVerdict } from "./planAnswers";
import { followUpsFor, questionTitle } from "./questions";
import type { AdvisorAnswer, AdvisorContext, AdvisorQuestion, AnswerBody, QuestionId, QuestionParams } from "./types";
import { answerComparables, answerValue, answerValueChange } from "./valueAnswers";

const BUILDERS: Record<QuestionId, (ctx: AdvisorContext, params: QuestionParams) => AnswerBody> = {
  value: answerValue,
  value_change: answerValueChange,
  comparables: answerComparables,
  rent: answerRent,
  equity: answerEquity,
  sell_later: answerSellLater,
  price_change: answerPriceChange,
  rate_change: answerRateChange,
  kitchen: answerKitchen,
  renovation_plan: answerRenovationPlan,
  sell_or_rent: answerSellOrRent,
  verdict: answerVerdict,
  before_buying: answerBeforeBuying,
};

const SAMPLE_GAP = "This describes the sample home. Open a home of your own for an answer about it.";

/** Around a home kept in this browser the workspace shows sample listings and rents. They never reach an answer about it. */
function withoutSamples(ctx: AdvisorContext): AdvisorContext {
  return ctx.kind === "own" ? { ...ctx, rentEstimate: null, rentListings: null, listings: [], comparison: null } : ctx;
}

export function buildAnswer(question: AdvisorQuestion, context: AdvisorContext): AdvisorAnswer {
  const ctx = withoutSamples(context);
  const { params, notes } = resolveParams(question.id, question.params, ctx);
  const body = BUILDERS[question.id](ctx, params);
  const isSample = ctx.kind === "sample";
  const hasFigures = body.status === "answered" || body.status === "partial";
  return {
    figures: [], assumptions: [], sources: [],
    ...body,
    id: question.id,
    title: questionTitle(question, ctx),
    isSample,
    headline: isSample && hasFigures ? `Sample home. ${body.headline}` : body.headline,
    items: body.items ?? null,
    method: body.method ?? null,
    gaps: [...(isSample ? [SAMPLE_GAP] : []), ...(hasFigures ? notes : []), ...body.gaps],
    followUps: followUpsFor({ id: question.id, params }),
  };
}
