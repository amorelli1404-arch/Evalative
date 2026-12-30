"use client";

/**
 * components/dashboard/personal/agency/JoinAgencyPart.tsx
 *
 * For somebody who does not work in an agency workspace yet: the invitations
 * waiting for them, and starting a workspace of their own.
 */

import { useState } from "react";
import type { AgencyState } from "../../../../lib/api/agency";
import type { BrandingField } from "../../../../lib/reportPersonalisation";
import { Notice, SecondaryButton } from "../../cards";
import { COLORS, TYPE } from "../../theme";
import { PrimaryButton } from "../../ui";
import { useReportPersonalisation } from "../../useReportPersonalisation";
import Part from "../Part";
import ContactFields from "./ContactFields";
import { useAgencyAction } from "./useAgencyAction";

const FIELDS = ["agency_name", "phone", "email", "website", "license_number"] as const satisfies readonly BrandingField[];
const LABELS = { agency_name: "Agency name", phone: "Office phone", email: "Office email", license_number: "Agency license number" };
const BODY = { ...TYPE.body, color: COLORS.inkMuted } as const;

export default function JoinAgencyPart({ state }: { state: AgencyState }) {
  const { act, isBusy, problem } = useAgencyAction();
  const { draft } = useReportPersonalisation(null);
  const [isCreating, setIsCreating] = useState(false);
  const invitations = state.invitations_for_you;
  return (
    <Part title="Your agency" description={`One workspace for your whole agency${state.seat_limit === null ? "" : `, for up to ${state.seat_limit} people, or more with custom pricing`}. Everyone in it sees the same clients, listings and valuations, unless an owner has chosen that agents see only their own.`}>
      {invitations.map((invitation) => (
        <Notice
          key={invitation.id}
          title={`${invitation.agency_name} invited you to its workspace.`}
          actions={<PrimaryButton isBusy={isBusy} onClick={() => void act((api) => api.accept(invitation.id))}>Join {invitation.agency_name}</PrimaryButton>}
        >
          What you add there belongs to the agency and stays with it if you leave. What you saved in this browser so far is not moved until you say so.
        </Notice>
      ))}
      {isCreating ? (
        <ContactFields
          fields={FIELDS}
          labels={LABELS}
          initial={draft}
          required="agency_name"
          submitLabel="Create the workspace"
          isBusy={isBusy}
          problem={problem}
          onSave={(values) => void act((api) => api.create(values))}
        />
      ) : (
        <>
          <p style={BODY}>{invitations.length > 0 ? "Or start one for your own agency. You will be its owner." : "Start one for your agency. You will be its owner: you invite your agents and set what the reports show. To join a colleague's workspace, ask its owner to invite the email address you sign in with."}</p>
          {problem && <p role="alert" style={{ ...TYPE.body, color: COLORS.clay }}>{problem}</p>}
          {/* Whoever is invited and starts one of their own by mistake cannot join any more. */}
          <div>{invitations.length > 0
            ? <SecondaryButton size="md" onClick={() => setIsCreating(true)}>Create your own workspace</SecondaryButton>
            : <PrimaryButton onClick={() => setIsCreating(true)}>Create your agency workspace</PrimaryButton>}</div>
        </>
      )}
    </Part>
  );
}
