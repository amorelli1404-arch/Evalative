import type { Metadata } from "next";
import { REPORT_PRICE } from "../../lib/offers";

export const metadata: Metadata = {
  title: "Pricing",
  alternates: { canonical: "/pricing" },
  description: `Free, Pro at $9.99 a month and Max at $19.99 a month, all free to try. A one-time report is ${REPORT_PRICE}, and real estate professionals get custom pricing.`,
};

export default function PricingLayout({ children }: { children: React.ReactNode }) {
  return children;
}
