"use client";

/** components/dashboard/personal/leads/WebsiteFormFold.tsx: the agency's contact form, to link to or to put on its website. */

import type { LeadSettings } from "../../../../lib/api/leads";
import Fold from "../../Fold";
import { COLORS, TYPE } from "../../theme";
import { BODY, CopyText } from "./controls";
import { formAddress, iframeCode } from "./leadSettingsText";

export default function WebsiteFormFold({ settings, agencyName }: { settings: LeadSettings; agencyName: string }) {
  const { form_id: formId, is_on: isOn } = settings;
  if (formId === null) return null;
  // Only drawn once the settings are here, which is in the browser.
  const { origin } = window.location;
  return (
    <Fold headingLevel={3} title="Website form" detail="Put it on your website, or send people the link">
      <CopyText label="Link to the form" text={formAddress(origin, formId)} />
      <CopyText label="Code for your website" text={iframeCode(origin, formId, agencyName)} />
      <p style={BODY}>Paste the code where the form should stand, or send it to whoever looks after your website.</p>
      {isOn
        ? <div><a href={formAddress(origin, formId)} target="_blank" rel="noopener" className="ws-link inline-flex min-h-[44px] items-center" style={{ ...TYPE.body, color: COLORS.ink }}>See the form<span className="sr-only"> (opens in a new tab)</span></a></div>
        : <p style={BODY}>The form opens once you switch leads on.</p>}
    </Fold>
  );
}
