// components/marketing/page/about/AuthPage.tsx
//
// Sign-in and sign-up: Los Angeles at night, and one sheet of dark glass in
// the middle of it with the form. The form is on the first screen everywhere
// and its place is kept from the start (auth.css), so nothing moves when it
// arrives.

import Link from "next/link";
import { BOOK_DEMO, SEE_SAMPLE } from "../../../../lib/plan";
import DashboardLink from "../../DashboardLink";
import EveningPage, { EveningSection } from "../EveningPage";
import ClerkForm from "./ClerkForm";
import "../auth.css";

export interface AuthPageProps {
  form: "sign-in" | "sign-up";
  title: string;
  /** What the account opens, in front of the way to a plan and the way in without an account. */
  note?: string;
}

export default function AuthPage({ form, title, note }: AuthPageProps) {
  return (
    <EveningPage hour="night">
      <EveningSection hour="night" photo="city" labelledBy="page-title" className="auth">
        <div className="auth__in">
          <div className="glass auth__sheet">
            <h1 id="page-title" tabIndex={-1} data-page-title="" className="title title--sm">
              {title}
            </h1>
            <div className="auth__form" data-form={form}>
              <ClerkForm form={form} />
            </div>
            <div className="auth__note">
              <p>
                {note ? `${note} ` : ""}
                A plan for your agency starts with a demo: <Link href={BOOK_DEMO.href}>book a demo</Link>.
              </p>
              <p>
                Just looking? The <DashboardLink href={SEE_SAMPLE.href}>sample dashboard</DashboardLink> is open without an account.
              </p>
              <Link href="/" className="text-link">
                Back to the homepage
              </Link>
            </div>
          </div>
        </div>
      </EveningSection>
    </EveningPage>
  );
}
