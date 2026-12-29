"use client";

/** components/dashboard/today/AgencyHeader.tsx: whose dashboard it is and whose work it shows, the area it looks at and the page's one main button. */

import { useId } from "react";
import { useAgencyAccount } from "../agency/AgencyAccountProvider";
import { useAgencyIdentity } from "../agency/useAgencyIdentity";
import { useWhoseWork } from "../agency/useWorkScope";
import { COLORS, TYPE } from "../theme";
import { INPUT_STYLE, PrimaryButton } from "../ui";

const formatDay = (date: Date): string => date.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" });

export interface AreaChoice {
  /** The areas in the agency's market records. */
  areas: readonly string[];
  area: string;
  onChoose: (area: string) => void;
}

function AreaSelect({ areas, area, onChoose }: AreaChoice) {
  const id = useId();
  return (
    <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:flex-none">
      <label htmlFor={id} style={{ ...TYPE.body, color: COLORS.inkMuted }}>Area</label>
      <select id={id} value={area} onChange={(event) => onChoose(event.target.value)} className="ws-input h-11 w-full min-w-0 border px-3 sm:w-56" style={{ ...INPUT_STYLE, ...TYPE.body }}>
        {areas.map((name) => <option key={name} value={name}>{name}</option>)}
      </select>
    </div>
  );
}

interface AgencyHeaderProps {
  /** Null until the browser has said what time it is there. */
  now: Date | null;
  /** Null while there are no market records to take an area from. */
  choice: AreaChoice | null;
  onNewValuation: () => void;
}

export default function AgencyHeader({ now, choice, onNewValuation }: AgencyHeaderProps) {
  const { branding } = useAgencyIdentity();
  const { state } = useAgencyAccount();
  const whoseWork = useWhoseWork();
  return (
    <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
      <div className="min-w-0">
        <h2 className="break-words" style={{ ...TYPE.viewTitle, color: COLORS.ink }}>{branding?.agency_name || state?.agency?.agency_name || "Your agency"}</h2>
        {/* Keeps its line while the date is not known, so that nothing below it moves. */}
        <p className="mt-1" style={{ ...TYPE.body, minHeight: `${TYPE.body.lineHeight}em`, color: COLORS.inkMuted }}>{[whoseWork, now && formatDay(now)].filter(Boolean).join(" · ")}</p>
      </div>
      <div className="no-print flex w-full flex-wrap items-center gap-x-4 gap-y-3 sm:w-auto">
        {choice && <AreaSelect {...choice} />}
        <PrimaryButton onClick={onNewValuation}>New valuation</PrimaryButton>
      </div>
    </header>
  );
}
