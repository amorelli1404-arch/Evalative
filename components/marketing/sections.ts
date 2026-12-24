// components/marketing/sections.ts
//
// The parts of the homepage that the assistant's walk stops at. The ids are
// addresses (/#pricing) that other pages and old links use: do not rename them.

export interface HomeStop {
  id: string;
  name: string;
  about: string;
}

export const HOME_STOPS: readonly HomeStop[] = [
  { id: "demo", name: "A sample comparison", about: "Pick one of four questions and see the answer for our sample home, with the figures behind it." },
  { id: "dashboard", name: "The dashboard", about: "This is the tool itself. It opens without an account, and you can type in your own numbers." },
  { id: "tools", name: "Tools", about: "Four comparisons: buy or rent, sell or rent out, renovate or sell, and refinance or keep your mortgage." },
  { id: "how-it-works", name: "How it works", about: "Choose a home, check the figures, and compare the results." },
  { id: "trust", name: "How we calculate", about: "One comparison worked out line by line, and what an estimate can't tell you. We take no commissions or referral fees." },
  { id: "pricing", name: "Pricing", about: "Free, Pro and Max, a one-time report, and pricing for professionals. Nothing is charged today." },
  { id: "faq", name: "Questions", about: "The questions people ask most. For anything else, press the speech bubble." },
];

export function goToSection(id: string): void {
  const section = document.getElementById(id);
  if (!section) return;
  const isStill = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (section instanceof HTMLDetailsElement) section.open = true;
  section.scrollIntoView({ behavior: isStill ? "auto" : "smooth", block: "start" });
}
