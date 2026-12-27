"use client";

/**
 * components/dashboard/clients/ClientDetail.tsx
 *
 * One client: how to reach them, what happens next, the agency's own notes
 * and their properties and listings. Changing or removing the client happens
 * in place.
 */

import { useEffect, useId, useRef, useState, type ReactNode, type RefObject } from "react";
import { CLIENT_GOALS, CLIENT_STAGES, dialNumber, mailLink, type Client, type ClientDetails } from "../../../lib/clients";
import { Card, Notice, SecondaryButton } from "../cards";
import { COLORS, TYPE } from "../theme";
import { TextAction } from "../ui";
import ClientForm from "./ClientForm";
import ClientHomes, { type ClientHomesProps } from "./ClientHomes";
import ClientListings, { type ClientListingsProps } from "./ClientListings";
import DueText from "./DueText";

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

/** Asks before a client goes, and says what stays. */
function RemoveClient({ client, hasListings, onConfirm, onCancel }: { client: Client; hasListings: boolean; onConfirm: () => void; onCancel: () => void }) {
  const textId = useId();
  const keepRef = useRef<HTMLButtonElement>(null);
  useEffect(() => { keepRef.current?.focus(); }, []);
  return (
    <div role="group" aria-label={`Remove ${client.name}`} aria-describedby={textId}>
      <Notice
        tone="negative"
        title={`Remove ${client.name}?`}
        actions={
          <>
            <button type="button" className="ws-secondary px-4 min-h-[44px] text-[16px]" onClick={onConfirm}><span style={{ color: COLORS.clay }}>Yes, remove</span></button>
            <button ref={keepRef} type="button" className="ws-secondary px-4 min-h-[44px] text-[16px]" onClick={onCancel}>Keep</button>
          </>
        }
      >
        <p id={textId}>Their contact details, next step and your notes are deleted. This cannot be undone. Their properties, with any saved reports, stay under All properties.{hasListings && " Their listings stay too, with the client shown as missing."}</p>
      </Notice>
    </div>
  );
}

interface ClientDetailProps extends ClientHomesProps, ClientListingsProps {
  headingRef: RefObject<HTMLHeadingElement>;
  onSave: (details: ClientDetails) => string | null;
  onRemove: () => void;
}

export default function ClientDetail({ headingRef, onSave, onRemove, listings, recordOf, onOpenListing, ...homes }: ClientDetailProps) {
  const { row, clients } = homes;
  const { client, due } = row;
  const [mode, setMode] = useState<"view" | "edit" | "remove">("view");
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
          {mode === "remove" && <RemoveClient client={client} hasListings={listings.length > 0} onConfirm={onRemove} onCancel={close} />}
          <dl className="grid sm:grid-cols-2 gap-x-6 gap-y-4">
            <Fact label="Contact"><Contact client={client} /></Fact>
            <Fact label="Goal">{CLIENT_GOALS[client.goal]}</Fact>
            <Fact label="Next step">{client.nextStep || <span style={{ color: COLORS.inkMuted }}>None</span>}{due && <DueText due={due} />}</Fact>
            {client.notes && <Fact label="Private notes"><span className="whitespace-pre-line">{client.notes}</span></Fact>}
          </dl>
          <ClientHomes {...homes} />
          <ClientListings listings={listings} recordOf={recordOf} onOpenListing={onOpenListing} />
        </div>
      )}
    </Card>
  );
}
