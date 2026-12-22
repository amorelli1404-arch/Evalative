/** Where the automated estimate sits between the low and high its source reported. Read-only, and never a range of our own. */

import { positionInRange } from "../../../lib/homeStatement";
import { COLORS, TYPE } from "../theme";
import { formatEstimate } from "../ui";

export default function ValueRangeRuler({ low, value, high }: { low: number; value: number; high: number }) {
  const position = positionInRange(low, value, high);
  if (position === null) return null;
  return (
    <div className="mt-6">
      <div aria-hidden="true" className="relative" style={{ height: 22 }}>
        <span className="ws-print-band absolute inset-x-0" style={{ top: 8, height: 6, borderRadius: 3, backgroundColor: COLORS.lineStrong }} />
        <span className="ws-print-mark absolute" style={{ left: `${position}%`, top: 0, width: 6, height: 22, marginLeft: -3, borderRadius: 3, backgroundColor: COLORS.gold }} />
      </div>
      <dl className="mt-2 flex justify-between gap-4">
        <div>
          <dt style={{ ...TYPE.source, color: COLORS.inkMuted }}>Low</dt>
          <dd style={{ ...TYPE.body, ...TYPE.figure, fontWeight: 600, color: COLORS.ink }}>{formatEstimate(low)}</dd>
        </div>
        <div className="text-right">
          <dt style={{ ...TYPE.source, color: COLORS.inkMuted }}>High</dt>
          <dd style={{ ...TYPE.body, ...TYPE.figure, fontWeight: 600, color: COLORS.ink }}>{formatEstimate(high)}</dd>
        </div>
      </dl>
    </div>
  );
}
