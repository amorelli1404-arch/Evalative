"use client";

import Link from "next/link";
import { Protect } from "@clerk/nextjs";
import "../marketing/evening.css";
import { FONT_FAMILY, SHEET } from "./theme";
import "./workspace.css";

/**
 * components/dashboard/PlanGate.tsx
 *
 * Gates the real /dashboard by Clerk plan. Paid plans are not on sale yet,
 * so the fallback says so plainly and points to the public sample
 * dashboards (/demo-dashboard-pro, /demo-dashboard-max are not gated).
 * The message lies on the same sheet of paper as the assessment does.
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
  return (
    <Protect
      condition={condition}
      fallback={
        <div className="ws-root ws-gate ws-wrap">
          <div className="paper ws-sheet">
            <h1>{planLabel} plan required</h1>
            <p className="ws-sheet__text">
              Paid plans aren&apos;t on sale yet. You can explore the sample dashboards in the meantime.
            </p>
            <hr className="groove" />
            <div className="flex flex-wrap items-center gap-x-7 gap-y-3">
              <Link
                href="/demo-dashboard-pro"
                className="inline-flex min-h-[48px] items-center rounded-full px-6 text-[15px] font-semibold"
                style={{ fontFamily: FONT_FAMILY.body, backgroundColor: SHEET.ink, color: "#FBF5E9" }}
              >
                Explore the sample dashboards
              </Link>
              <Link href="/#pricing" className="ws-link inline-flex min-h-[44px] items-center text-[15px] font-semibold" style={{ fontFamily: FONT_FAMILY.body, color: SHEET.ink }}>
                See plans
              </Link>
            </div>
          </div>
        </div>
      }
    >
      {children}
    </Protect>
  );
}
