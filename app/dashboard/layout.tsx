import type { Metadata } from "next";
import ErrorListeners from "../../components/dashboard/ErrorListeners";

export const metadata: Metadata = {
  title: "Dashboard",
  description: "Your agency's clients, listings and valuations.",
};

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <ErrorListeners />
      {children}
    </>
  );
}
