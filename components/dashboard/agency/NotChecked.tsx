"use client";

/**
 * components/dashboard/agency/NotChecked.tsx
 *
 * Active listings whose local typical days on market could not be read. That
 * is not the same as there being no figure, so it is said apart from those.
 */

import { RetryButton } from "../AccountNotice";
import { COLORS, TYPE } from "../theme";

export default function NotChecked({ titles, onRetry, className = "" }: { titles: readonly string[]; onRetry: () => Promise<unknown>; className?: string }) {
  if (titles.length === 0) return null;
  return (
    <div role="status" className={`flex flex-wrap items-center gap-x-4 gap-y-2 ${className}`}>
      <p className="min-w-0" style={{ ...TYPE.body, color: COLORS.ink }}>The local typical days on market could not be checked for {titles.join("; ")}.</p>
      <span className="no-print"><RetryButton onRetry={onRetry} /></span>
    </div>
  );
}
