"use client";

// components/marketing/page/about/ClerkForm.tsx
//
// Clerk's sign-in or sign-up form in the ink of the sheet it lies on
// (FrontDoor.tsx). Its colours are in lib/clerk-appearance.ts; how its card,
// fields and buttons sit on the paper is in auth.css.
//
// Clerk's script brings the form. Until then its fields are pressed into the
// paper and the sheet says what is happening; if the script can't be loaded,
// or there is no JavaScript, it says that, and nobody waits for it.

import { ClerkFailed, ClerkLoading, SignIn, SignUp } from "@clerk/nextjs";
import Link from "next/link";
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
            <p className="door__failed">The {form} form didn&apos;t load</p>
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

const Loading = ({ form }: { form: Form }) => <p className="door__loading">Loading the {form} form</p>;

function Wait({ form, status }: { form: Form; status: React.ReactNode }) {
  return (
    <div className="door__wait">
      <div role="status">{status}</div>
      <Button className="door__reload" onClick={() => window.location.reload()}>
        Reload this page
      </Button>
      <noscript>
        <p>The {form} form needs JavaScript. Turn it on in your browser, then reload this page.</p>
      </noscript>
      <div className="door__blank" aria-hidden="true">
        <span />
        <hr className="groove" />
        {form === "sign-up" ? <span /> : null}
        <span />
        <span className="door__blank-key" />
      </div>
      <Link href="/" className="door__link">
        Back to the homepage
      </Link>
    </div>
  );
}
