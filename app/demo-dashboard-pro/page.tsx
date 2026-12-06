"use client";

import Header from "../../components/marketing/Header";
import Footer from "../../components/marketing/Footer";
import PropertyDashboardGate from "../../components/dashboard/PropertyDashboardGate";
import PlanGate from "../../components/dashboard/PlanGate";
import { COLORS } from "../../lib/design-tokens";

export default function DemoDashboardProPage() {
  return (
    <main style={{ backgroundColor: COLORS.paper, minHeight: "100vh" }} className="flex flex-col items-center">
      <Header alwaysSolid />
      <div style={{ height: "80px" }} />
      <PlanGate condition={(has) => has({ plan: "pro" }) || has({ plan: "max" })} planLabel="Pro">
        <PropertyDashboardGate tier="pro" />
      </PlanGate>
      <Footer />
    </main>
  );
}
