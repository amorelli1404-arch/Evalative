import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "About",
  alternates: { canonical: "/about" },
  description: "Evalative is an independent second opinion on renovating, selling, renting or buying a home. We take no commissions and no referral fees.",
};

export default function AboutLayout({ children }: { children: React.ReactNode }) {
  return children;
}
