"use client";

/** How much of the home is the owner's: a half dial from its value and what is owed, with two readings under it. */

import type { ReactNode } from "react";
import type { PropertyMarketData } from "../../../../lib/api/client";
import { formatAsOf } from "../../../../lib/sourceMeta";
import type { PropertyRecord } from "../../../../lib/propertyRecords";
import { homeStatement } from "../../../../lib/homeStatement";
import { ownedShare } from "../../../../lib/valuePath";
import AnimatedNumber from "../../AnimatedNumber";
import { COLORS, TYPE } from "../../theme";
import { TextAction, formatCurrency } from "../../ui";
import { Icon, type IconName } from "../../workspace/icons";
import { StageLabel } from "./StageLabel";

const RADIUS = 98;
const CENTER = { x: 120, y: 116 } as const;
const ARC = `M ${CENTER.x - RADIUS} ${CENTER.y} A ${RADIUS} ${RADIUS} 0 0 1 ${CENTER.x + RADIUS} ${CENTER.y}`;
const LINE = { fill: "none", strokeWidth: 22, strokeLinecap: "butt", pathLength: 100 } as const;

function Dial({ share }: { share: number | null }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 240 132" className="block w-full">
      <path d={ARC} {...LINE} stroke={COLORS.lineStrong} />
      {share !== null && (
          share > 0 && <path d={ARC} {...LINE} stroke={COLORS.gold} strokeDasharray={`${share} 200`} className="ws-dial" />
      )}
    </svg>
  );
}

function Tile({ icon, label, value, note }: { icon: IconName; label: string; value: string | null; note?: string | null }) {
  return (
    <div className="ws-stage-well p-3">
      <dt className="flex items-center gap-2" style={{ ...TYPE.caption, color: COLORS.inkMuted }}><span className="ws-stage-disc"><Icon name={icon} size={12} strokeWidth={2} /></span>{label}</dt>
      <dd className="mt-2" style={{ ...TYPE.subTitle, ...TYPE.figure, fontWeight: 600, color: value === null ? COLORS.inkMuted : COLORS.ink }}>
        {value ?? "Not known"}
        {note && <span className="block mt-0.5" style={{ ...TYPE.source, fontWeight: 400, color: COLORS.inkMuted }}>{note}</span>}
      </dd>
    </div>
  );
}

/** Market readings where the home has them; otherwise two that follow from its own figures. */
function Readings({ record, market }: { record: PropertyRecord; market: PropertyMarketData | null }) {
  const rate = market?.mortgage_rate ?? null;
  const rateDate = rate ? formatAsOf(rate.current_as_of) : null;
  const days = market?.market_velocity.median_days_on_market ?? null;
  const perSqft = record.value !== null && record.livingAreaSqft ? record.value / record.livingAreaSqft : null;
  return (
    <dl className="mt-4 grid grid-cols-2 gap-2">
      {rate && rate.current_rate_percent !== null
        ? <Tile icon="reports" label="Market rate" value={`${rate.current_rate_percent.toFixed(2)}%`} note={`30-year average${rateDate ? `, ${rateDate}` : ""}`} />
        : <Tile icon="reports" label="Return before costs" value={record.grossYieldPercent === null ? null : `${record.grossYieldPercent.toFixed(1)}%`} />}
      {market && days !== null
        ? <Tile icon="market" label="Time to sell" value={`${Math.round(days)} days`} note={`Middle value of ${market.market_velocity.comp_count} listings`} />
        : <Tile icon="overview" label="Per sq ft" value={perSqft === null ? null : `$${Math.round(perSqft).toLocaleString("en-US")}`} />}
    </dl>
  );
}

function Side({ children, value, align }: { children: ReactNode; value: string; align: "left" | "right" }) {
  return (
    <p className={align === "right" ? "text-right" : ""} style={{ ...TYPE.caption, color: COLORS.inkMuted }}>
      <span className="block" style={{ ...TYPE.figure, fontSize: "16px", fontWeight: 600, color: COLORS.ink }}>{value}</span>{children}
    </p>
  );
}

export default function OwnershipGauge({ record, market, onAddFigures }: { record: PropertyRecord; market: PropertyMarketData | null; onAddFigures: () => void }) {
  const { value, equity } = record;
  const share = ownedShare(value, equity);
  const { owed, yours } = homeStatement(record);
  const isOwn = record.status === "own";
  return (
    <section aria-labelledby="gauge-title" className="ws-glass ws-stage-card ws-in-side ws-home-part">
      <StageLabel id="gauge-title">How much is yours</StageLabel>
      <div className="relative mx-auto mt-3 w-full max-w-[250px]">
        <Dial share={share} />
        <p className="absolute inset-x-0 bottom-0 text-center">
          <span className="block" style={{ ...TYPE.heroFigure, color: share === null ? COLORS.inkMuted : COLORS.ink }}>
            {share === null ? <span style={{ ...TYPE.subTitle }}>Not known</span> : <AnimatedNumber value={Math.round(share)} format={(shown) => `${Math.round(shown)}%`} />}
          </span>
          {share !== null && <span className="sr-only"> of this home is yours</span>}
        </p>
      </div>
      {share !== null && owed !== null && yours !== null ? (
        <div className="mt-3 flex justify-between gap-3">
          <Side value={formatCurrency(yours)} align="left">yours</Side>
          <Side value={formatCurrency(Math.max(0, owed))} align="right">still owed</Side>
        </div>
      ) : (
        <p className="mt-3" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>
          {isOwn ? <>Needs {value === null ? "a price and " : ""}your down payment. <TextAction onClick={onAddFigures}>Add your figures</TextAction></> : value === null ? "Shown once this home has a value." : "Shown once you add your mortgage in the statement below."}
        </p>
      )}
      <Readings record={record} market={market} />
    </section>
  );
}
