/**
 * components/dashboard/decisions/KeyFigures.tsx
 *
 * The figures an answer rests on, in one quiet row under it, the period first
 * (lib/decisionKeyFigures.ts). What most of them are is said once, or not at
 * all when they are the reader's own; any other is marked under its value.
 */

import type { KeyFigure } from "../../../lib/decisionKeyFigures";
import FigureMark from "../FigureMark";
import { COLORS, TYPE } from "../theme";
import { useIsSampleHome } from "../workspace/useOpenProperty";

export default function KeyFigures({ figures }: { figures: readonly KeyFigure[] }) {
  const isSampleHome = useIsSampleHome();
  const usualKind = isSampleHome ? "sample" : "yours";
  const isMixed = isSampleHome && figures.some(({ kind }) => kind === "yours");
  return (
    <section aria-label="Key figures">
      <h4 style={{ ...TYPE.body, fontWeight: 600, color: COLORS.ink }}>{isSampleHome && !isMixed ? "Key figures of the sample property" : "Key figures"}</h4>
      {isMixed && <p style={{ ...TYPE.caption, color: COLORS.inkMuted }}>A figure without a mark is still the sample property&apos;s.</p>}
      <dl className="mt-2 grid grid-cols-2 gap-x-6 gap-y-3 md:grid-cols-3 xl:grid-cols-6">
        {figures.map(({ label, value, kind, note }) => (
          <div key={label} className="min-w-0">
            <dt style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{label}</dt>
            <dd className="mt-0.5 break-words tabular-nums" style={{ ...TYPE.body, fontWeight: 600, color: COLORS.ink }}>
              {value}
              {kind && kind !== usualKind && <span className="block" style={{ ...TYPE.caption, fontWeight: 400 }}><FigureMark kind={kind} /></span>}
            </dd>
            {note && <dd className="mt-0.5" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{note}</dd>}
          </div>
        ))}
      </dl>
    </section>
  );
}
