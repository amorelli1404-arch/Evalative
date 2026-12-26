"use client";

/**
 * components/dashboard/home/FigureTiles.tsx
 *
 * Four totals across all the homes, each saying how many homes it comes from
 * and opening the list. A figure nobody has says so. One home's own figures
 * are at the top of the page, by ./stage/HomeFacts.
 */

import { totalBasis, totalOf } from "../../../lib/homeTotals";
import type { PropertyRecord } from "../../../lib/propertyRecords";
import AnimatedNumber from "../AnimatedNumber";
import type { TabKey } from "../PremiumDashboard";
import { COLORS, TYPE } from "../theme";
import { formatEstimate, formatSignedCurrency } from "../ui";
import { Icon, type IconName } from "../workspace/icons";

interface Tile {
  key: string;
  icon: IconName;
  label: string;
  value: number | null;
  format: (value: number) => string;
  color?: string;
  note: string;
  /** What the tile opens, for screen readers. */
  opens: string;
  onOpen: () => void;
}

const cashColor = (cash: number | null) => (cash === null ? undefined : cash < 0 ? COLORS.clay : COLORS.moss);

function TileButton({ tile }: { tile: Tile }) {
  return (
    <button type="button" onClick={tile.onOpen} className="ws-lift ws-card ws-panel w-full h-full p-4 md:p-5 flex items-start gap-4 text-left">
      <span aria-hidden="true" className="hidden min-[1440px]:inline-flex shrink-0 items-center justify-center" style={{ width: 42, height: 42, borderRadius: "50%", color: COLORS.accent, border: `1px solid ${COLORS.lineStrong}` }}><Icon name={tile.icon} size={19} /></span>
      <span className="min-w-0 flex-1">
        <span className="block" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{tile.label}</span>
        <span className="block mt-1 whitespace-nowrap" style={{ ...TYPE.figureLarge, fontSize: "clamp(1.25rem, 1rem + 0.9vw, 1.625rem)", color: tile.value === null ? COLORS.inkMuted : tile.color ?? COLORS.ink }}>
          {tile.value === null ? "Not known" : <AnimatedNumber value={tile.value} format={tile.format} />}
        </span>
        <span className="block mt-1.5" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{tile.note}</span>
        <span className="sr-only">. {tile.opens}</span>
      </span>
      <span aria-hidden="true" className="ws-card-arrow no-print mt-0.5" style={{ color: COLORS.inkFaint }}><Icon name="chevron" size={16} /></span>
    </button>
  );
}

function portfolioTiles(records: readonly PropertyRecord[], onNavigate: (view: TabKey) => void): Tile[] {
  const value = totalOf(records, "value");
  const equity = totalOf(records, "equity");
  const cash = totalOf(records, "monthlyCashFlow");
  const hasOwn = records.some((record) => record.status === "own" && record.value !== null);
  const ownCount = records.filter((record) => record.status === "own").length;
  const kept = ownCount === 0 ? "Saved to your account" : ownCount === records.length ? "Kept in this browser" : `${ownCount} kept in this browser only`;
  const list = { opens: "Opens your properties", onOpen: () => onNavigate("properties") };
  return [
    { key: "count", icon: "properties", label: "Properties", value: records.length, format: String, note: kept, ...list },
    { key: "value", icon: "home", label: "Combined value", value: value.total, format: formatEstimate, note: `${totalBasis(value)}${!hasOwn ? "" : ownCount === records.length ? ", at the prices you entered" : ", some at the price you entered"}`, ...list },
    { key: "equity", icon: "key", label: "Combined equity", value: equity.total, format: formatEstimate, note: totalBasis(equity), ...list },
    { key: "cash", icon: "cash", label: "Money left each month", value: cash.total, format: (total) => `${formatSignedCurrency(total)}/mo`, color: cashColor(cash.total), note: totalBasis(cash), ...list },
  ];
}

export default function FigureTiles({ records, onNavigate }: { records: readonly PropertyRecord[]; onNavigate: (view: TabKey) => void }) {
  // One home's figures are already over its photo.
  if (records.length < 2) return null;
  const tiles = portfolioTiles(records, onNavigate);
  return (
    <ul aria-label="All your properties in figures" className="ws-cells grid grid-cols-2 xl:grid-cols-4">
      {tiles.map((tile) => <li key={tile.key}><TileButton tile={tile} /></li>)}
    </ul>
  );
}
