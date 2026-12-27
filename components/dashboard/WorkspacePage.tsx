import type { ReactNode } from "react";
import Footer from "../marketing/Footer";
import Header from "../marketing/Header";
import "./workspace.css";

/**
 * components/dashboard/WorkspacePage.tsx
 *
 * What the workspace pages (/dashboard and the sample) share: the
 * site's header and footer around the workspace. No smooth scrolling, no light
 * at the pointer: a tool.
 */
export default function WorkspacePage({ children }: { children: ReactNode }) {
  return (
    <>
      <a href="#main" className="skip-link sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:bg-white focus:px-4 focus:py-2">
        Skip to content
      </a>
      <Header evening="late" inFlow />
      <main id="main" className="ws-page">
        {children}
      </main>
      <div className="ws-foot">
        <Footer />
      </div>
    </>
  );
}
