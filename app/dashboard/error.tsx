"use client";

/**
 * app/dashboard/error.tsx
 *
 * Next.js error boundary for the dashboard route: what the user sees if the
 * workspace itself fails to render (a failure inside one section is caught
 * closer in, by SectionErrorBoundary). "Try again" re-renders the route.
 */

import { useEffect } from "react";
import { ErrorState } from "../../components/dashboard/states";
import { COLORS, FONT_FAMILY } from "../../components/dashboard/theme";
import { reportError } from "../../lib/reportError";

interface DashboardErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function DashboardError({ error, reset }: DashboardErrorProps) {
  useEffect(() => reportError(error, "page"), [error]);
  return (
    <main className="ws-root flex flex-col items-center px-5 md:px-10" style={{ backgroundColor: COLORS.canvas, minHeight: "100vh" }}>
      <div className="w-full max-w-2xl pt-32 pb-24">
        <h1 className="mb-6" style={{ fontFamily: FONT_FAMILY.display, fontWeight: 500, fontSize: "2rem", lineHeight: 1.1, color: COLORS.ink }}>
          The workspace could not be displayed.
        </h1>
        <ErrorState message="Something went wrong while opening the property workspace. What you saved is still there." onRetry={reset} />
        <p className="mt-8 text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
          If it keeps happening,{" "}
          <a href="/" className="ws-link" style={{ color: COLORS.ink }}>return to the home page</a>
          {" "}and open the dashboard again.
        </p>
      </div>
    </main>
  );
}
