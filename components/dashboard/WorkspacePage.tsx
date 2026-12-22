import Link from "next/link";
import type { ReactNode } from "react";
import Footer from "../marketing/Footer";
import Header from "../marketing/Header";
import "../marketing/street.css";
import { COLORS, FONT_FAMILY } from "./theme";
import "./workspace.css";

/**
 * components/dashboard/WorkspacePage.tsx
 *
 * What the three workspace pages (/dashboard and the two samples) share: the
 * site's header and footer around the workspace, and the same street of lit
 * houses the other pages end on. No storm, no smooth scrolling: a tool.
 */
export default function WorkspacePage({ children }: { children: ReactNode }) {
  return (
    <>
      <a href="#main" className="sr-only focus-visible:not-sr-only focus-visible:fixed focus-visible:left-4 focus-visible:top-4 focus-visible:z-[60] focus-visible:bg-white focus-visible:px-4 focus-visible:py-2">
        Skip to content
      </a>
      <Header evening="late" inFlow />
      <main id="main" className="ws-page">
        {children}
      </main>
      <div className="ws-foot">
        <div className="chapter-street" aria-hidden="true">
          <span className="chapter-street__far" />
          <span className="chapter-street__near" />
          <span className="chapter-street__lit" />
        </div>
        <Footer />
      </div>
    </>
  );
}

const OTHER = { Pro: "Max", Max: "Pro" } as const;

/** Keeps every screenshot honest: first line of both sample dashboards. */
export function SampleNote({ plan }: { plan: keyof typeof OTHER }) {
  return (
    <div className="ws-root" style={{ borderBottom: `1px solid ${COLORS.hairline}` }}>
      <div className="ws-wrap flex items-center justify-between gap-x-6">
        <p role="note" className="py-2.5 text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink }}>
          <strong style={{ fontWeight: 600, color: COLORS.gold }}>Sample dashboard.</strong> All figures are sample data.
        </p>
        <Link href={`/demo-dashboard-${OTHER[plan].toLowerCase()}`} className="ws-link shrink-0 text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink }}>
          <span className="sr-only sm:not-sr-only">See the </span>
          {OTHER[plan]} sample
        </Link>
      </div>
    </div>
  );
}
