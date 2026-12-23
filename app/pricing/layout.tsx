import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Pricing",
  alternates: { canonical: "/pricing" },
  description: "Free, Pro at $9.99 a month and Max at $19.99 a month. Look around for free today, with no account. Pro and Max aren't on sale yet.",
};

export default function PricingLayout({ children }: { children: React.ReactNode }) {
  return children;
}
