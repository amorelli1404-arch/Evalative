// components/marketing/AuthPage.tsx
//
// Sign-in and sign-up: one panel with the form. Its place is kept from the
// start (site.css), so nothing moves when the form arrives.

import ClerkForm from "./ClerkForm";
import DashboardLink from "./DashboardLink";
import SitePage from "./SitePage";

export interface AuthPageProps {
  form: "sign-in" | "sign-up";
  title: string;
  /** What an account is today, in front of the way in without one. */
  note?: string;
}

export default function AuthPage({ form, title, note }: AuthPageProps) {
  return (
    <SitePage>
      <div className="wrap auth">
        <div className="panel">
          <h1 id="page-title">{title}</h1>
          <div className="auth__form" data-form={form}>
            <ClerkForm form={form} />
          </div>
          <p className="auth__note">
            {note ? `${note} ` : ""}
            Just looking? The <DashboardLink href="/demo-dashboard-pro?view=overview">sample dashboards</DashboardLink> are open without an account.
          </p>
        </div>
      </div>
    </SitePage>
  );
}
