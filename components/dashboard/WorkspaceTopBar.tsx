"use client";

/**
 * components/dashboard/WorkspaceTopBar.tsx
 *
 * The bar above the workspace, in the workspace's own look, so the
 * dashboard no longer sits under the ivory marketing header. It carries the
 * same account controls as that header (Clerk's sign-in and user menu) and
 * nothing else changes about how signing in works.
 */

import Link from "next/link";
import type { CSSProperties } from "react";
import { SignedIn, SignedOut, SignInButton, UserButton } from "@clerk/nextjs";
import { COLORS, TYPE } from "./theme";

/** Bar height including its bottom rule. The sticky sidebar and anchors clear it through --ws-header-h. */
export const WORKSPACE_TOP_BAR_HEIGHT_PX = 57;

/** Spread onto the page wrapper so everything under the bar reads the same height. */
export const WORKSPACE_HEADER_VARS = { "--ws-header-h": `${WORKSPACE_TOP_BAR_HEIGHT_PX}px` } as CSSProperties;

const LINK_STYLE: CSSProperties = { ...TYPE.body, color: COLORS.inkMuted };

export default function WorkspaceTopBar() {
  return (
    <header
      className="ws-root no-print w-full sticky top-0 z-[1100] flex items-center justify-between gap-6 px-5 lg:px-6"
      style={{ height: WORKSPACE_TOP_BAR_HEIGHT_PX, backgroundColor: COLORS.canvas, borderBottom: `1px solid ${COLORS.hairline}` }}
    >
      <Link href="/" aria-label="Evalative home" className="inline-flex items-center gap-2.5" style={{ ...TYPE.subTitle, color: COLORS.ink }}>
        <span aria-hidden="true" className="inline-block" style={{ width: 10, height: 10, backgroundColor: COLORS.accent }} />
        Evalative
      </Link>
      <nav aria-label="Account" className="flex items-center gap-5">
        <Link href="/pricing" className="ws-link" style={LINK_STYLE}>Plans</Link>
        <SignedOut>
          <SignInButton mode="modal">
            <button type="button" className="ws-link" style={{ ...TYPE.body, color: COLORS.ink }}>Sign in</button>
          </SignInButton>
        </SignedOut>
        <SignedIn>
          <UserButton afterSignOutUrl="/" />
        </SignedIn>
      </nav>
    </header>
  );
}
