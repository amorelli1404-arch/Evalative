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
import { UPDATES_ANCHOR } from "./UpdatesPanel";
import { useNotificationsSource } from "./usePropertyData";

/** Bar height including its bottom rule. The sticky sidebar and anchors clear it through --ws-header-h. */
export const WORKSPACE_TOP_BAR_HEIGHT_PX = 57;

/** Spread onto the page wrapper so everything under the bar reads the same height. */
export const WORKSPACE_HEADER_VARS = { "--ws-header-h": `${WORKSPACE_TOP_BAR_HEIGHT_PX}px` } as CSSProperties;

const LINK_STYLE: CSSProperties = { ...TYPE.body, color: COLORS.inkMuted };

/**
 * Opens the dashboard home at its updates list. On a workspace page it
 * switches view in place (the shell follows the address on popstate);
 * anywhere else it loads the dashboard.
 */
function openUpdates() {
  const onWorkspace = document.getElementById("workspace-content") !== null;
  if (!onWorkspace) {
    window.location.assign(`/dashboard?view=home#${UPDATES_ANCHOR}`);
    return;
  }
  const url = new URL(window.location.href);
  url.searchParams.set("view", "home");
  url.hash = UPDATES_ANCHOR;
  window.history.pushState(null, "", url);
  window.dispatchEvent(new PopStateEvent("popstate"));
  let tries = 0;
  const scroll = () => {
    const target = document.getElementById(UPDATES_ANCHOR);
    if (target) target.scrollIntoView({ block: "start" });
    else if (tries++ < 30) window.requestAnimationFrame(scroll);
  };
  window.requestAnimationFrame(scroll);
}

/** A bell with the unread count. Hidden when the updates cannot be read, so it never promises a list that is not there. */
function UpdatesBell() {
  const updates = useNotificationsSource({ limit: 20 });
  if (updates.source !== "live") return null;
  const unread = updates.data?.unread_count ?? 0;
  return (
    <button
      type="button"
      onClick={openUpdates}
      aria-label={unread > 0 ? `Updates, ${unread} new` : "Updates, none new"}
      className="ws-link relative inline-flex items-center justify-center"
      style={{ width: 32, height: 32, color: unread > 0 ? COLORS.ink : COLORS.inkMuted }}
    >
      <svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
        <path d="M6 9.5a6 6 0 0 1 12 0c0 5 2 6.5 2 6.5H4s2-1.5 2-6.5" />
        <path d="M10 19.5a2 2 0 0 0 4 0" />
      </svg>
      {unread > 0 && (
        <span
          aria-hidden="true"
          className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 inline-flex items-center justify-center text-[10px] font-semibold tabular-nums"
          style={{ backgroundColor: COLORS.accent, color: COLORS.canvas, borderRadius: 8 }}
        >
          {unread > 9 ? "9+" : unread}
        </span>
      )}
    </button>
  );
}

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
          <UpdatesBell />
          <UserButton afterSignOutUrl="/" />
        </SignedIn>
      </nav>
    </header>
  );
}
