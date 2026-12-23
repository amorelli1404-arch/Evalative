import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "About",
  alternates: { canonical: "/about" },
  description: "Evalative is an independent second opinion on renovating, selling, renting or buying a home. See what you can use today and what is planned.",
};

export default function AboutLayout({ children }: { children: React.ReactNode }) {
  return children;
}
