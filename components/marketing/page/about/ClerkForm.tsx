"use client";

// components/marketing/page/about/ClerkForm.tsx
//
// Clerk's sign-in or sign-up form on the dark sheet it lies on (AuthPage.tsx).
// Its colours are in lib/clerk-appearance.ts; how its card, fields and buttons
// sit on the sheet is in auth.css.
//
// Clerk's script brings the form. Until then its fields stand there empty and
// the sheet says what is happening; if the script can't be loaded, or there is
// no JavaScript, it says that, and nobody waits for it.

import { ClerkFailed, ClerkLoading, SignIn, SignUp } from "@clerk/nextjs";
import { useEffect, useState } from "react";
import { Button } from "../../ui";

type Form = "sign-in" | "sign-up";

export default function ClerkForm({ form }: { form: Form }) {
  // The script may be there before React is, and the server only knows "loading":
  // the first render says that too, then Clerk is asked.
  const [here, setHere] = useState(false);
  useEffect(() => setHere(true), []);
  if (!here) return <Wait form={form} status={<Loading form={form} />} />;

  const wait = (
    <Wait
      form={form}
      status={
        <>
          <ClerkLoading>
            <Loading form={form} />
          </ClerkLoading>
          <ClerkFailed>
            <p className="auth__failed">The {form} form didn&apos;t load</p>
            <p>Check your connection, then reload this page.</p>
          </ClerkFailed>
        </>
      }
    />
  );
  return form === "sign-in" ? (
    <SignIn routing="path" path="/sign-in" signUpUrl="/sign-up" fallback={wait} />
  ) : (
    <SignUp routing="path" path="/sign-up" signInUrl="/sign-in" fallback={wait} />
  );
}

const Loading = ({ form }: { form: Form }) => <p className="auth__loading">Loading the {form} form</p>;

function Wait({ form, status }: { form: Form; status: React.ReactNode }) {
  return (
    <div className="auth__wait">
      <div role="status">{status}</div>
      <Button variant="gold" className="auth__reload" onClick={() => window.location.reload()}>
        <span>Reload this page</span>
      </Button>
      <noscript>
        <p>The {form} form needs JavaScript. Turn it on in your browser, then reload this page.</p>
      </noscript>
      <div className="auth__blank" aria-hidden="true">
        <span />
        {form === "sign-up" ? <span /> : null}
        <span />
        <span className="auth__blank-button" />
        <span className="auth__blank-line" />
      </div>
    </div>
  );
}
