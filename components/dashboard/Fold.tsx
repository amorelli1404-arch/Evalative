"use client";

/**
 * components/dashboard/Fold.tsx
 *
 * A whole part of a view behind one row that says what is in it: the detail,
 * the second table, the tool only some readers need. What was typed inside
 * stays while it is shut, it prints open, and a link to it opens it
 * (openFoldsAt).
 */

import type { ReactNode } from "react";
import { COLORS, TYPE } from "./theme";
import { Icon } from "./workspace/icons";

interface FoldProps {
  /** Where links to this part lead. */
  id?: string;
  title: string;
  /** What is inside, in a few words. */
  detail: string;
  /** After the title: the plan it belongs to. */
  badge?: ReactNode;
  headingLevel?: 2 | 3;
  /** While the part waits for something from the reader. Otherwise it stays as they left it. */
  isOpen?: boolean;
  className?: string;
  children: ReactNode;
}

export default function Fold({ id, title, detail, badge, headingLevel = 2, isOpen = false, className = "", children }: FoldProps) {
  const Heading = `h${headingLevel}` as const;
  return (
    <details id={id} open={isOpen || undefined} data-print-open className={`ws-disclosure ws-fold ws-anchor ${className}`}>
      <summary className="ws-fold-head cursor-pointer list-none select-none">
        <span className="min-w-0">
          <span className="flex flex-wrap items-center gap-x-2.5">
            <Heading style={{ ...TYPE.body, lineHeight: 1.4, fontWeight: 600, color: COLORS.ink }}>{title}</Heading>
            {badge}
          </span>
          <span className="block" style={{ ...TYPE.body, lineHeight: 1.4, color: COLORS.inkMuted }}>{detail}</span>
        </span>
        <span aria-hidden="true" className="ws-fold-mark no-print"><Icon name="chevron" size={16} /></span>
      </summary>
      <div className="ws-fold-body">{children}</div>
    </details>
  );
}

/** Opens a fold without letting it slide: whoever scrolls to it needs its height now. */
function openAtOnce(fold: HTMLDetailsElement): void {
  if (fold.open) return;
  fold.dataset.instant = "";
  fold.open = true;
  requestAnimationFrame(() => requestAnimationFrame(() => delete fold.dataset.instant));
}

/** Opens a part that is folded away, and every fold it lies in, before it is scrolled to. */
export function openFoldsAt(part: HTMLElement): void {
  for (let fold = part.closest("details"); fold; fold = fold.parentElement?.closest("details") ?? null) openAtOnce(fold);
}
