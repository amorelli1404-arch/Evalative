import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Common questions",
  alternates: { canonical: "/faq" },
  description: "Answers about Evalative: what it does, where the numbers come from, what the plans cost and how we make money.",
};

export default function FaqLayout({ children }: { children: React.ReactNode }) {
  return children;
}
