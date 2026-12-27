import type { Metadata } from "next";
import SampleDashboard from "../../components/dashboard/SampleDashboard";
import WorkspaceFooter from "../../components/dashboard/WorkspaceFooter";
import { COLORS } from "../../components/dashboard/theme";

/**
 * app/demo-dashboard-max/page.tsx
 *
 * The public sample of the agency dashboard. Its clients, listings and figures are made up, so it is not
 * plan-gated (the paid plan isn't on sale; a subscriber's own /dashboard stays
 * gated, and opens this sample for whoever logs in without a plan).
 * The note above it keeps every screenshot honest.
 */

export const metadata: Metadata = {
  title: "Sample dashboard for real estate agencies",
  description: "See the Evalative dashboard for real estate agents and brokers, with a sample agency, its clients and its listings. Type in your own figures. Market figures are samples.",
  alternates: { canonical: "/demo-dashboard-max" },
};

export default function DemoDashboardMaxPage() {
  return (
    <main style={{ backgroundColor: COLORS.canvas, minHeight: "100vh" }} className="flex flex-col items-center">
      <SampleDashboard />
      <WorkspaceFooter />
    </main>
  );
}
