"use client";

/** components/dashboard/valuations/OpeningCard.tsx: how the presentation opens, in the agent's words. It is part of what is approved. */

import { MAX_OPENING_LENGTH, type Valuation } from "../../../lib/valuations";
import { Card } from "../cards";
import ClientText from "./ClientText";
import type { PatchValuation } from "./useValuationDesk";

const ROWS = 5;

export default function OpeningCard({ valuation, onPatch }: { valuation: Valuation; onPatch: PatchValuation }) {
  return (
    <Card title="Opening for your client" titleId="opening-title" description="A few words of your own, printed right after the value range. Leave it empty to go without.">
      <ClientText
        label={`Your opening (optional, up to ${MAX_OPENING_LENGTH} characters)`} value={valuation.opening ?? ""} maxLength={MAX_OPENING_LENGTH} rows={ROWS}
        onSave={(opening) => onPatch(() => ({ opening: opening === "" ? undefined : opening }), opening === "" ? "Opening taken out." : "Opening saved.")}
      />
    </Card>
  );
}
