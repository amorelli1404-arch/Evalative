"use client";

/**
 * components/dashboard/clients/ClientDetail.tsx
 *
 * One client: how to reach them, what happens next, the agency's own notes
 * and their properties and listings. Changing or removing the client happens
 * in place.
 */

import { useState, type ReactNode, type RefObject } from "react";
import { searchText } from "../../../lib/buyerSearch";
import { CLIENT_GOALS, CLIENT_STAGES, dialNumber, mailLink, type Client, type ClientDetails } from "../../../lib/clients";
import { Card, SecondaryButton } from "../cards";
import type { Removal } from "../agency/AgencyProvider";
import WorkPerson from "../agency/WorkPerson";
import RemoveQuestion from "../removed/RemoveQuestion";
import { COLORS, TYPE } from "../theme";
import { TextAction } from "../ui";
import { draftKey, useDraftShelf } from "../useKeptDraft";
import ClientForm from "./ClientForm";
import ClientHomes, { type ClientHomesProps } from "./ClientHomes";
import ClientListings, { type ClientListingsProps } from "./ClientListings";
import DueText from "./DueText";
import PastDeals, { ContactWishes, type PastDealsProps } from "./PastDeals";

const MUTED = { ...TYPE.caption, color: COLORS.inkMuted } as const;
const VALUE = { ...TYPE.body, color: COLORS.ink } as const;

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt style={MUTED}>{label}</dt>
      <dd className="mt-0.5 break-words" style={VALUE}>{children}</dd>
    </div>
  );
}

function Contact({ client }: { client: Client }) {
  const dial = dialNumber(client.phone);
  if (client.email === "" && client.phone === "") return <span style={{ color: COLORS.inkMuted }}>Not added</span>;
  return (
    <>
      {client.email && <a href={mailLink(client.email)} className="ws-link block w-fit max-w-full break-all">{client.email}</a>}
      {client.phone && (dial ? <a href={`tel:${dial}`} className="ws-link block w-fit">{client.phone}</a> : client.phone)}
    </>
  );
}

interface ClientDetailProps extends ClientHomesProps, ClientListingsProps, Omit<PastDealsProps, "onEmptied"> {
  headingRef: RefObject<HTMLHeadingElement>;
  onSave: (details: ClientDetails) => string | null;
  onRemove: (isWithoutCopy: boolean) => Removal;
}

export default function ClientDetail({ headingRef, onSave, onRemove, listings, recordOf, onOpenListing, today, onAllowContact, onContacted, onRemoveDeal, ...homes }: ClientDetailProps) {
  const { row, clients } = homes;
  const { client, due } = row;
  const shelf = useDraftShelf();
  // Open again where something was typed and not saved.
  const [mode, setMode] = useState<"view" | "edit" | "remove">(() => (shelf.find(draftKey("client", client.id)) === null ? "view" : "edit"));
  const close = () => {
    setMode("view");
    headingRef.current?.focus();
  };

  return (
    <Card>
      <header className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2 mb-5">
        <div className="min-w-0">
          <h3 ref={headingRef} tabIndex={-1} className="break-words" style={{ ...TYPE.sectionTitle, color: COLORS.ink }}>{client.name}</h3>
          <p className="mt-1" style={MUTED}>{CLIENT_STAGES[client.stage]}</p>
          <WorkPerson key={client.id} kind="client" id={client.id} />
        </div>
        {mode === "view" && (
          <div className="no-print flex flex-wrap items-center gap-x-4 gap-y-2">
            <SecondaryButton size="md" onClick={() => setMode("edit")}>Edit details</SecondaryButton>
            <TextAction className="min-h-[44px]" onClick={() => setMode("remove")}>Remove</TextAction>
          </div>
        )}
      </header>
      {mode === "edit" ? (
        <ClientForm
          clients={clients}
          client={client}
          onCancel={close}
          onSave={(details) => {
            const problem = onSave(details);
            if (problem === null) close();
            return problem;
          }}
        />
      ) : (
        <div className="flex flex-col gap-6">
          {mode === "remove" && (
            <RemoveQuestion
              subject={client.name}
              goes="Their contact details, next step and your notes are removed."
              stays={`Their properties, with any saved reports, stay under All properties.${listings.length > 0 ? " Their listings stay too, with the client shown as missing." : ""}`}
              isSample={homes.isSample}
              onRemove={onRemove}
              onCancel={close}
            />
          )}
          <dl className="grid sm:grid-cols-2 gap-x-6 gap-y-4">
            <Fact label="Contact"><Contact client={client} /></Fact>
            <Fact label="Goal">{CLIENT_GOALS[client.goal]}</Fact>
            {client.search && (client.goal === "buy" || client.goal === "invest") && <Fact label="Looking for">{searchText(client.search)}</Fact>}
            <Fact label="Next step">{client.nextStep || <span style={{ color: COLORS.inkMuted }}>None</span>}{due && <DueText due={due} />}</Fact>
            {client.notes && <Fact label="Private notes"><span className="whitespace-pre-line">{client.notes}</span></Fact>}
          </dl>
          <ContactWishes client={client} today={today} onAllowContact={onAllowContact} onContacted={onContacted} />
          <PastDeals client={client} onRemoveDeal={onRemoveDeal} onEmptied={() => headingRef.current?.focus()} />
          <ClientHomes {...homes} />
          <ClientListings listings={listings} recordOf={recordOf} onOpenListing={onOpenListing} />
        </div>
      )}
    </Card>
  );
}
