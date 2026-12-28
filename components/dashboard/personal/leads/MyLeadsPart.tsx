"use client";

/**
 * components/dashboard/personal/leads/MyLeadsPart.tsx
 *
 * An agent's own part of the lead settings. The rest is the owners' to set,
 * and the service sends an agent no row but their own.
 */

import { BODY } from "./controls";
import LeadsCard, { type LeadsPartProps } from "./LeadsCard";
import MemberForm from "./MemberForm";
import { TakesLeads } from "./PeopleFold";

export default function MyLeadsPart({ agencyId, saved, onStatus }: LeadsPartProps) {
  return (
    <LeadsCard agencyId={agencyId} saved={saved} title="Your leads" description="Whether new leads come to you. A lead you already have stays with you.">
      {(settings) => {
        const [me] = settings.members;
        if (me === undefined) return <p style={BODY}>Your own settings are not here yet. Reload this page in a moment.</p>;
        return (
          <>
            {!settings.is_on && <p style={BODY}>The owner of your agency has not switched leads on. What you set here counts once they do.</p>}
            <TakesLeads member={me} onStatus={onStatus} />
            <MemberForm member={me} settings={settings} isOwn onStatus={onStatus} />
          </>
        );
      }}
    </LeadsCard>
  );
}
