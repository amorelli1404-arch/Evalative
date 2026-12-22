"use client";

/** How much of the home is the owner's: a half dial from its value and what is owed, with two readings under it. */

import type { ReactNode } from "react";
import type { PropertyMarketData } from "../../../../lib/api/client";
import { formatAsOf } from "../../../../lib/sourceMeta";
import { pointOnDial } from "../../../../lib/stagePath";
import type { PropertyRecord } from "../../../../lib/propertyRecords";
import { ownedShare } from "../../../../lib/valuePath";
import AnimatedNumber from "../../AnimatedNumber";
import { COLORS, TYPE } from "../../theme";
import { TextAction, formatEstimate } from "../../ui";
import { Icon, type IconName } from "../../workspace/icons";
import { StageLabel } from "./StageLabel";

const RADIUS = 98;
const CENTER = { x: 120, y: 116 } as const;
const ARC = `M ${CENTER.x - RADIUS} ${CENTER.y} A ${RADIUS} ${RADIUS} 0 0 1 ${CENTER.x + RADIUS} ${CENTER.y}`;
const LINE = { fill: "none", strokeWidth: 22, strokeLinecap: "round", pathLength: 100 } as const;

function Dial({ share }: { share: number | null }) {
  const end = pointOnDial(share ?? 0, RADIUS, CENTER.x, CENTER.y);
  return (
    <svg aria-hidden="true" viewBox="0 0 240 132" className="block w-full">
      <defs>
        <linearGradient id="stage-dial" gradientUnits="userSpaceOnUse" x1={CENTER.x - RADIUS} y1="0" x2={CENTER.x + RADIUS} y2="0">
          <stop offset="0" stopColor={COLORS.goldLight} />
          <stop offset="0.6" stopColor={COLORS.gold} />
        </linearGradient>
      </defs>
      <path d={ARC} {...LINE} stroke={COLORS.lineStrong} />
      {share !== null && (
        <>
          {share > 0 && <path d={ARC} {...LINE} stroke="url(#stage-dial)" strokeDasharray={`${share} 200`} className="ws-dial" />}
          <circle cx={CENTER.x - RADIUS} cy={CENTER.y} r="6" fill={COLORS.ink} />
          <circle cx={end.x} cy={end.y} r="6" fill={COLORS.ink} className="ws-in-fade" style={{ animationDelay: "var(--ws-draw)" }} />
        </>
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
        : <Tile icon="reports" label="Gross yield" value={record.grossYieldPercent === null ? null : `${record.grossYieldPercent.toFixed(1)}%`} />}
      {market && days !== null
        ? <Tile icon="market" label="Time to sell" value={`${Math.round(days)} days`} note={`Median of ${market.market_velocity.comp_count} listings`} />
        : <Tile icon="overview" label="Per sq ft" value={perSqft === null ? null : `$${Math.round(perSqft).toLocaleString("en-US")}`} />}
    </dl>
  );
}

function Side({ children, value, align }: { children: ReactNode; value: string; align: "left" | "right" }) {
  return (
    <p className={align === "right" ? "text-right" : ""} style={{ ...TYPE.caption, color: COLORS.inkMuted }}>
      <span className="block" style={{ ...TYPE.figure, fontSize: "14px", fontWeight: 600, color: COLORS.ink }}>{value}</span>{children}
    </p>
  );
}

export default function OwnershipGauge({ record, market, onAddFigures }: { record: PropertyRecord; market: PropertyMarketData | null; onAddFigures: () => void }) {
  const { value, equity } = record;
  const share = ownedShare(value, equity);
  const isOwn = record.status === "own";
  return (
    <section aria-labelledby="gauge-title" className="ws-glass ws-stage-card ws-in-side">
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
      {share !== null && value !== null && equity !== null ? (
        <div className="mt-3 flex justify-between gap-3">
          <Side value={formatEstimate(equity)} align="left">yours</Side>
          <Side value={formatEstimate(Math.max(0, value - equity))} align="right">still owed</Side>
        </div>
      ) : (
        <p className="mt-3" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>
          {isOwn ? <>Needs {value === null ? "a price and " : ""}your down payment. <TextAction onClick={onAddFigures} className="!text-xs">Add your figures</TextAction></> : "Shown once this home has a value and a mortgage balance."}
        </p>
      )}
      <Readings record={record} market={market} />
    </section>
  );
}
