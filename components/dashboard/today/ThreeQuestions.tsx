"use client";

/**
 * components/dashboard/today/ThreeQuestions.tsx
 *
 * The three questions of an agency's day, each with how much waits for it
 * now: the counts of the opportunities (lib/agencyOpportunities.ts) and of the
 * appointments. A press opens the one it is about, or the list when there are
 * more. Nothing here is a figure of its own.
 */

import type { DecidedOpportunity, OpportunityKind } from "../../../lib/agencyOpportunities";
import type { Listing } from "../../../lib/listings";
import { DAYS_AHEAD, upcomingAppointments } from "../../../lib/upcomingAppointments";
import { useAgency } from "../agency/AgencyProvider";
import { titled, usePeopleChoice } from "../agency/usePeopleChoice";
import { useCanBeElsewhere } from "../agency/useWorkScope";
import { Card } from "../cards";
import { useOpenOpportunity } from "../opportunities/useOpportunities";
import type { PanelProps } from "../PremiumDashboard";
import { COLORS, TYPE } from "../theme";
import { TextAction } from "../ui";

interface Line {
  key: string;
  text: string;
  onOpen: () => void;
}

const WORDS: Partial<Record<OpportunityKind, readonly [one: string, many: string]>> = {
  valuation: ["valuation to prepare or finish", "valuations to prepare or finish"],
  ended: ["listing ended unsold in your files, to review", "listings ended unsold in your files, to review"],
  offer: ["open offer to answer", "listings with an open offer to answer"],
  price: ["list price to review", "list prices to review"],
  marketing: ["listing whose marketing needs a look", "listings whose marketing needs a look"],
  update: ["seller update due", "seller updates due"],
  past: ["past client to contact", "past clients to contact"],
};

function Question({ title, lines, nothing }: { title: string; lines: readonly Line[]; nothing: string }) {
  return (
    <section className="min-w-0" aria-label={title}>
      <h3 style={{ ...TYPE.body, fontWeight: 600, color: COLORS.ink }}>{title}</h3>
      {lines.length === 0 ? <p className="mt-2" style={{ ...TYPE.body, color: COLORS.inkMuted }}>{nothing}</p> : (
        <ul className="mt-1">
          {lines.map(({ key, text, onOpen }) => <li key={key}><TextAction className="min-h-[44px] max-w-full text-left text-[16px] break-words" onClick={onOpen}>{text}</TextAction></li>)}
        </ul>
      )}
    </section>
  );
}

interface ThreeQuestionsProps extends Pick<PanelProps, "onNavigate"> {
  items: readonly DecidedOpportunity[];
  /** Of the people chosen on the Dashboard, as in the card of the appointments. */
  theirListings: readonly Listing[];
  today: string;
  isOwner: boolean;
  onOpenListing: (id: string) => void;
  onOpenAppointments: () => void;
}

export default function ThreeQuestions({ items, theirListings, today, isOwner, onOpenListing, onOpenAppointments, onNavigate }: ThreeQuestionsProps) {
  const { isSample } = useAgency();
  const { name } = usePeopleChoice();
  // An ended listing is checked on Opportunities first: a colleague may work on that home.
  const canBeElsewhere = useCanBeElsewhere();
  const open = useOpenOpportunity(onNavigate);
  const linesOf = (kinds: readonly OpportunityKind[]): Line[] => kinds.flatMap((kind): Line[] => {
    const found = items.filter((item) => item.kind === kind && !item.isDismissed);
    const words = WORDS[kind];
    if (found.length === 0 || words === undefined) return [];
    const [first] = found;
    // What is decided on its own row, such as a message to a past client, is opened there.
    const opensItself = found.length === 1 && first.reminder === undefined && !(kind === "ended" && canBeElsewhere) && first.target.kind !== "client" && first.target.kind !== "market";
    return [{ key: kind, text: `${found.length.toLocaleString("en-US")} ${found.length === 1 ? words[0] : words[1]}`, onOpen: () => (opensItself ? open(first.target) : onNavigate("opportunities")) }];
  });
  const { today: now, next } = upcomingAppointments(theirListings, today);
  const ahead = [...now, ...next];
  const appointments: Line[] = ahead.length === 0 ? [] : [{ key: "appointments", text: titled(`${ahead.length} ${ahead.length === 1 ? "listing appointment" : "listing appointments"} in the next ${DAYS_AHEAD} days`, name), onOpen: () => (ahead.length === 1 ? onOpenListing(ahead[0].id) : onOpenAppointments()) }];
  const results: Line[] = isOwner ? [{ key: "performance", text: "See what your agency won, sold and earned", onOpen: () => onNavigate("performance") }] : [];
  return (
    <Card headingLevel={2} titleId="questions-title" title="Your agency today" tag={isSample ? "Sample data" : undefined}>
      <div className="grid gap-x-8 gap-y-5 md:grid-cols-3">
        <Question title="Win more listings" lines={[...appointments, ...linesOf(["valuation", "ended"])]} nothing={name === null ? "No appointment, valuation or ended listing is waiting." : "No valuation or ended listing is waiting."} />
        <Question title="Sell your listings faster" lines={linesOf(["offer", "price", "marketing", "update"])} nothing="No active listing is waiting for a step." />
        <Question title="Grow the agency" lines={[...linesOf(["past"]), ...results]} nothing="No past client is due for contact." />
      </div>
    </Card>
  );
}
