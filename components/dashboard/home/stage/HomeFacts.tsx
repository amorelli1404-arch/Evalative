"use client";

/** The home's key figures in four compact rows, each opening the view behind it. */

import { basisNote } from "../../../../lib/dashboardHome";
import type { PropertyRecord } from "../../../../lib/propertyRecords";
import AnimatedNumber from "../../AnimatedNumber";
import type { OpenRecord } from "../../PropertyCards";
import { COLORS, TYPE } from "../../theme";
import { homeTiles } from "../FigureTiles";
import { StageLabel } from "./StageLabel";

export default function HomeFacts({ record, onOpen }: { record: PropertyRecord; onOpen: OpenRecord }) {
  const basis = basisNote(record);
  return (
    <section aria-labelledby="facts-title" className="ws-glass ws-stage-card ws-stage-facts ws-in-side ws-home-part" style={{ animationDelay: "var(--ws-step)" }}>
      <StageLabel id="facts-title">Key figures</StageLabel>
      <ul className="mt-1.5 grid gap-x-6 md:grid-cols-2 xl:grid-cols-1">
        {homeTiles(record, onOpen).map((row) => (
          <li key={row.key} style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
            <button type="button" onClick={row.onOpen} className="ws-card flex min-h-[52px] w-full items-center justify-between gap-3 py-1.5 text-left">
              <span className="min-w-0">
                <span className="block" style={{ ...TYPE.body, lineHeight: 1.35, color: COLORS.ink }}>{row.label}</span>
                <span className="block" style={{ ...TYPE.source, lineHeight: 1.35, color: COLORS.inkMuted }}>{row.note}</span>
                {row.change && <span className="block" style={{ ...TYPE.source, lineHeight: 1.35, color: row.change.color }}>{row.change.text}</span>}
              </span>
              <span className="shrink-0 whitespace-nowrap" style={{ ...TYPE.stat, fontSize: "1.25rem", color: row.value === null ? COLORS.inkMuted : row.color ?? COLORS.ink }}>
                {row.value === null ? "Not known" : <AnimatedNumber value={row.value} format={row.format} />}
              </span>
              <span className="sr-only">. {row.opens}</span>
            </button>
          </li>
        ))}
      </ul>
      {basis && <p className="mt-2" style={{ ...TYPE.source, color: COLORS.inkMuted }}>{basis}</p>}
    </section>
  );
}
