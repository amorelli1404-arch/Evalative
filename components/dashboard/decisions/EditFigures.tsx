"use client";

/**
 * components/dashboard/decisions/EditFigures.tsx
 *
 * The form behind an answer, opened with one button. It stays in the page
 * while it is closed, so nothing typed is lost, and it is printed open: a
 * report without the figures behind it says too little.
 */

import { useEffect, useRef, type ReactNode } from "react";
import FigureMark from "../FigureMark";
import { COLORS, TYPE } from "../theme";
import { useIsSampleHome } from "../workspace/useOpenProperty";

interface EditFiguresProps {
  /** What the button says. */
  label?: string;
  /** The home still holds figures nobody entered, or there is no answer without them: the form opens by itself, and is never closed by it. */
  isNeeded?: boolean;
  /** 4 inside an answer, 3 right under the title of the page. */
  headingLevel?: 3 | 4;
  children: ReactNode;
}

export default function EditFigures({ label = "Edit figures", isNeeded = false, headingLevel = 4, children }: EditFiguresProps) {
  const isSampleHome = useIsSampleHome();
  const Heading = `h${headingLevel}` as const;
  const ref = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    if (isNeeded && ref.current) ref.current.open = true;
  }, [isNeeded]);
  return (
    <div data-guide="figures">
      <details ref={ref} data-print-open data-guide-open className="ws-disclosure ws-edit">
        <summary className="ws-edit-button no-print inline-flex min-h-[44px] cursor-pointer select-none list-none items-center gap-2.5 px-5">
          {label}
          <svg aria-hidden="true" className="ws-edit-mark" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="m6 9 6 6 6-6" /></svg>
        </summary>
        <div className="pt-4">
          <Heading style={{ ...TYPE.body, fontWeight: 600, color: COLORS.ink }}>{isSampleHome ? "The figures" : "Your figures"}</Heading>
          <p className="mb-4 mt-0.5" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>
            {isSampleHome ? <><FigureMark kind="sample" /> until you type your own. </> : null}
            The answer is worked out again as you type. A figure you change is marked.
          </p>
          {children}
        </div>
      </details>
    </div>
  );
}
