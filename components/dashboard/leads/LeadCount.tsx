"use client";

import { COLORS, TYPE } from "../theme";
import { useLeadCount } from "./useLeadDesk";

export const leadCountText = (count: number): string => (count === 1 ? "1 lead waiting" : `${count} leads waiting`);

/** The number of leads that wait for the reader, beside the name of the page. Nothing while there are none. */
export default function LeadCount({ className = "" }: { className?: string }) {
  const count = useLeadCount();
  if (count === 0) return null;
  return (
    <span className={`inline-flex shrink-0 items-center justify-center px-1.5 tabular-nums ${className}`} style={{ ...TYPE.figure, minWidth: 20, height: 20, fontSize: 14, fontWeight: 600, lineHeight: 1, borderRadius: 10, backgroundColor: COLORS.accent, color: COLORS.canvas }}>
      <span aria-hidden="true">{count}</span>
      <span className="sr-only">, {leadCountText(count)}</span>
    </span>
  );
}
