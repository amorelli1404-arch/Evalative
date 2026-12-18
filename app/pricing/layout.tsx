import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Pricing",
  alternates: { canonical: "/pricing" },
  description: "Start free with no card, try the sample demo, and see what the Pro and Max plans are planned to include.",
};

export default function PricingLayout({ children }: { children: React.ReactNode }) {
  return children;
}
