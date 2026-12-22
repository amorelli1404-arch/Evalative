"use client";

/**
 * components/dashboard/ReportPreview.tsx
 *
 * The property report on screen: page one or the whole document, as it
 * stands now or as a saved copy. It is the same paper that prints.
 */

import { useEffect, useRef, useState } from "react";
import { prefersReducedMotion, scrollBehaviorFor } from "../../lib/motion";
import { formatGeneratedOn } from "../../lib/reportDocument";
import type { SavedPropertyReport } from "../../lib/reportVersions";
import ReportPaper, { type ReportPaperProps } from "./ReportPaper";
import SlidingTabs from "./SlidingTabs";
import { Notice, SecondaryButton } from "./cards";
import styles from "./reportStudio.module.css";
import { COLORS, SHADOW, TYPE } from "./theme";

type Extent = "page-one" | "full";
const EXTENTS: { key: Extent; label: string }[] = [
  { key: "page-one", label: "Page one" },
  { key: "full", label: "Full report" },
];

interface ReportPreviewProps {
  paper: ReportPaperProps;
  /** The saved copy on screen, or null for the report as it stands. */
  viewed: SavedPropertyReport | null;
  onCloseVersion: () => void;
}

export default function ReportPreview({ paper, viewed, onCloseVersion }: ReportPreviewProps) {
  const [extent, setExtent] = useState<Extent>("page-one");
  const topRef = useRef<HTMLElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const viewedVersion = viewed?.version ?? null;

  // A copy opens from a list beside or below the report, so the reader is brought to it.
  useEffect(() => {
    if (viewedVersion === null) return;
    headingRef.current?.focus({ preventScroll: true });
    topRef.current?.scrollIntoView({ behavior: scrollBehaviorFor(prefersReducedMotion()), block: "start" });
  }, [viewedVersion]);

  return (
    <section ref={topRef} id="report-preview" aria-labelledby="report-preview-title" className={`ws-anchor min-w-0 ${styles.preview}`}>
      <div className="no-print flex flex-wrap items-center justify-between gap-x-6 gap-y-3 mb-4">
        <h2 id="report-preview-title" ref={headingRef} tabIndex={-1} style={{ ...TYPE.subTitle, color: COLORS.ink }}>
          {viewed ? `Version ${viewed.version}, saved ${formatGeneratedOn(new Date(viewed.savedAt))}` : "Preview"}
        </h2>
        <SlidingTabs label="How much of the report to show" options={EXTENTS} active={extent} onChange={setExtent} />
      </div>
      {viewed && (
        <Notice className="mb-4" title="A saved copy" actions={<SecondaryButton onClick={onCloseVersion}>Back to the current report</SecondaryButton>}>
          Shown as it was saved, with the figures of that day. Photos are not kept with versions.
        </Notice>
      )}
      <div className={styles.sheet} style={{ boxShadow: SHADOW.sheet }}>
        <ReportPaper {...paper} isPageOneOnly={extent === "page-one"} />
      </div>
    </section>
  );
}
