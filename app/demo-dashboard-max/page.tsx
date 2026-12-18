import type { Metadata } from "next";
import Link from "next/link";
import Header from "../../components/marketing/Header";
import Footer from "../../components/marketing/Footer";
import PremiumDashboard from "../../components/dashboard/PremiumDashboard";
import { COLORS, FONT_FAMILY } from "../../components/dashboard/theme";

/**
 * app/demo-dashboard-max/page.tsx
 *
 * The public sample Max dashboard. It only shows sample data, so it is not
 * plan-gated (paid plans aren't on sale; the real /dashboard stays gated).
 * The banner keeps every screenshot honest.
 */

export const metadata: Metadata = {
  title: "Sample Max dashboard",
  description: "Explore the Max dashboard on a fixed sample home. All figures are sample data.",
  alternates: { canonical: "/demo-dashboard-max" },
};

export default function DemoDashboardMaxPage() {
  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:bg-white focus:px-4 focus:py-2">
        Skip to content
      </a>
      <Header />
      <main id="main" className="flex w-full flex-col items-center" style={{ backgroundColor: COLORS.canvas, minHeight: "100vh" }}>
        <div className="ws-root w-full" style={{ minHeight: 0, borderBottom: `1px solid ${COLORS.hairline}`, backgroundColor: COLORS.raised }}>
          <div className="mx-auto flex max-w-[1240px] flex-wrap items-center justify-between gap-x-6 gap-y-1 px-5 py-2 md:px-10">
            <p role="note" className="inline-flex items-center gap-2 py-2 text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink }}>
              <span aria-hidden="true" className="inline-block shrink-0 rounded-full" style={{ width: 6, height: 6, backgroundColor: COLORS.gold }} />
              <span>
                <strong style={{ fontWeight: 600 }}>Sample dashboard</strong> · all figures are sample data
              </span>
            </p>
            <Link href="/demo-dashboard-pro" className="ws-link inline-flex min-h-[44px] items-center text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
              See the Pro sample
            </Link>
          </div>
        </div>
        <PremiumDashboard tier="max" />
      </main>
      <Footer />
    </>
  );
}
