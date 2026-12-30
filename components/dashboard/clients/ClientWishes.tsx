"use client";

/**
 * components/dashboard/clients/ClientWishes.tsx
 *
 * What a client is looking for, whatever else they do with the agency: a
 * seller often buys too. With it, the agency's own listings that fit, each
 * with the reasons.
 */

import { useMemo, useRef, useState } from "react";
import { canBeWithColleague, isYours } from "../../../lib/agency/workScope";
import { isNotOnMarketYet, listedHome, listingsFor, wishLines, type ListingFit } from "../../../lib/buyerMatch";
import type { BuyerWishes } from "../../../lib/buyerWishes";
import { withBuying, type Client } from "../../../lib/clients";
import { valuationsByProperty } from "../../../lib/presentedValuation";
import type { PropertyRecord } from "../../../lib/propertyRecords";
import { useAgency } from "../agency/AgencyProvider";
import { useWorkScope } from "../agency/useWorkScope";
import { SecondaryButton } from "../cards";
import { dayText } from "../listings/listingText";
import { COLORS, TYPE } from "../theme";
import { Disclosure, TextAction, formatCurrency, useShowMore } from "../ui";
import { draftKey, useDraftShelf } from "../useKeptDraft";
import FitReasons from "./FitReasons";
import WishesForm from "./WishesForm";

const RULE = `1px solid ${COLORS.hairline}`;
const BODY = { ...TYPE.body, color: COLORS.ink } as const;
const MUTED = { ...TYPE.body, color: COLORS.inkMuted } as const;
const NOT_KEPT = "This browser refused to keep the change, so nothing was saved. Its storage may be full or blocked.";

function WishList({ wishes }: { wishes: BuyerWishes }) {
  return (
    <div className="flex flex-col gap-3">
      <dl className="grid sm:grid-cols-2 gap-x-6 gap-y-3">
        {wishLines(wishes).map(({ key, label, wanted }) => (
          <div key={key} className="min-w-0">
            <dt style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{label}</dt>
            <dd className="mt-0.5 break-words first-letter:uppercase" style={BODY}>{wanted}</dd>
          </div>
        ))}
      </dl>
      <p style={MUTED}>Noted on {dayText(wishes.notedOn)}.</p>
    </div>
  );
}

function FittingListing({ fit: { listing, home, checks }, onOpen }: { fit: ListingFit; onOpen: () => void }) {
  return (
    <li className="flex flex-col gap-2 py-4" style={{ borderTop: RULE }}>
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <p className="min-w-0 flex-1 basis-48 break-words" style={{ ...BODY, fontWeight: 600 }}>
          {home.title}
          <span className="block" style={{ ...MUTED, fontWeight: 400 }}>{[isNotOnMarketYet(listing) ? "Not on the market yet" : "Active", listing.listPrice === null ? "no list price set" : formatCurrency(listing.listPrice)].join(", ")}</span>
        </p>
        <span className="no-print"><SecondaryButton size="md" onClick={onOpen}>Open the listing<span className="sr-only">: {home.title}</span></SecondaryButton></span>
      </div>
      <FitReasons checks={checks} />
    </li>
  );
}

function FitList({ fits, onOpenListing }: { fits: readonly ListingFit[]; onOpenListing: (id: string) => void }) {
  const { shown, more } = useShowMore(fits);
  return <div><ul>{shown.map((fit) => <FittingListing key={fit.listing.id} fit={fit} onOpen={() => onOpenListing(fit.listing.id)} />)}</ul>{more}</div>;
}

interface FittingListingsProps {
  client: Client;
  recordOf: (propertyId: string | null) => PropertyRecord | null;
  onOpenListing: (listingId: string) => void;
}

