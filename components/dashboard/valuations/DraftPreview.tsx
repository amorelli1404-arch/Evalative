"use client";

/**
 * components/dashboard/valuations/DraftPreview.tsx
 *
 * The presentation as it would be approved now, on the same paper your client
 * gets and marked as a draft in every part. It can be read here and nothing
 * else: printing and links come with the approval.
 */

import type { Valuation } from "../../../lib/valuations";
import { Card } from "../cards";
import { useValuationPresentation } from "../presentation/useValuationPresentation";
import { PaperNotices, PaperSheet } from "../presentation/ValuationPaper";
import { COLORS, TYPE } from "../theme";
import { Disclosure } from "../ui";

const DRAFT = { kind: "draft" } as const;

export default function DraftPreview({ valuation, onOpenSettings }: { valuation: Valuation; onOpenSettings: () => void }) {
  const state = useValuationPresentation({ valuation, content: valuation, status: DRAFT });
  // Nothing to show without a value range. What is missing is listed at the top.
  if (state.report === null) return null;
  // The version approved before has its own paper on this page, so the new one waits to be opened.
  const isFirst = valuation.approval === null;
  const paper = <PaperSheet report={state.report} />;
  return (
    <section aria-labelledby="draft-preview-title" className="flex flex-col gap-5">
      <Card title={isFirst ? "Draft of the presentation" : "Draft of the new presentation"} titleId="draft-preview-title" description="What your client would get. It follows every change you make, and it is marked as a draft until you approve it.">
        {state.isLoadingArea && <p role="status" style={{ ...TYPE.body, color: COLORS.inkMuted }}>Loading the market figures.</p>}
      </Card>
      {isFirst && <PaperNotices state={state} onOpenSettings={onOpenSettings} />}
      {isFirst ? paper : <Disclosure summary="Show the draft">{paper}</Disclosure>}
    </section>
  );
}
