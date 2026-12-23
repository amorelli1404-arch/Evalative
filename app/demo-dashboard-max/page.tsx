import type { Metadata } from "next";
import SampleDashboard from "../../components/dashboard/SampleDashboard";
import WorkspaceFooter from "../../components/dashboard/WorkspaceFooter";
import { COLORS } from "../../components/dashboard/theme";

/**
 * app/demo-dashboard-max/page.tsx
 *
 * The public sample Max dashboard. It opens on a sample home, so it is not
 * plan-gated (paid plans aren't on sale; a subscriber's own /dashboard stays
 * gated, and opens this sample for whoever logs in without a plan).
 * The note above it keeps every screenshot honest.
 */

export const metadata: Metadata = {
  title: "Sample Max dashboard",
  description: "Try the Max dashboard with a sample home or your own numbers. Market figures are samples.",
  alternates: { canonical: "/demo-dashboard-max" },
};

export default function DemoDashboardMaxPage() {
  return (
    <main style={{ backgroundColor: COLORS.canvas, minHeight: "100vh" }} className="flex flex-col items-center">
      <SampleDashboard plan="Max" />
      <WorkspaceFooter />
    </main>
  );
}