function FittingListings({ client, recordOf, onOpenListing }: FittingListingsProps) {
  const { listings, valuations } = useAgency();
  const scope = useWorkScope();
  const fits = useMemo(() => {
    const ofProperty = valuationsByProperty(valuations);
    return listingsFor(client, listings, (listing) => listedHome(listing, recordOf(listing.propertyId), ofProperty.get(listing.propertyId) ?? []));
  }, [client, listings, valuations, recordOf]);
  const isLeftOut = client.stage === "closed" || client.doNotContact === true;
  const fitting = fits.filter(({ isFit }) => isFit);
  const others = fits.filter(({ isFit }) => !isFit);
  return (
    <section aria-labelledby="fitting-listings-title" className="flex flex-col gap-3">
      <h4 id="fitting-listings-title" style={{ ...TYPE.subTitle, color: COLORS.ink }}>{isYours(scope) ? "Your listings that fit" : "Listings that fit"}</h4>
      {isLeftOut ? <p style={BODY}>{client.doNotContact ? "They asked not to be contacted, so no listing is matched with them." : "This client is closed, so no listing is matched with them."}</p> : (
        <>
          {fitting.length > 0 ? <FitList fits={fitting} onOpenListing={onOpenListing} /> : <p style={BODY}>No signed or active listing meets all that is known of what they are looking for.</p>}
          {others.length > 0 && (
            <Disclosure summary={`${others.length.toLocaleString("en-US")} ${others.length === 1 ? "listing does" : "listings do"} not meet every wish, or too little is known`}>
              <FitList fits={others} onOpenListing={onOpenListing} />
            </Disclosure>
          )}
        </>
      )}
      {canBeWithColleague(scope) && <p style={MUTED}>{scope === "team" ? "Listings outside your team are not included." : "Your colleagues' listings are not included."}</p>}
    </section>
  );
}

interface ClientWishesProps extends FittingListingsProps {
  today: string;
}

/** Give it the client's id as its key, so another client starts with a closed form. */
export default function ClientWishes({ client, today, recordOf, onOpenListing }: ClientWishesProps) {
  const { updateClients } = useAgency();
  const shelf = useDraftShelf();
  // Open again where something was typed and not saved.
  const [isEditing, setIsEditing] = useState(() => shelf.find(draftKey("wishes", client.id)) !== null);
  const [message, setMessage] = useState("");
  const [removed, setRemoved] = useState<BuyerWishes | null>(null);
  const messageRef = useRef<HTMLParagraphElement>(null);
  const editRef = useRef<HTMLDivElement>(null);
  const { buying } = client;

  // What was pressed is gone after each of these, so the focus goes to what happened.
  const say = (text: string) => {
    setMessage(text);
    window.requestAnimationFrame(() => messageRef.current?.focus());
  };
  const keep = (wishes: BuyerWishes | null, text: string, was: BuyerWishes | null = null): string | null => {
    if (!updateClients((list) => withBuying(list, client.id, wishes))) return NOT_KEPT;
    setIsEditing(false);
    setRemoved(was);
    say(text);
    return null;
  };
  const remove = () => { const problem = keep(null, "What they are looking for was removed.", buying ?? null); if (problem !== null) say(problem); };
  const undo = () => { const problem = keep(removed, "Undone."); if (problem !== null) say(problem); };
  const edit = () => {
    setMessage("");
    setRemoved(null);
    setIsEditing(true);
  };
  const cancel = () => {
    setIsEditing(false);
    window.requestAnimationFrame(() => editRef.current?.querySelector("button")?.focus());
  };

  return (
    <>
      <section aria-labelledby="client-wishes-title" className="flex flex-col gap-3">
        <h4 id="client-wishes-title" style={{ ...TYPE.subTitle, color: COLORS.ink }}>What they are looking for</h4>
        <div className={message === "" ? "sr-only" : "flex flex-wrap items-center gap-x-4"}>
          <p ref={messageRef} role="status" tabIndex={-1} style={{ ...BODY, outline: "none" }}>{message}</p>
          {removed !== null && <TextAction className="min-h-[44px]" onClick={undo}>Undo</TextAction>}
        </div>
        {isEditing ? <WishesForm client={client} today={today} onSave={(wishes) => keep(wishes, "Saved.")} onCancel={cancel} /> : (
          <>
            {buying === undefined ? <p style={BODY}>Nothing noted. Add their price, areas, size and rooms to see which of your listings fit.</p> : <WishList wishes={buying} />}
            <div ref={editRef} className="no-print flex flex-wrap items-center gap-x-4 gap-y-2">
              <SecondaryButton size="md" onClick={edit}>{buying === undefined ? "Add what they are looking for" : "Change"}{buying !== undefined && <span className="sr-only"> what they are looking for</span>}</SecondaryButton>
              {buying !== undefined && <TextAction className="min-h-[44px]" onClick={remove}>Remove<span className="sr-only"> what they are looking for</span></TextAction>}
            </div>
          </>
        )}
      </section>
      {buying !== undefined && !isEditing && <FittingListings client={client} recordOf={recordOf} onOpenListing={onOpenListing} />}
    </>
  );
}
