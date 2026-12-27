import type { Metadata } from "next";
import { REPORT_PRICE } from "../../lib/offers";

export const metadata: Metadata = {
  title: "Pricing",
  alternates: { canonical: "/pricing" },
  description: `Free, and Evalative Max at $19.99 a month, free to try. A one-time report for one home is ${REPORT_PRICE}, and real estate professionals get custom pricing.`,
};

export default function PricingLayout({ children }: { children: React.ReactNode }) {
  return children;
}
