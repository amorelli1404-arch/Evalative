import type { Metadata } from "next";
import ErrorListeners from "../../components/dashboard/ErrorListeners";

export const metadata: Metadata = {
  title: "Dashboard",
  description: "Your Evalative deep-dive dashboard.",
};

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <ErrorListeners />
      {children}
    </>
  );
}
