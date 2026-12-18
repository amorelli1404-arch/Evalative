"use client";

import { MARKETING_COLORS, MARKETING_FONT } from "./tokens";
import Reveal from "./Reveal";

interface Row {
  feature: string;
  portals: string;
  evalative: string;
}

const ROWS: Row[] = [
  { feature: "Business model", portals: "Lead-gen — paid by agents & lenders", evalative: "Unbiased — paid only by your subscription" },
  { feature: "Valuation frequency", portals: "Static estimate, rarely refreshed", evalative: "Continuous, monthly updates" },
  { feature: "Recommendation", portals: "“What is it worth?”", evalative: "“Should I renovate, rent, or sell?”" },
  { feature: "Decision tracking", portals: "None — one-time number", evalative: "Tracked over time" },
  { feature: "Local market match", portals: "General listings only", evalative: "Nearby match budget & comp analysis" },
];

export default function ComparisonMatrix() {
  return (
    <section className="w-full" style={{ backgroundColor: MARKETING_COLORS.ivory }}>
      <div className="max-w-6xl mx-auto px-6 md:px-10 py-20 grid lg:grid-cols-2 gap-12 items-start">
        <Reveal>
          <h2 style={{ fontFamily: MARKETING_FONT.sans, fontWeight: 800, fontSize: "32px", lineHeight: 1.15, color: MARKETING_COLORS.ink }}>
            Portal estimates vs. an independent verdict
          </h2>
          <p className="mt-4 max-w-sm" style={{ fontFamily: MARKETING_FONT.sans, fontSize: "15px", color: MARKETING_COLORS.inkMuted }}>
            Listing sites answer a different question than the one you&apos;re actually asking.
          </p>
        </Reveal>

        <Reveal delayMs={120} className="overflow-x-auto">
          <table className="w-full min-w-[480px] border-collapse" style={{ borderSpacing: 0 }}>
            <caption className="sr-only">Feature comparison between portal estimates and Evalative</caption>
            <thead>
              <tr>
                <th scope="col" className="text-left align-bottom pb-3 pr-4">
                  <span className="sr-only">Feature</span>
                </th>
                <th scope="col" className="text-left align-bottom pb-3 px-4 font-normal">
                  <span style={{ fontFamily: MARKETING_FONT.sans, fontSize: "13px", color: MARKETING_COLORS.inkMuted }}>
                    Portal estimates
                    <br />
                    Idealista, Fotocasa
                  </span>
                </th>
                <th scope="col" className="text-left align-bottom pb-3 pl-4 font-normal">
                  <span
                    className="inline-block px-3 py-2"
                    style={{ fontFamily: MARKETING_FONT.sans, fontSize: "13px", fontWeight: 700, backgroundColor: MARKETING_COLORS.gold, color: MARKETING_COLORS.ink, borderRadius: 2 }}
                  >
                    Evalative Pro / Max
                  </span>
                </th>
              </tr>
            </thead>
            <tbody>
              {ROWS.map((row) => (
                <tr key={row.feature} style={{ borderTop: `1px solid ${MARKETING_COLORS.hairlineOnLight}` }}>
                  <th scope="row" className="py-4 pr-4 align-top text-left font-normal">
                    <span style={{ fontFamily: MARKETING_FONT.sans, fontWeight: 700, fontSize: "14px", color: MARKETING_COLORS.ink }}>
                      {row.feature}
                    </span>
                  </th>
                  <td className="py-4 px-4 align-top">
                    <span className="text-sm" style={{ fontFamily: MARKETING_FONT.sans, color: MARKETING_COLORS.inkMuted }}>
                      {row.portals}
                    </span>
                  </td>
                  <td className="py-4 pl-4 align-top">
                    <span className="text-sm font-semibold" style={{ fontFamily: MARKETING_FONT.sans, color: MARKETING_COLORS.ink }}>
                      {row.evalative}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Reveal>
      </div>
    </section>
  );
}
