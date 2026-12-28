"use client";

/**
 * components/dashboard/RateCredit.tsx
 *
 * The credit beside every mortgage rate from Freddie Mac. It allows showing
 * its rates with credit and a link, so the two stay together.
 */

import { endSentence } from "../../lib/sentence";
import { SourceLine } from "./states";
import { COLORS, TYPE } from "./theme";
import { SourceNote } from "./ui";

const SURVEY = { name: "Freddie Mac Primary Mortgage Market Survey", href: "https://www.freddiemac.com/pmms", label: "freddiemac.com/pmms" } as const;

interface RateCreditProps {
  /** The week the average is for. */
  asOf: string | null;
  limitation?: string;
  /** The sample figures' own credit, which says they are not live. */
  sampleCredit?: string;
  className?: string;
}

export default function RateCredit({ asOf, limitation, sampleCredit, className }: RateCreditProps) {
  return (
    <div className={className}>
      {sampleCredit === undefined
        ? <SourceLine source={SURVEY.name} asOf={asOf} limitation={limitation} />
        : <SourceNote>{endSentence(sampleCredit)}{limitation && ` ${endSentence(limitation)}`}</SourceNote>}
      <a href={SURVEY.href} target="_blank" rel="noopener noreferrer" className="ws-link" style={{ ...TYPE.caption, color: COLORS.ink }}>
        {SURVEY.label}<span className="sr-only">, the Freddie Mac survey, opens in a new tab</span>
      </a>
    </div>
  );
}
