"use client";

/** How much of the home is the owner's: a half dial from its value and what is owed. */

import { ownedShare } from "../../../lib/valuePath";
import type { PropertyRecord } from "../../../lib/propertyRecords";
import AnimatedNumber from "../AnimatedNumber";
import { COLORS, TYPE } from "../theme";
import { SectionHeader, StatRow, TextAction, formatEstimate } from "../ui";

const ARC = "M 20 120 A 100 100 0 0 1 220 120";
const LINE = { fill: "none", strokeWidth: 16, strokeLinecap: "round", pathLength: 100 } as const;

export default function OwnershipDial({ record, onAddFigures }: { record: PropertyRecord; onAddFigures: () => void }) {
  const { value, equity } = record;
  const share = ownedShare(value, equity);
  return (
    <section aria-labelledby="dial-title" className="ws-panel h-full p-5 md:p-6 flex flex-col">
      <SectionHeader id="dial-title" title="How much is yours" className="mb-2" />
      <p style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{record.title}</p>
      {share === null || value === null || equity === null ? (
        <div className="my-auto py-8">
          <p style={{ ...TYPE.body, color: COLORS.inkMuted }}>{record.status === "own" ? `Add ${value === null ? "a price and " : ""}your down payment, and this shows the share of the home you own and the share still owed.` : "Shown once this property has a value and a mortgage balance."}</p>
          {record.status === "own" && <p className="no-print mt-3"><TextAction onClick={onAddFigures}>Add your figures</TextAction></p>}
        </div>
      ) : (
        <>
          <div className="relative mx-auto my-5 w-full max-w-[290px]">
            <svg aria-hidden="true" viewBox="0 0 240 132" className="block w-full">
              <path d={ARC} {...LINE} stroke={COLORS.raised} />
              {share > 0 && <path d={ARC} {...LINE} stroke={COLORS.accent} strokeDasharray={`${share} 200`} className="ws-dial" />}
            </svg>
            <p className="absolute inset-x-0 bottom-0 text-center">
              <span className="block" style={{ ...TYPE.heroFigure, color: COLORS.ink }}><AnimatedNumber value={Math.round(share)} format={(shown) => `${Math.round(shown)}%`} /></span>
              <span className="block mt-1" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>owned</span>
            </p>
          </div>
          <div className="mt-auto">
            <StatRow label="Yours" value={formatEstimate(equity)} />
            <StatRow label="Still owed" value={formatEstimate(Math.max(0, value - equity))} />
          </div>
        </>
      )}
    </section>
  );
}
