"use client";

import { forwardRef, useEffect, useState } from "react";
import ConditionWizard from "../ConditionWizard";
import DisclaimerBanner from "../legal/DisclaimerBanner";
import { computeMockCapitalEvaluation, computeMockEvaluation } from "../../lib/mockEvaluation";
import { SENTIMENT_STYLE, VERDICT_SENTIMENT } from "../../lib/design-tokens";
import { MARKETING_COLORS, MARKETING_FONT } from "./tokens";
import { Eyebrow, StatusTag } from "./ui";
import type { ConditionSurveyAnswers } from "../../lib/types";

type Step = "address" | "wizard" | "loading" | "dashboard";
type Goal = NonNullable<ConditionSurveyAnswers["primary_goal"]>;

const GOALS: Goal[] = ["renovation_evaluation", "sell_vs_rent", "rent_vs_buy"];
const EMPTY_ADDRESS = { line1: "", city: "", state: "", zip: "" };

// What the hero search box hands over, so the visitor doesn't retype it.
export interface DemoPrefill {
  address: string;
  scenario: string;
}

const InteractiveDemo = forwardRef<HTMLDivElement, { prefill?: DemoPrefill | null }>(function InteractiveDemo({ prefill }, ref) {
  const [step, setStep] = useState<Step>("address");
  const [address, setAddress] = useState(EMPTY_ADDRESS);
  const [initialGoal, setInitialGoal] = useState<Goal | null>(null);
  const [{ evaluation, card }, setResult] = useState(() => computeMockEvaluation("minor_kitchen_remodel"));

  useEffect(() => {
    if (!prefill) return;
    setAddress({ ...EMPTY_ADDRESS, line1: prefill.address });
    setInitialGoal(GOALS.indexOf(prefill.scenario as Goal) === -1 ? null : (prefill.scenario as Goal));
    setStep("address");
  }, [prefill]);

  const handleAddressSubmit = () => {
    if (address.line1 && address.city && address.state && address.zip) setStep("wizard");
  };

  const handleWizardComplete = (answers: ConditionSurveyAnswers) => {
    const goal = answers.primary_goal;
    setStep("loading");
    setTimeout(() => {
      if (goal === "sell_vs_rent" || goal === "rent_vs_buy") {
        setResult(computeMockCapitalEvaluation(goal));
      } else {
        const category = answers.kitchen_condition === "never_updated" ? "major_kitchen_remodel" : "minor_kitchen_remodel";
        setResult(computeMockEvaluation(category));
      }
      setStep("dashboard");
    }, 900);
  };

  const sentiment = SENTIMENT_STYLE[VERDICT_SENTIMENT[evaluation.verdict]];

  return (
    <section ref={ref} id="demo" aria-labelledby="demo-title" className="w-full scroll-mt-20 px-5 py-20 sm:px-8 sm:py-28" style={{ backgroundColor: MARKETING_COLORS.ivory }}>
      <div className="mx-auto mb-10 max-w-xl text-center">
        <Eyebrow>Try it now</Eyebrow>
        <h2 id="demo-title" className="mt-5" style={{ fontFamily: MARKETING_FONT.display, fontSize: "clamp(2rem, 1.35rem + 2.6vw, 3.25rem)", lineHeight: 1.08, fontWeight: 600, color: MARKETING_COLORS.ink, textWrap: "balance" }}>
          Get a sample verdict in under a minute.
        </h2>
        <p className="mt-4" style={{ fontFamily: MARKETING_FONT.sans, fontSize: "16px", lineHeight: 1.65, color: MARKETING_COLORS.inkMuted }}>
          Answer two or three questions and see the format. No account needed.
        </p>
        <div className="mt-5 flex justify-center">
          <StatusTag tone="sample">Runs on sample data</StatusTag>
        </div>
      </div>

      <div className="flex flex-col items-center">
        {step === "address" && (
          <form
            aria-labelledby="demo-address-heading"
            onSubmit={(e) => {
              e.preventDefault();
              handleAddressSubmit();
            }}
            className="w-full max-w-md rounded-none border p-6 sm:p-8"
            style={{ backgroundColor: "white", borderColor: MARKETING_COLORS.hairlineOnLight }}
          >
            <h3 id="demo-address-heading" className="mb-1" style={{ fontFamily: MARKETING_FONT.display, fontSize: "24px", fontWeight: 600, color: MARKETING_COLORS.ink }}>
              Let&apos;s take a look at your property
            </h3>
            <p className="text-sm mb-5" style={{ fontFamily: MARKETING_FONT.sans, color: MARKETING_COLORS.inkMuted }}>
              Any US address works. The demo doesn&apos;t look the address up; it shows the format on sample data.
            </p>
            <div className="flex flex-col gap-3 mb-5">
              <label htmlFor="demo-address-line1" className="sr-only">Street address</label>
              <input id="demo-address-line1" name="address-line1" type="text" required autoComplete="address-line1" placeholder="Street address" value={address.line1} onChange={(e) => setAddress({ ...address, line1: e.target.value })} className="w-full min-h-[48px] px-3 rounded-none border text-[16px]" style={{ borderColor: MARKETING_COLORS.inputBorder }} />
              <div className="flex gap-2">
                <label htmlFor="demo-address-city" className="sr-only">City</label>
                <input id="demo-address-city" name="city" type="text" required autoComplete="address-level2" placeholder="City" value={address.city} onChange={(e) => setAddress({ ...address, city: e.target.value })} className="min-w-0 flex-1 min-h-[48px] px-3 rounded-none border text-[16px]" style={{ borderColor: MARKETING_COLORS.inputBorder }} />
                <label htmlFor="demo-address-state" className="sr-only">State</label>
                <input id="demo-address-state" name="state" type="text" required autoComplete="address-level1" placeholder="State" maxLength={2} value={address.state} onChange={(e) => setAddress({ ...address, state: e.target.value.toUpperCase() })} className="w-16 min-h-[48px] px-3 rounded-none border text-[16px]" style={{ borderColor: MARKETING_COLORS.inputBorder }} />
                <label htmlFor="demo-address-zip" className="sr-only">ZIP code</label>
                <input id="demo-address-zip" name="zip" type="text" required inputMode="numeric" autoComplete="postal-code" placeholder="ZIP" value={address.zip} onChange={(e) => setAddress({ ...address, zip: e.target.value })} className="w-24 min-h-[48px] px-3 rounded-none border text-[16px]" style={{ borderColor: MARKETING_COLORS.inputBorder }} />
              </div>
            </div>
            <button type="submit" className="mk-btn min-h-[48px] w-full text-[15px] font-semibold" style={{ fontFamily: MARKETING_FONT.sans, backgroundColor: MARKETING_COLORS.ink, color: MARKETING_COLORS.cardIvory, borderRadius: 2 }}>
              Continue
            </button>
          </form>
        )}

        {step === "wizard" && <ConditionWizard onComplete={handleWizardComplete} initialGoal={initialGoal} />}

        {step === "loading" && (
          <div className="flex flex-col items-center gap-3 py-16">
            <p className="text-xs uppercase tracking-wide" style={{ fontFamily: MARKETING_FONT.mono, color: MARKETING_COLORS.inkMuted }}>
              Running the numbers...
            </p>
          </div>
        )}

        {step === "dashboard" && (
          <div className="w-full max-w-md rounded-none border overflow-hidden" style={{ backgroundColor: "white", borderColor: MARKETING_COLORS.hairlineOnLight }}>
            <div style={{ height: "3px", backgroundColor: sentiment.fg }} />
            <div className="px-5 pt-4 pb-5">
              <div className="mb-3"><StatusTag tone="sample" /></div>
              <h3 className="mb-3" style={{ fontFamily: MARKETING_FONT.display, fontSize: "26px", lineHeight: 1.15, fontWeight: 600, color: MARKETING_COLORS.ink }}>
                {card.verdict_line}
              </h3>
              <div className="rounded-none px-4 py-3 mb-4" style={{ backgroundColor: sentiment.bg }}>
                <span style={{ fontFamily: MARKETING_FONT.mono, fontSize: "15px", color: MARKETING_COLORS.ink }}>{card.number_line}</span>
              </div>
              <p className="text-sm mb-4" style={{ fontFamily: MARKETING_FONT.sans, color: MARKETING_COLORS.ink }}>{card.reason_text}</p>
              <p className="text-sm mb-4" style={{ fontFamily: MARKETING_FONT.sans, color: MARKETING_COLORS.inkMuted }}>Next: {card.next_step}</p>
              <button onClick={() => { setAddress(EMPTY_ADDRESS); setInitialGoal(null); setStep("address"); }} className="text-sm underline" style={{ color: MARKETING_COLORS.inkMuted }}>
                Start over
              </button>
              <div className="mt-4">
                <DisclaimerBanner variant="compact" />
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
});

export default InteractiveDemo;
