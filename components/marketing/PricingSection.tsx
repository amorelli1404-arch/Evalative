"use client";

import { PricingTable } from "@clerk/nextjs";
import { MARKETING_COLORS, MARKETING_FONT } from "./tokens";
import Reveal from "./Reveal";

export default function PricingSection() {
  return (
    <section id="pricing" className="w-full" style={{ backgroundColor: MARKETING_COLORS.ivory }}>
      <div className="w-full max-w-5xl mx-auto px-6 md:px-10 py-20">
        <Reveal className="mb-10 max-w-lg">
          <h2 style={{ fontFamily: MARKETING_FONT.sans, fontWeight: 800, fontSize: "32px", color: MARKETING_COLORS.ink }}>
            Free, Pro and Max
          </h2>
          <p className="mt-3 text-sm leading-relaxed" style={{ fontFamily: MARKETING_FONT.sans, color: MARKETING_COLORS.inkMuted }}>
            Start free. Lock in founding member pricing for as long as you stay subscribed.
          </p>
        </Reveal>

        <div style={{ borderTop: `1px solid ${MARKETING_COLORS.hairlineOnLight}` }}>
          <PricingTable
            newSubscriptionRedirectUrl="/dashboard"
            appearance={{
              variables: {
                colorPrimary: MARKETING_COLORS.navy,
                colorPrimaryForeground: MARKETING_COLORS.cardIvory,
                colorText: MARKETING_COLORS.ink,
                colorTextSecondary: MARKETING_COLORS.inkMuted,
                colorBackground: MARKETING_COLORS.ivory,
                colorBorder: MARKETING_COLORS.hairlineOnLight,
                fontFamily: MARKETING_FONT.sans,
                borderRadius: "2px",
                spacingUnit: "0.75rem",
              },
              elements: {
                pricingTable: {
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                  gap: "0px",
                  alignItems: "stretch",
                },
                pricingTableCard: {
                  backgroundColor: "transparent",
                  border: "none",
                  borderLeft: `1px solid ${MARKETING_COLORS.hairlineOnLight}`,
                  borderRadius: "0px",
                  boxShadow: "none",
                  height: "100%",
                },
                // Clerk tags each card with its plan slug -- the reference
                // marks the "founding member" tier with a solid tan fill,
                // not a border or shadow.
                pricingTableCard__pro: {
                  backgroundColor: MARKETING_COLORS.gold,
                  backgroundImage: "none",
                },
                pricingTableCardHeader: {
                  backgroundColor: "transparent",
                  borderBottom: "none",
                  padding: "24px 24px 16px",
                },
                pricingTableCardTitle: {
                  fontFamily: MARKETING_FONT.sans,
                  fontWeight: 700,
                  fontSize: "17px",
                  color: MARKETING_COLORS.ink,
                },
                pricingTableCardDescription: {
                  fontFamily: MARKETING_FONT.sans,
                  fontSize: "13px",
                  lineHeight: 1.5,
                  color: MARKETING_COLORS.inkMuted,
                },
                pricingTableCardFee: {
                  fontFamily: MARKETING_FONT.sans,
                  fontWeight: 800,
                  fontSize: "28px",
                  color: MARKETING_COLORS.ink,
                },
                pricingTableCardFeePeriod: {
                  fontFamily: MARKETING_FONT.sans,
                  fontSize: "12px",
                  color: MARKETING_COLORS.inkMuted,
                },
                pricingTableCardFeePeriodNotice: {
                  fontFamily: MARKETING_FONT.sans,
                  fontSize: "12px",
                  color: MARKETING_COLORS.indigo,
                },
                pricingTableCardBody: {
                  backgroundColor: "transparent",
                },
                pricingTableCardFeatures: {
                  backgroundColor: "transparent",
                  padding: "16px 24px 24px",
                  borderTop: `1px solid ${MARKETING_COLORS.hairlineOnLight}`,
                },
                pricingTableCardFeeContainer: {
                  backgroundColor: "transparent",
                },
                pricingTableCardFeaturesList: {
                  rowGap: "9px",
                },
                pricingTableCardFeaturesListItem: {
                  fontFamily: MARKETING_FONT.sans,
                  fontSize: "13px",
                  lineHeight: 1.5,
                  color: MARKETING_COLORS.ink,
                },
                pricingTableCardFooter: {
                  backgroundColor: "transparent",
                  borderTop: "none",
                  padding: "0 24px 24px",
                },
                pricingTableCardFooterButton: {
                  fontFamily: MARKETING_FONT.sans,
                  fontWeight: 600,
                  fontSize: "13px",
                  borderRadius: "2px",
                  boxShadow: "none",
                  padding: "10px",
                },
                pricingTableCardFooterNotice: {
                  fontFamily: MARKETING_FONT.sans,
                  fontSize: "12px",
                  color: MARKETING_COLORS.inkMuted,
                },
              },
            }}
          />
        </div>
      </div>
    </section>
  );
}
