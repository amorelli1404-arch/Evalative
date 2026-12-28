"use client";

import type { AgencyState } from "../../../../lib/api/agency";
import type { BrandingField } from "../../../../lib/reportPersonalisation";
import Part from "../Part";
import ContactFields from "./ContactFields";
import { useAgencyAction } from "./useAgencyAction";

const FIELDS = ["contact_name", "phone", "email", "license_number"] as const satisfies readonly BrandingField[];
const LABELS = { contact_name: "Your name on reports", phone: "Your phone", email: "Your email", license_number: "Your license number" };

/** How a client reaches this person. What is left blank prints the agency's own. */
export default function MyContactPart({ state, saved, onStatus }: { state: AgencyState; saved: string | null; onStatus: (text: string) => void }) {
  const { act, isBusy, problem } = useAgencyAction();
  const { agency, contact, team } = state;
  if (agency === null) return null;
  return (
    <Part title="You on reports" description={`Printed on the reports you make, beside ${agency.agency_name}. Where you leave a field blank, the agency's own is printed.`} saved={saved}>
      <ContactFields
        fields={FIELDS}
        labels={LABELS}
        initial={{ ...contact, contact_name: contact.contact_name ?? team.find((person) => person.is_you)?.name }}
        submitLabel="Save your details"
        isBusy={isBusy}
        problem={problem}
        onSave={async (values) => { if (await act((api) => api.updateMe(values))) onStatus("Your details were saved."); }}
      />
    </Part>
  );
}
