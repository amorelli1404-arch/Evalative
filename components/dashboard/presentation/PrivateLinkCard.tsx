"use client";

/**
 * components/dashboard/presentation/PrivateLinkCard.tsx
 *
 * A private link to the approved presentation, for the client: made here,
 * copied, and turned off again. What the net proceeds are made of stays out
 * of it unless the agent switches it on. The dashboard sends nothing to the
 * client; the agent does, with the link.
 */

import { useState, type ReactNode } from "react";
import { canonical } from "../../../lib/agency/merge";
import { ApiError, describeRequestError } from "../../../lib/api/client";
import { usePresentationLinks } from "../../../lib/api/hooks";
import { LINK_DAYS, keyOf, makePresentationLink, turnOffPresentationLink, type LinkDays, type PresentationLink } from "../../../lib/api/presentationLinks";
import { momentText } from "../../../lib/leads";
import { presentationLinkPath } from "../../../lib/presentationLink";
import type { PresentedValuation } from "../../../lib/presentedValuation";
import { useAgencyAccount } from "../agency/AgencyAccountProvider";
import { Card, Notice, SecondaryButton } from "../cards";
import { CheckRow } from "../kitchen/controls";
import { dayText } from "../listings/listingText";
import { SelectField } from "../personal/fields";
import { CopyText } from "../personal/leads/controls";
import { ErrorState, LoadingState } from "../states";
import { COLORS, TYPE } from "../theme";
import { PrimaryButton } from "../ui";
import type { ValuationPresentationState } from "./useValuationPresentation";

const BODY = { ...TYPE.body, color: COLORS.ink } as const;
const MUTED = { ...TYPE.body, color: COLORS.inkMuted } as const;
const NOT_FOUND = 404;
const DEFAULT_DAYS: LinkDays = 30;
const DAY_OPTIONS = LINK_DAYS.map((days) => ({ value: String(days), label: `${days} days` }));
const NOT_SAVED = "Your last changes are not saved yet. Check your connection, then make the link again.";
const CHANGED = "This valuation was changed a moment ago. Check it, then make the link again.";
const TITLE = "Private link for your client";
const DESCRIPTION = "Opens the presentation in a browser, with no account needed. Anyone who has the link can open it, and search engines are told not to list it.";

interface PrivateLinkCardProps {
  presented: PresentedValuation;
  state: ValuationPresentationState;
  isSample: boolean;
  hasUnsaved: () => boolean;
  onOpenSettings: () => void;
}

function Frame({ children }: { children: ReactNode }) {
  return <Card title={TITLE} titleId="private-link-title" description={DESCRIPTION}><div className="flex flex-col gap-5">{children}</div></Card>;
}

interface LinkRowProps {
  link: PresentationLink;
  isBusy: boolean;
  onTurnOff: () => void;
}

function LinkRow({ link, isBusy, onTurnOff }: LinkRowProps) {
  const [isAsking, setIsAsking] = useState(false);
  const made = momentText(link.created_at);
  return (
    <li className="flex flex-col gap-3 py-4" style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
      <CopyText label={`Works until ${momentText(link.expires_at)}`} text={`${window.location.origin}${presentationLinkPath(link.share_token)}`} />
      <p style={MUTED}>
        Made {made}{link.created_by === null ? "" : ` by ${link.created_by}`}, from the version approved on {dayText(link.approved_on)}. {link.has_net_proceeds ? "Shows the mortgage payoff and net proceeds." : "Without mortgage payoff and net proceeds."}
      </p>
      {isAsking ? (
        <Notice
          tone="warning" role="alert" title="Turn this link off?"
          actions={<><SecondaryButton size="md" isBusy={isBusy} onClick={onTurnOff}>{isBusy ? "Turning off…" : "Yes, turn it off"}</SecondaryButton><SecondaryButton size="md" onClick={() => setIsAsking(false)}>Keep it</SecondaryButton></>}
        >
          It stops at once and cannot be turned on again. You can make a new one.
        </Notice>
      ) : <div><SecondaryButton size="md" ariaLabel={`Turn off the link made ${made}`} onClick={() => setIsAsking(true)}>Turn off</SecondaryButton></div>}
    </li>
  );
}

/** Not a form element: the valuation takes an open form for work that is not saved, and holds the step for it. */
function NewLink({ isBusy, isWaiting, onMake }: { isBusy: boolean; isWaiting: boolean; onMake: (days: LinkDays, hasNetProceeds: boolean) => void }) {
  const [days, setDays] = useState<LinkDays>(DEFAULT_DAYS);
  const [hasNetProceeds, setHasNetProceeds] = useState(false);
  return (
    <div role="group" aria-label="Make a private link" className="flex flex-col items-start gap-3">
      <div className="w-full sm:w-56">
        <SelectField label="Works for" value={String(days)} options={DAY_OPTIONS} onChange={(value) => setDays(LINK_DAYS.find((one) => String(one) === value) ?? DEFAULT_DAYS)} />
      </div>
      <CheckRow label="Show mortgage payoff and net proceeds" note="While this is off, those figures are not in the link at all." checked={hasNetProceeds} onChange={setHasNetProceeds} />
      <PrimaryButton isBusy={isBusy} disabled={isWaiting} onClick={() => onMake(days, hasNetProceeds)}>{isBusy ? "Making the link…" : "Make a private link"}</PrimaryButton>
    </div>
  );
}

