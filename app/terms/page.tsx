import type { Metadata } from "next";
import { TERMS_SECTIONS, TERMS_UPDATED } from "../../components/legal/termsSections";
import LegalDocument from "../../components/marketing/page/LegalDocument";
import { whenServiceIsOn } from "../../lib/api/config";

export const metadata: Metadata = {
  title: "Terms of Service",
  description: whenServiceIsOn("The terms that apply when you use Evalative.", "The terms that apply when you use Evalative, a working prototype."),
  alternates: { canonical: "/terms" },
};

export default function TermsPage() {
  return <LegalDocument title="Terms of Service" updated={TERMS_UPDATED} sections={TERMS_SECTIONS} />;
}
