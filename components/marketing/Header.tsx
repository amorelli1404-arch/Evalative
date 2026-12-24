"use client";

/**
 * components/marketing/Header.tsx
 *
 * The header of every public page: the logo, five links, "Log in" and the way
 * into the dashboard. Below 1024px the links stand in a menu, a native
 * <details>, so it opens without JavaScript as well.
 */

import { ClerkFailed, ClerkLoading, SignedIn, SignedOut, SignInButton, UserButton, useAuth } from "@clerk/nextjs";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import DashboardLink from "./DashboardLink";
import Logo from "./Logo";
import { dashboardHref } from "./dashboard/links";

const LINKS = [
  { label: "How It Works", href: "/#how-it-works" },
  { label: "Tools", href: "/#tools" },
  { label: "Pricing", href: "/pricing" },
  { label: "About", href: "/about" },
  { label: "Help", href: "/faq" },
] as const;

/** The first render has to be the server's, which only knows "loading". */
function useIsMounted(): boolean {
  const [isMounted, setIsMounted] = useState(false);
  useEffect(() => setIsMounted(true), []);
  return isMounted;
}

/** "Log in" is a plain link to /sign-in until Clerk is there, and stays one if it never comes. */
function Account() {
  const plain = (
    <Link href="/sign-in" className="header-login">
      Log in
    </Link>
  );
  if (!useIsMounted()) return plain;
  return (
    <>
      <ClerkLoading>{plain}</ClerkLoading>
      <ClerkFailed>{plain}</ClerkFailed>
      <SignedOut>
        <SignInButton mode="modal">
          <button type="button" className="header-login">
            Log in
          </button>
        </SignInButton>
      </SignedOut>
      <SignedIn>
        <UserButton afterSignOutUrl="/" />
      </SignedIn>
    </>
  );
}

function OpenDashboard({ className }: { className: string }) {
  const { isSignedIn } = useAuth();
  const isOwn = useIsMounted() && isSignedIn;
  return (
    <DashboardLink href={isOwn ? "/dashboard" : dashboardHref()} className={className}>
      Open Dashboard
    </DashboardLink>
  );
}

export interface HeaderProps {
  /** Scrolls away with the page instead of staying at the top. */
  inFlow?: boolean;
  /** Read by nothing any more; components/dashboard/WorkspacePage.tsx still passes it. */
  evening?: string;
}

export default function Header({ inFlow = false }: HeaderProps) {
  const pathname = usePathname();
  const menu = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    const close = () => menu.current?.removeAttribute("open");
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || !menu.current?.open) return;
      close();
      menu.current.querySelector("summary")?.focus();
    };
    const onPress = (event: PointerEvent) => {
      if (event.target instanceof Node && !menu.current?.contains(event.target)) close();
    };
    close(); // a new page
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPress);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPress);
    };
  }, [pathname]);

  const links = (
    <ul>
      {LINKS.map(({ label, href }) => (
        <li key={label}>
          <Link href={href} aria-current={pathname === href ? "page" : undefined} onClick={() => menu.current?.removeAttribute("open")}>
            {label}
          </Link>
        </li>
      ))}
    </ul>
  );

  return (
    <header data-site-header="" className="site-header" data-in-flow={inFlow || undefined}>
      <div className="wrap site-header__in">
        <Link href="/" aria-label="Evalative home" className="site-header__logo">
          <Logo height={24} />
        </Link>
        <nav aria-label="Main" className="site-header__links">
          {links}
        </nav>
        <div className="site-header__actions">
          <Account />
          <OpenDashboard className="btn btn--primary btn--small site-header__open" />
          <details ref={menu} className="site-menu">
            <summary className="btn btn--secondary btn--small">
              <svg aria-hidden="true" viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
                <path d="M3 5.5h14M3 10h14M3 14.5h14" />
              </svg>
              Menu
            </summary>
            <nav aria-label="Menu" id="mobile-menu" className="site-menu__panel">
              {links}
              <OpenDashboard className="btn btn--primary" />
            </nav>
          </details>
        </div>
      </div>
    </header>
  );
}
