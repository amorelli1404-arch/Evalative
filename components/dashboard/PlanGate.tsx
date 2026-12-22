"use client";

import Link from "next/link";
import { Protect, SignInButton, SignedIn, SignedOut } from "@clerk/nextjs";
import WorkspaceTopBar from "./WorkspaceTopBar";
import { COLORS, FONT_FAMILY } from "./theme";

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
      fallback={<>
        <WorkspaceTopBar />
        <div className="ws-root w-full max-w-xl mx-auto px-6 py-24 text-center">
          <SignedOut>
            <h1 className="text-2xl mb-3" style={{ fontFamily: FONT_FAMILY.display, fontWeight: 600, letterSpacing: "-0.02em", color: COLORS.ink }}>
              Log in to open your dashboard
            </h1>
            <p className="text-sm mb-6" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
              You are not signed in on this device.
            </p>
            <SignInButton mode="modal">
              <button type="button" className="ws-primary px-6 py-3 text-sm font-medium" style={{ fontFamily: FONT_FAMILY.body, backgroundColor: COLORS.accent, color: COLORS.canvas }}>
                Log in
              </button>
            </SignInButton>
          </SignedOut>
          <SignedIn>
          <h1 className="text-2xl mb-3" style={{ fontFamily: FONT_FAMILY.display, fontWeight: 600, letterSpacing: "-0.02em", color: COLORS.ink }}>
            {planLabel} plan required
          </h1>
          <p className="text-sm mb-6" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
            Subscribe to unlock this dashboard.
          </p>
          <Link
            href="/pricing"
            className="ws-primary inline-block px-6 py-3 text-sm font-medium"
            style={{ fontFamily: FONT_FAMILY.body, backgroundColor: COLORS.accent, color: COLORS.canvas }}
          >
            View plans
          </Link>
          </SignedIn>
        </div>
      </>}
    >
      {children}
    </Protect>
  );
}
