import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Pricing",
  alternates: { canonical: "/pricing" },
  description: "Free, Pro at $9.99 a month and Max at $19.99 a month. Every plan is free to try, with no account. Nothing is charged today.",
};

export default function PricingLayout({ children }: { children: React.ReactNode }) {
  return children;
}
