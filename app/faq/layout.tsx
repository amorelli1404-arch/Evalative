import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "FAQ",
  alternates: { canonical: "/faq" },
  description: "Straight answers about Evalative: what you can use today, what is planned, where the figures come from, what the plans cost and how we make money.",
};

export default function FaqLayout({ children }: { children: React.ReactNode }) {
  return children;
}
