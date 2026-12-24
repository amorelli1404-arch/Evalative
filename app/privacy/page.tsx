import { PRIVACY_SECTIONS, PRIVACY_UPDATED } from "../../components/legal/privacySections";
import LegalDocument from "../../components/marketing/page/LegalDocument";

/** The Privacy Policy. Page metadata lives in ./layout.tsx. */
export default function PrivacyPage() {
  return <LegalDocument title="Privacy Policy" updated={PRIVACY_UPDATED} sections={PRIVACY_SECTIONS} />;
}
