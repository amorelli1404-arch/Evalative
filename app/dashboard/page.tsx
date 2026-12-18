"use client";

import { Protect } from "@clerk/nextjs";
import Header from "../../components/marketing/Header";
import Footer from "../../components/marketing/Footer";
import PremiumDashboard from "../../components/dashboard/PremiumDashboard";
import PlanGate from "../../components/dashboard/PlanGate";
import { COLORS } from "../../components/dashboard/theme";

/**
 * app/dashboard/page.tsx
 *
 * The one place subscribers are sent: the header's Dashboard link and the
 * post-checkout redirect both land here. Max subscribers get the Max
 * dashboard, Pro subscribers the Pro one, and everyone else is pointed at
 * the pricing page.
 */
export default function DashboardPage() {
  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:bg-white focus:px-4 focus:py-2">
        Skip to content
      </a>
      <Header />
      <main id="main" style={{ backgroundColor: COLORS.canvas, minHeight: "100vh" }} className="flex w-full flex-col items-center">
        <Protect
          condition={(has) => has({ plan: "max" })}
          fallback={
            <PlanGate condition={(has) => has({ plan: "pro" })} planLabel="Pro">
              <PremiumDashboard tier="pro" />
            </PlanGate>
          }
        >
          <PremiumDashboard tier="max" />
        </Protect>
      </main>
      <Footer />
    </>
  );
}
