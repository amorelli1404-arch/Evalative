"use client";

/** The home's own figures in three stacked rows, each opening the view behind it. */

import type { PropertyMarketData } from "../../../../lib/api/client";
import { basisNote } from "../../../../lib/dashboardHome";
import type { PropertyRecord } from "../../../../lib/propertyRecords";
import AnimatedNumber from "../../AnimatedNumber";
import type { OpenRecord } from "../../PropertyCards";
import { COLORS, TYPE } from "../../theme";
import { formatEstimate } from "../../ui";
import { Icon } from "../../workspace/icons";
import { homeTiles } from "../FigureTiles";
import { StageLabel } from "./StageLabel";

export default function HomeFacts({ record, market, onOpen }: { record: PropertyRecord; market: PropertyMarketData | null; onOpen: OpenRecord }) {
  const low = market?.current_avm_value_low ?? null;
  const high = market?.current_avm_value_high ?? null;
  const basis = basisNote(record);
  // Equity is on the dial beside these.
  const rows = homeTiles(record, onOpen).filter((tile) => tile.key !== "equity");
  return (
    <section aria-labelledby="facts-title" className="ws-glass ws-stage-card ws-in-side flex-1 flex flex-col" style={{ animationDelay: "var(--ws-fast)" }}>
      <StageLabel id="facts-title">This home in figures</StageLabel>
      <ul className="mt-3 flex flex-1 flex-col gap-2">
        {rows.map((row) => (
          <li key={row.key} className="flex flex-1">
            <button type="button" onClick={row.onOpen} className="ws-card ws-stage-well w-full p-3 flex items-start gap-3 text-left">
              <span aria-hidden="true" className="ws-stage-icon"><Icon name={row.icon} size={17} /></span>
              <span className="min-w-0 flex-1">
                <span className="block" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{row.label}</span>
                <span className="block mt-0.5 whitespace-nowrap" style={{ ...TYPE.stat, color: row.value === null ? COLORS.inkMuted : row.color ?? COLORS.ink }}>
                  {row.value === null ? "Not known" : <AnimatedNumber value={row.value} format={row.format} />}
                </span>
                <span className="block mt-1" style={{ ...TYPE.source, color: COLORS.inkMuted }}>{row.note}</span>
                {row.key === "value" && low !== null && high !== null && <span className="block" style={{ ...TYPE.source, color: COLORS.inkMuted }}>Likely {formatEstimate(low)} to {formatEstimate(high)}</span>}
                {row.change && <span className="block" style={{ ...TYPE.source, color: row.change.color }}>{row.change.text}</span>}
                <span className="sr-only">. {row.opens}</span>
              </span>
              <span aria-hidden="true" className="ws-card-arrow no-print" style={{ color: COLORS.inkMuted }}><Icon name="chevron" size={15} /></span>
            </button>
          </li>
        ))}
      </ul>
      {basis && <p className="mt-3" style={{ ...TYPE.source, color: COLORS.inkMuted }}>{basis}</p>}
    </section>
  );
}
