"use client";

/**
 * components/dashboard/listings/MatchingBuyers.tsx
 *
 * The clients whose wishes this listing meets, each with the reasons. For the
 * agent only: a buyer's name is never printed for the seller. Nobody is
 * scored; the order is by what is known, then by name.
 */

import { canBeWithColleague } from "../../../lib/agency/workScope";
import { buyersFor, canBeOffered, isNotOnMarketYet, listedHome, type BuyerFit } from "../../../lib/buyerMatch";
import type { Listing } from "../../../lib/listings";
import type { PropertyRecord } from "../../../lib/propertyRecords";
import { useAgency } from "../agency/AgencyProvider";
import { useClientPeople } from "../agency/useWorkScope";
import { Card, SecondaryButton } from "../cards";
import FitReasons from "../clients/FitReasons";
import type { PanelProps } from "../PremiumDashboard";
import { EmptyState } from "../states";
import { COLORS } from "../theme";
import { Disclosure, TextAction, useShowMore } from "../ui";
import { dayText } from "./listingText";
import { BODY, MUTED, PropertyMissing } from "./marketParts";

interface BuyersProps {
  buyers: readonly BuyerFit[];
  onOpen: (clientId: string) => void;
  onAddShowing: (clientId: string) => void;
}

function Buyers({ buyers, onOpen, onAddShowing }: BuyersProps) {
  const { labelOf } = useClientPeople();
  const { shown, more } = useShowMore(buyers);
  return (
    <div>
      <ul>
        {shown.map(({ client, notedOn, checks }) => (
          <li key={client.id} className="flex flex-col gap-2 py-4" style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
            <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
              <p className="min-w-0 flex-1 basis-48 break-words" style={{ ...BODY, fontWeight: 600 }}>
                {labelOf(client)}
                <span className="block" style={{ ...MUTED, fontWeight: 400 }}>What they are looking for was noted on {dayText(notedOn)}</span>
              </p>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                <SecondaryButton size="md" onClick={() => onAddShowing(client.id)}>Add a showing<span className="sr-only"> for {client.name}</span></SecondaryButton>
                <TextAction className="min-h-[44px]" onClick={() => onOpen(client.id)}>Open the client<span className="sr-only">: {client.name}</span></TextAction>
              </div>
            </div>
            <FitReasons checks={checks} />
          </li>
        ))}
      </ul>
      {more}
    </div>
  );
}

const WHY_NOT: Partial<Record<Listing["stage"], string>> = {
  under_contract: "This listing is under contract, so it is not matched with buyers.",
  closed: "This listing is closed, so it is not matched with buyers.",
};

interface MatchingBuyersProps extends Pick<PanelProps, "onNavigate"> {
  listing: Listing;
  record: PropertyRecord | null;
  /** Opens the form for a showing of this listing, with this client in it. */
  onAddShowing: (clientId: string) => void;
}

export default function MatchingBuyers({ listing, record, onNavigate, onAddShowing }: MatchingBuyersProps) {
  const { clients, valuations, setChosenId, isSample } = useAgency();
  const { scope } = useClientPeople();
  const home = listedHome(listing, record, valuations);
  const buyers = home === null ? [] : buyersFor(listing, home, clients);
  const fitting = buyers.filter(({ isFit }) => isFit);
  const others = buyers.filter(({ isFit }) => !isFit);
  const open = (clientId: string) => { setChosenId(clientId); onNavigate("clients"); };
  const lists = { onOpen: open, onAddShowing };
  const body = () => {
    if (!canBeOffered(listing)) return <p style={BODY}>{WHY_NOT[listing.stage] ?? "Buyers are matched once the listing is signed."}</p>;
    if (home === null) return <PropertyMissing />;
    if (buyers.length === 0) return <EmptyState title="No buyers to match yet" action={<SecondaryButton size="md" onClick={() => onNavigate("clients")}>Go to clients</SecondaryButton>}>Note what a client is looking for on their page. They then show up here when this home fits.</EmptyState>;
    return (
      <>
        {isNotOnMarketYet(listing) && <p style={BODY}>This listing is not on the market yet.</p>}
        {fitting.length > 0 ? <Buyers buyers={fitting} {...lists} /> : <p style={BODY}>This home does not meet all that is known of what any client is looking for.</p>}
        {others.length > 0 && (
          <Disclosure summary={`${others.length.toLocaleString("en-US")} ${others.length === 1 ? "client has" : "clients have"} a wish it does not meet, or too little is known`}>
            <Buyers buyers={others} {...lists} />
          </Disclosure>
        )}
      </>
    );
  };
  return (
    <Card className="no-print" title="Buyers this home may suit" titleId="matching-buyers-title" tag={isSample ? "Sample data" : undefined} description="Your clients, by the price, area, size, rooms and property type they asked for.">
      <div className="flex flex-col gap-4">
        {body()}
        {canBeWithColleague(scope) && <p style={MUTED}>{scope === "team" ? "Clients outside your team are not included." : "Your colleagues' clients are not included."}</p>}
      </div>
    </Card>
  );
}
