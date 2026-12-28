"use client";

/**
 * components/dashboard/presentation/PresentationSummary.tsx
 *
 * Page one of a presentation made from a valuation: the value range, the
 * price the agent recommends, how strong the evidence is and the main reason
 * for it, then the three prices drawn beside the range. Every figure in the
 * picture is also written out, so it reads the same without it.
 */

import type { ReactNode } from "react";
import { linearScale, paddedDomain } from "../../../lib/chartScale";
import { countOf, money, type PresentationSummary as Summary } from "../../../lib/listingPresentation";
import own from "./presentation.module.css";

/** Room beside the outermost mark, as a share of the whole width. */
const PAD = 0.1;
const at = (percent: number): string => `${percent.toFixed(2)}%`;

function Answer({ label, value, isMain = false, children }: { label: string; value: string; isMain?: boolean; children: ReactNode }) {
  return (
    <div className={isMain ? `${own.answer} ${own.main}` : own.answer}>
      <h3>{label}</h3>
      <p className={own.value}>{value}</p>
      <p>{children}</p>
    </div>
  );
}

function PricePicture({ low, midpoint, high, prices }: Summary) {
  const scale = linearScale(paddedDomain([low, high, ...prices.map(({ price }) => price)], PAD), [0, 100]);
  const band = { left: at(scale(low)), width: at(scale(high) - scale(low)) };
  return (
    <figure className={own.picture} aria-label="The three list prices beside the estimated value range">
      <ul className={own.key}>
        <li><span aria-hidden="true" className={own.keyBand} />Value range, {money(low)} to {money(high)}</li>
        <li><span aria-hidden="true" className={own.keyLine} />Midpoint, {money(midpoint)}</li>
        <li><span aria-hidden="true" className={own.keyDot} />List price</li>
      </ul>
      <ul>
        {prices.map(({ label, price, isRecommended }) => (
          <li key={label} className={own.priceRow}>
            <span className={isRecommended ? own.recommended : undefined}>
              {label}, <strong>{money(price)}</strong>{isRecommended && <span className={own.recommendedWord}>Recommended</span>}
            </span>
            <span aria-hidden="true" className={own.track}>
              <span className={own.band} style={band} />
              <span className={own.midpoint} style={{ left: at(scale(midpoint)) }} />
              <span className={isRecommended ? `${own.dot} ${own.dotOn}` : own.dot} style={{ left: at(scale(price)) }} />
            </span>
          </li>
        ))}
      </ul>
    </figure>
  );
}

export default function PresentationSummary({ summary }: { summary: Summary }) {
  const { low, midpoint, high, saleCount, prices, recommendedPlace, evidence, evidenceReason } = summary;
  const recommended = prices.find(({ isRecommended }) => isRecommended);
  return (
    <section className={own.summary} aria-label="The valuation in short">
      <div className={own.answers}>
        <Answer label="Estimated value range" value={`${money(low)} to ${money(high)}`} isMain>
          From {countOf(saleCount, "comparable home", "comparable homes")} that sold. The midpoint is {money(midpoint)}.
        </Answer>
        <Answer label="Recommended list price" value={recommended === undefined ? "To be decided" : money(recommended.price)} isMain>
          {recommended === undefined ? "Your agent will go through the three prices below with you." : `Chosen by your agent. ${recommendedPlace}.`}
        </Answer>
        <Answer label="How strong the evidence is" value={evidence}>
          <strong>Main reason:</strong> {evidenceReason}
        </Answer>
      </div>
      {prices.length > 0 && <PricePicture {...summary} />}
      <p className={own.explained}>The range runs from the lowest to the highest price of the homes that sold, after each was adjusted for how it differs from yours. Half of those adjusted prices are above the midpoint and half below.</p>
    </section>
  );
}
