import type { Metadata } from "next";
import SampleDashboard from "../../components/dashboard/SampleDashboard";
import WorkspaceFooter from "../../components/dashboard/WorkspaceFooter";
import { COLORS } from "../../components/dashboard/theme";

/**
 * app/demo-dashboard-pro/page.tsx
 *
 * The public sample Pro dashboard. It opens on a sample home, so it is not
 * plan-gated (paid plans aren't on sale; a subscriber's own /dashboard stays
 * gated).
 * The note above it keeps every screenshot honest.
 */

export const metadata: Metadata = {
  title: "Sample Pro dashboard",
  description: "Try the Pro dashboard with a sample home or your own numbers. Market figures are samples.",
  alternates: { canonical: "/demo-dashboard-pro" },
};

export default function DemoDashboardProPage() {
  return (
    <main style={{ backgroundColor: COLORS.canvas, minHeight: "100vh" }} className="flex flex-col items-center">
      <SampleDashboard plan="Pro" />
      <WorkspaceFooter />
    </main>
  );
}
