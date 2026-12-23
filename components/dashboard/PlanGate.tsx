"use client";

import type { ReactNode } from "react";
import { Protect, SignInButton, SignedIn, SignedOut } from "@clerk/nextjs";
import WorkspaceTopBar from "./WorkspaceTopBar";
import { COLORS, FONT_FAMILY } from "./theme";

interface PlanGateProps {
  condition: (has: (check: { plan: string }) => boolean) => boolean;
  /** For somebody who is logged in without the plan. It must hold nothing that a plan pays for. */
  sample: ReactNode;
  children: ReactNode;
}

/** With the plan: `children`. Logged in without it: `sample`. Otherwise the way to log in. */
export default function PlanGate({ condition, sample, children }: PlanGateProps) {
  return (
    <Protect
      condition={condition}
      fallback={<>
        <SignedOut>
          <WorkspaceTopBar />
          <div className="ws-root w-full max-w-xl mx-auto px-6 py-24 text-center">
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
          </div>
        </SignedOut>
        <SignedIn>{sample}</SignedIn>
      </>}
    >
      {children}
    </Protect>
  );
}
