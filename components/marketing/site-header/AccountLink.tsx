"use client";

// components/marketing/site-header/AccountLink.tsx
//
// The way in: "Log in" for a visitor, "Your dashboard" for whoever is logged
// in. While Clerk loads, and if it never comes, "Log in" is a plain link.

import Link from "next/link";
import { ClerkFailed, ClerkLoading, SignedIn, SignedOut, SignInButton } from "@clerk/nextjs";
import DashboardLink from "../DashboardLink";

interface AccountLinkProps {
  className: string;
  /** While Clerk loads. The header shows its link only when that takes a while. */
  loadingClassName?: string;
  onPick?: () => void;
}

export default function AccountLink({ className, loadingClassName = className, onPick }: AccountLinkProps) {
  return (
    <>
      <ClerkLoading>
        <Link href="/sign-in" onClick={onPick} className={loadingClassName}>
          Log in
        </Link>
      </ClerkLoading>
      <ClerkFailed>
        <Link href="/sign-in" onClick={onPick} className={className}>
          Log in
        </Link>
      </ClerkFailed>
      <SignedOut>
        <SignInButton mode="modal">
          <button type="button" onClick={onPick} className={className}>
            Log in
          </button>
        </SignInButton>
      </SignedOut>
      <SignedIn>
        <DashboardLink href="/dashboard" onClick={onPick} className={className}>
          Your dashboard
        </DashboardLink>
      </SignedIn>
    </>
  );
}
