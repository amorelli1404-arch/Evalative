"use client";

/**
 * components/dashboard/presentation/ValuationStudioPaper.tsx
 *
 * Reports -> Listing presentation for a listing whose property has been
 * valued: the same paper as on the last step of the valuation, never the
 * unadjusted figures of the listing. Everything in it is changed, and
 * approved, on the valuation.
 */

import { useMemo } from "react";
import type { Listing } from "../../../lib/listings";
import type { PresentedValuation } from "../../../lib/presentedValuation";
import { approvalGaps } from "../../../lib/valuationRange";
import { Notice, SecondaryButton } from "../cards";
import styles from "../reportStudio.module.css";
import { DataTag } from "../states";
import { COLORS, SPACE, TYPE } from "../theme";
import { PrimaryButton, SourceNote, formatCurrency } from "../ui";
import { ListingSelect, type ListingOption } from "./PresentationSettings";
import { useValuationPresentation } from "./useValuationPresentation";
import { PaperNotices, PaperSheet, WAITING_FOR_AREA, presentationText, usePaperPrint } from "./ValuationPaper";

const RULE = `1px solid ${COLORS.hairline}`;

interface ValuationStudioPaperProps {
  listing: Listing;
  presented: PresentedValuation;
  isSample: boolean;
  options: readonly ListingOption[];
  onChoose: (id: string) => void;
  onOpenValuation: () => void;
  onOpenSettings: () => void;
}

/** What keeps it from being handed over, and what to do about it. */
function StatusNotice({ presented, onOpenValuation }: Pick<ValuationStudioPaperProps, "presented" | "onOpenValuation">) {
  const { status, valuation } = presented;
  if (status.kind === "approved") return null;
  const gaps = approvalGaps(valuation);
  const isOutdated = status.kind === "outdated";
  return (
    <Notice
      tone="warning" role="status" className="no-print"
      title={isOutdated ? "This presentation is out of date" : "This presentation is a draft"}
      actions={<SecondaryButton size="md" onClick={onOpenValuation}>{gaps.length === 0 ? "Check and approve it" : "Open the valuation"}</SecondaryButton>}
    >
      <p style={{ ...TYPE.body, color: COLORS.ink }}>{isOutdated ? "The valuation was changed after you approved it. The paper below still has the old figures." : "Approve the valuation before you hand it to your client."}</p>
      {gaps.length > 0 && <p style={{ ...TYPE.body, color: COLORS.ink }}>Still needed: {gaps.map(({ text }) => text.charAt(0).toLowerCase() + text.slice(1)).join("; ")}.</p>}
    </Notice>
  );
}

/** For the agent only: the listing asks another price than the presentation recommends. */
function PriceDiffers({ listing, presented }: Pick<ValuationStudioPaperProps, "listing" | "presented">) {
  const { recommended, prices } = presented.content;
  const price = recommended === null ? null : prices[recommended];
  if (price === null || listing.listPrice === null || price === listing.listPrice) return null;
  return (
    <Notice tone="warning" title="The list prices differ" className="no-print">
      <p style={{ ...TYPE.body, color: COLORS.ink }}>The listing has a list price of {formatCurrency(listing.listPrice)}. This presentation recommends {formatCurrency(price)}.</p>
    </Notice>
  );
}

export default function ValuationStudioPaper({ listing, presented, isSample, options, onChoose, onOpenValuation, onOpenSettings }: ValuationStudioPaperProps) {
  const source = useMemo(() => ({ clientId: listing.clientId, agent: listing.agent }), [listing.clientId, listing.agent]);
  const state = useValuationPresentation(presented, source);
  const { print, layer } = usePaperPrint(state);
  const { status } = presented;
  return (
    <div className={styles.studio}>
      <aside aria-label="Presentation settings" className={`ws-panel no-print p-4 md:p-5 ${styles.settings} ${styles.scrolling}`}>
        {isSample && <p className="mb-3"><DataTag kind="Sample data" /></p>}
        <ListingSelect options={options} value={listing.id} onChange={onChoose} />
        <div className="mt-4 grid"><PrimaryButton onClick={print} disabled={state.isLoadingArea}>{status.kind === "approved" ? "Print or save as PDF" : `Print it, marked ${status.kind === "draft" ? "draft" : "out of date"}`}</PrimaryButton></div>
        <div role="status" className="mt-2">
          <SourceNote>{state.isLoadingArea ? WAITING_FOR_AREA : "Opens your browser's print dialog. Choose \"Save as PDF\" there to keep a file."}</SourceNote>
        </div>
        <div className="mt-5 pt-5 flex flex-col gap-3" style={{ borderTop: RULE }}>
          <p style={{ ...TYPE.body, color: COLORS.ink }}><span style={{ fontWeight: 600 }}>Status:</span> {presentationText(status)}</p>
          <p style={{ ...TYPE.body, color: COLORS.inkMuted }}>It is made from the valuation of this property. Change its sales, prices, costs and next steps there.</p>
          <SecondaryButton size="md" onClick={onOpenValuation}>Open the valuation</SecondaryButton>
        </div>
        <p className="mt-5 pt-5" style={{ ...TYPE.caption, color: COLORS.inkMuted, borderTop: RULE }}>Listing notes and your client&apos;s contact details are never printed.</p>
      </aside>
      <div className={`min-w-0 ${SPACE.block} ${styles.preview}`}>
        <StatusNotice presented={presented} onOpenValuation={onOpenValuation} />
        <PriceDiffers listing={listing} presented={presented} />
        <PaperNotices state={state} onOpenSettings={onOpenSettings} />
        <PaperSheet report={state.report} />
      </div>
      {layer}
    </div>
  );
}
