"use client";

/**
 * components/dashboard/PropertyCards.tsx
 *
 * Saved properties as cards on the dashboard home: status, estimated value,
 * cash flow and yield, with the whole card opening the property's analysis.
 * Figures come from the same rows as My Properties' table
 * (lib/propertyList.ts) plus the portfolio's yield; a missing figure is a
 * dash with its reason, never a stand-in. Cards rise in one after another
 * and lift slightly under the pointer.
 */

import { motion } from "framer-motion";
import type { PortfolioProperty } from "../../lib/api/client";
import { formatPercent } from "../../lib/chartScale";
import type { PropertyListRow } from "../../lib/propertyList";
import { Reveal } from "./motion";
import { STATUS_COLOR } from "./MyProperties";
import { StatusDot } from "./states";
import { COLORS, TYPE } from "./theme";
import { formatEstimate, formatSignedCurrency } from "./ui";

function Metric({ label, children, color }: { label: string; children: React.ReactNode; color?: string }) {
  return (
    <span className="block min-w-0">
      <span className="block" style={{ ...TYPE.fieldLabel, color: COLORS.inkFaint }}>{label}</span>
      <span className="block mt-1 truncate" style={{ ...TYPE.figure, fontSize: "15px", fontWeight: 600, color: color ?? COLORS.ink }}>{children}</span>
    </span>
  );
}

function Card({ row, yieldPercent, onOpen }: { row: PropertyListRow; yieldPercent: number | null; onOpen: () => void }) {
  const cash = row.monthlyCashFlow;
  return (
    <motion.button
      type="button"
      onClick={onOpen}
      whileHover={{ y: -3 }}
      whileTap={{ scale: 0.985 }}
      transition={{ type: "spring", stiffness: 420, damping: 32 }}
      className="ws-panel ws-card group relative w-full h-full text-left p-5 flex flex-col"
      style={{ backgroundColor: row.isActive ? COLORS.raised : COLORS.paper, border: `1px solid ${row.isActive ? COLORS.lineStrong : COLORS.hairline}` }}
      aria-label={`${row.isActive ? "View the analysis of" : "Open"} ${row.title}${row.locality ? `, ${row.locality}` : ""}`}
    >
      <span className="flex items-center gap-2" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>
        <StatusDot color={STATUS_COLOR[row.status]} />
        {row.statusLabel}
        {row.isActive && <span className="ml-auto uppercase text-[10.5px]" style={{ color: COLORS.accent, letterSpacing: "0.08em" }}>Open now</span>}
      </span>
      <span className="mt-4 flex items-baseline gap-3">
        <span className="min-w-0 flex-1 truncate" style={{ ...TYPE.subTitle, color: COLORS.ink }}>{row.title}</span>
        <span aria-hidden="true" className="ws-card-arrow shrink-0" style={{ color: COLORS.accent }}>→</span>
      </span>
      <span className="block truncate" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{row.locality || " "}</span>

      <span className="mt-5 block" style={{ ...TYPE.figureLarge, color: row.value === null ? COLORS.inkFaint : COLORS.ink }}>
        {row.value === null ? "—" : formatEstimate(row.value)}
      </span>
      <span style={{ ...TYPE.source, color: COLORS.inkFaint }}>{row.value === null ? (row.status === "failed" ? "No value: the sync failed" : "No value until it syncs") : "Estimated value"}</span>

      {/* Spans, not a definition list: the whole card is one button, which may only hold phrasing content. */}
      <span className="mt-auto pt-4 grid grid-cols-2 gap-4" style={{ borderTop: `1px solid ${COLORS.hairline}`, marginTop: "1.25rem" }}>
        <Metric label="Cash flow / mo" color={cash === null ? COLORS.inkFaint : cash < 0 ? COLORS.clay : COLORS.moss}>{cash === null ? "—" : formatSignedCurrency(cash)}</Metric>
        <Metric label="Gross yield" color={yieldPercent === null ? COLORS.inkFaint : undefined}>{yieldPercent === null ? "—" : formatPercent(yieldPercent)}</Metric>
      </span>
    </motion.button>
  );
}

export default function PropertyCards({ rows, portfolio, onOpen }: { rows: PropertyListRow[]; portfolio: readonly PortfolioProperty[]; onOpen: (row: PropertyListRow) => void }) {
  const yieldOf = (id: string | null) => portfolio.find((p) => p.property_id === id)?.gross_rental_yield_pct ?? null;
  return (
    <ul className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4" aria-label="Your properties">
      {rows.map((row, index) => (
        <Reveal as="li" key={row.id ?? "sample"} index={index}>
          <Card row={row} yieldPercent={yieldOf(row.id)} onOpen={() => onOpen(row)} />
        </Reveal>
      ))}
    </ul>
  );
}