/** The links and what can be done with them. Every change shows its outcome in `said` or `problem`. */
function useLinkDesk({ presented, state, hasUnsaved }: Pick<PrivateLinkCardProps, "presented" | "state" | "hasUnsaved">, agencyId: string) {
  const { session } = useAgencyAccount();
  const { id } = presented.valuation;
  const { links, error, isLoading, getToken, refresh } = usePresentationLinks(agencyId, id);
  /** "new", or the id of the link being turned off. */
  const [busy, setBusy] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [said, setSaid] = useState("");

  /** The action answers the links as they are now, or why it did nothing. */
  const run = async (what: string, done: string, action: () => Promise<PresentationLink[] | string>) => {
    if (busy !== null) return;
    setBusy(what);
    setProblem(null);
    setSaid("");
    try {
      const outcome = await action();
      if (typeof outcome === "string") return setProblem(outcome);
      await refresh(outcome, { revalidate: false });
      return setSaid(done);
    } catch (err) {
      void refresh();
      return setProblem(describeRequestError(err));
    } finally {
      setBusy(null);
    }
  };
  const make = (days: LinkDays, hasNetProceeds: boolean) => run("new", "The link is ready. Copy it and send it to your client.", async () => {
    // The server checks that this very version is approved, so what was done just now has to be there first.
    if (hasUnsaved()) return "Something on this page is not saved yet. Correct it first.";
    if (session === null) return NOT_SAVED;
    const record = { kind: "valuation", key: keyOf(id) } as const;
    const shown = canonical(session.dataOf(record));
    await session.sync();
    // One that was under way already may have left the latest change for the next.
    if (session.savedVersionOf(record) === null) await session.sync();
    const version = session.savedVersionOf(record);
    if (version === null) return NOT_SAVED;
    if (canonical(session.dataOf(record)) !== shown) return CHANGED;
    const document = state.clientCopy(hasNetProceeds);
    if (document === null || presented.status.kind !== "approved") return "Approve the valuation, then make the link.";
    return makePresentationLink(getToken, agencyId, id, { version, approvedOn: presented.status.on, days, hasNetProceeds, document });
  });
  const turnOff = (linkId: string) => run(linkId, "The link is off.", async () => {
    await turnOffPresentationLink(getToken, agencyId, linkId);
    return (links ?? []).filter((link) => link.id !== linkId);
  });
  return { links, error, isLoading, refresh, busy, problem, said, make, turnOff };
}

function LinkDesk({ agencyId, ...props }: PrivateLinkCardProps & { agencyId: string }) {
  const { presented, state } = props;
  const { links, error, isLoading, refresh, busy, problem, said, make, turnOff } = useLinkDesk(props, agencyId);
  const isApproved = presented.status.kind === "approved";
  if (links === undefined) {
    if (error === undefined || isLoading) return <LoadingState label="Loading the private links" lines={2} />;
    if (error instanceof ApiError && error.status === NOT_FOUND) return <p style={MUTED}>Private links are not available right now.</p>;
    return <ErrorState message="The private links could not be loaded." onRetry={() => void refresh()}>{describeRequestError(error)}</ErrorState>;
  }
  return (
    <>
      {isApproved
        ? <NewLink isBusy={busy === "new"} isWaiting={state.isLoadingArea} onMake={(days, hasNetProceeds) => void make(days, hasNetProceeds)} />
        : <p style={BODY}>Approve the valuation again to make a new link.</p>}
      {problem && <p role="alert" style={{ ...TYPE.body, color: COLORS.clay }}>{problem}</p>}
      <p role="status" className={said === "" ? "sr-only" : ""} style={BODY}>{said}</p>
      {links.length > 0 && (
        <div>
          <p className="max-w-3xl mb-3" style={BODY}>A link keeps showing the presentation as it was when you made the link. After a change, make a new link and turn off the old one.</p>
          <ul>{links.map((link) => <LinkRow key={link.id} link={link} isBusy={busy === link.id} onTurnOff={() => void turnOff(link.id)} />)}</ul>
        </div>
      )}
    </>
  );
}

export default function PrivateLinkCard(props: PrivateLinkCardProps) {
  const agencyId = useAgencyAccount().state?.agency?.id ?? null;
  if (props.isSample) {
    return (
      <Frame>
        <p className="max-w-3xl" style={BODY}>In your own workspace you make the link here, choose 7, 30 or 90 days, and turn it off whenever you like. Mortgage payoff and net proceeds stay out of it unless you switch them on.</p>
        <p style={MUTED}>Sample data: this made-up presentation has no link.</p>
      </Frame>
    );
  }
  if (agencyId === null) {
    return <Frame><p style={BODY}>Private links work in an agency workspace.</p><div><SecondaryButton size="md" onClick={props.onOpenSettings}>Open Settings</SecondaryButton></div></Frame>;
  }
  return <Frame><LinkDesk key={props.presented.valuation.id} {...props} agencyId={agencyId} /></Frame>;
}
