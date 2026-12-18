"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { SignedIn, SignedOut, SignInButton, SignUpButton, UserButton } from "@clerk/nextjs";
import { MARKETING_COLORS, MARKETING_FONT } from "./tokens";

function LogoMark() {
  return (
    <span
      className="inline-flex items-center justify-center shrink-0"
      style={{ width: 28, height: 28, borderRadius: 6, backgroundColor: MARKETING_COLORS.navy }}
      aria-hidden="true"
    >
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={MARKETING_COLORS.cardIvory} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M3 11 12 3l9 8" />
        <path d="M5 10v10h14V10" />
        <path d="M10 20v-6h4v6" />
      </svg>
    </span>
  );
}

function SignUpCTA({ onClick }: { onClick?: () => void }) {
  return (
    <SignUpButton mode="modal">
      <button
        onClick={onClick}
        className="px-5 py-2 text-sm font-semibold rounded-sm transition-colors"
        style={{ fontFamily: MARKETING_FONT.sans, backgroundColor: MARKETING_COLORS.navy, color: MARKETING_COLORS.cardIvory }}
      >
        Try it now
      </button>
    </SignUpButton>
  );
}

export default function Header() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const pathname = usePathname();

  const navLinks = [
    { href: "/", label: "Home" },
    { href: "/tours", label: "Home Tours" },
    { href: "/pricing", label: "Pricing" },
    { href: "/about", label: "About" },
  ];

  return (
    <header
      className="w-full sticky top-0 left-0 z-50"
      style={{ backgroundColor: MARKETING_COLORS.ivory, borderBottom: `1px solid ${MARKETING_COLORS.hairlineOnLight}` }}
    >
      <div className="flex items-center justify-between px-6 md:px-10 py-4">
        <Link href="/" aria-label="Evalative home" className="inline-flex items-center gap-2" style={{ fontFamily: MARKETING_FONT.sans, fontSize: "18px", fontWeight: 700, color: MARKETING_COLORS.ink }}>
          <LogoMark />
          Evalative
        </Link>

        <nav aria-label="Main navigation" className="hidden md:flex items-center gap-8">
          {navLinks.map((link) => {
            const isActive = pathname === link.href;
            return (
              <Link
                key={link.href}
                href={link.href}
                aria-current={isActive ? "page" : undefined}
                className="text-sm transition-colors"
                style={{ fontFamily: MARKETING_FONT.sans, color: MARKETING_COLORS.ink, fontWeight: isActive ? 700 : 400 }}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        <div className="hidden md:flex items-center gap-5">
          <SignedOut>
            <SignInButton mode="modal">
              <button
                className="text-sm transition-colors"
                style={{ fontFamily: MARKETING_FONT.sans, color: MARKETING_COLORS.ink, fontWeight: 500 }}
              >
                Log In
              </button>
            </SignInButton>
            <SignUpCTA />
          </SignedOut>
          <SignedIn>
            <Link
              href="/dashboard"
              aria-current={pathname === "/dashboard" ? "page" : undefined}
              className="text-sm"
              style={{ fontFamily: MARKETING_FONT.sans, color: MARKETING_COLORS.ink, fontWeight: 500 }}
            >
              Dashboard
            </Link>
            <UserButton afterSignOutUrl="/" />
          </SignedIn>
        </div>

        <button
          className="md:hidden flex flex-col gap-[5px] p-2"
          aria-label="Toggle menu"
          aria-expanded={mobileMenuOpen}
          aria-controls="mobile-menu"
          onClick={() => setMobileMenuOpen((v) => !v)}
        >
          <span style={{ width: "22px", height: "2px", backgroundColor: MARKETING_COLORS.ink }} />
          <span style={{ width: "22px", height: "2px", backgroundColor: MARKETING_COLORS.ink }} />
          <span style={{ width: "22px", height: "2px", backgroundColor: MARKETING_COLORS.ink }} />
        </button>
      </div>

      {mobileMenuOpen && (
        <nav id="mobile-menu" aria-label="Main navigation" className="md:hidden px-6 pb-6 flex flex-col gap-4" style={{ backgroundColor: MARKETING_COLORS.ivory }}>
          {navLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              aria-current={pathname === link.href ? "page" : undefined}
              onClick={() => setMobileMenuOpen(false)}
              className="text-sm py-2"
              style={{ fontFamily: MARKETING_FONT.sans, color: MARKETING_COLORS.ink, fontWeight: pathname === link.href ? 700 : 400 }}
            >
              {link.label}
            </Link>
          ))}
          <SignedOut>
            <div className="flex items-center gap-3">
              <SignInButton mode="modal">
                <button
                  onClick={() => setMobileMenuOpen(false)}
                  className="px-5 py-2 text-sm rounded-sm border"
                  style={{ fontFamily: MARKETING_FONT.sans, color: MARKETING_COLORS.ink, borderColor: MARKETING_COLORS.ink }}
                >
                  Log In
                </button>
              </SignInButton>
              <SignUpCTA onClick={() => setMobileMenuOpen(false)} />
            </div>
          </SignedOut>
          <SignedIn>
            <Link
              href="/dashboard"
              aria-current={pathname === "/dashboard" ? "page" : undefined}
              onClick={() => setMobileMenuOpen(false)}
              className="text-sm py-2"
              style={{ fontFamily: MARKETING_FONT.sans, color: MARKETING_COLORS.ink }}
            >
              Dashboard
            </Link>
            <div className="flex items-center gap-3">
              <UserButton afterSignOutUrl="/" />
              <span className="text-sm" style={{ fontFamily: MARKETING_FONT.sans, color: MARKETING_COLORS.ink }}>
                Account
              </span>
            </div>
          </SignedIn>
        </nav>
      )}
    </header>
  );
}
