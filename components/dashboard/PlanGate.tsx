"use client";

import Link from "next/link";
import { Protect } from "@clerk/nextjs";
import { COLORS, FONT_FAMILY } from "./theme";

/**
 * components/dashboard/PlanGate.tsx
 *
 * Gates the real /dashboard by Clerk plan. Paid plans are not on sale yet,
 * so the fallback says so plainly and points to the public sample
 * dashboards (/demo-dashboard-pro, /demo-dashboard-max are not gated).
 * Rendered on the graphite dashboard canvas, so it uses the dashboard theme.
 */
export default function PlanGate({
  condition,
  planLabel,
  children,
}: {
  condition: (has: (check: { plan: string }) => boolean) => boolean;
  planLabel: string;
  children: React.ReactNode;
}) {
  const buttonBase =
    "inline-flex min-h-[48px] items-center justify-center px-6 text-[15px] font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[3px]";
  return (
    <Protect
      condition={condition}
      fallback={
        <div className="w-full max-w-xl mx-auto px-6 py-24 text-center">
          <h1 className="text-2xl mb-3" style={{ fontFamily: FONT_FAMILY.display, fontWeight: 600, color: COLORS.ink }}>
            {planLabel} plan required
          </h1>
          <p className="text-base leading-relaxed mb-8" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
            Paid plans aren&apos;t on sale yet. You can explore the sample dashboards in the meantime.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/demo-dashboard-pro"
              className={buttonBase}
              style={{ fontFamily: FONT_FAMILY.body, backgroundColor: COLORS.ink, color: COLORS.canvas, borderRadius: 2, outlineColor: COLORS.gold }}
            >
              Explore the sample dashboards
            </Link>
            <Link
              href="/#pricing"
              className={buttonBase}
              style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink, border: `1px solid ${COLORS.lineStrong}`, borderRadius: 2, outlineColor: COLORS.gold }}
            >
              See plans
            </Link>
          </div>
        </div>
      }
    >
      {children}
    </Protect>
  );
}
