"use client";

import { MARKETING_COLORS, MARKETING_FONT } from "./tokens";
import Reveal from "./Reveal";

const ITEMS = [
  { title: "Subscription only", body: "You are the only customer — the verdict isn't shaped by what happens next." },
  { title: "No agent referrals, ever", body: "Agents get paid when you sell. We don't, so we have no reason to push a sale." },
  { title: "No lender kickbacks", body: "Lenders get paid when you refinance. That incentive never touches our numbers." },
  { title: "We never sell your contact details", body: "Looking up an address doesn't put you on anyone's call list." },
];

export default function ValueProps() {
  return (
    <section className="w-full" style={{ backgroundColor: MARKETING_COLORS.navy }}>
      <div className="max-w-6xl mx-auto px-6 md:px-10 py-20">
        <Reveal className="max-w-2xl mb-12">
          <span
            className="text-xs uppercase tracking-wide block mb-3"
            style={{ fontFamily: MARKETING_FONT.sans, color: MARKETING_COLORS.gold, letterSpacing: "0.08em", fontWeight: 700 }}
          >
            No commission. No lead-gen.
          </span>
          <h2 style={{ fontFamily: MARKETING_FONT.sans, fontWeight: 800, fontSize: "32px", lineHeight: 1.2, color: "#FFFFFF" }}>
            Standard real estate sites make money when you act. We don&apos;t.
          </h2>
        </Reveal>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-0">
          {ITEMS.map((item, i) => (
            <Reveal
              key={item.title}
              delayMs={i * 100}
              className="py-6 px-6 first:pl-0"
              style={{ borderLeft: i === 0 ? "none" : `1px solid ${MARKETING_COLORS.navyHairline}` }}
            >
              <h3 className="mb-2" style={{ fontFamily: MARKETING_FONT.sans, fontWeight: 700, fontSize: "15px", color: "#FFFFFF" }}>
                {item.title}
              </h3>
              <p className="text-sm leading-relaxed" style={{ fontFamily: MARKETING_FONT.sans, color: "rgba(255,255,255,0.6)" }}>
                {item.body}
              </p>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
