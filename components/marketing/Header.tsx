"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { SignedIn, SignedOut, SignInButton, SignUpButton, UserButton } from "@clerk/nextjs";
import { MARKETING_COLORS as C, MARKETING_FONT as F } from "./tokens";
import Logo from "./Logo";

const NAV_LINKS = [
  { href: "/", label: "Home" },
  { href: "/tours", label: "Home Tours" },
  { href: "/pricing", label: "Pricing" },
  { href: "/about", label: "About" },
];

/**
 * `overlay` (homepage only): the header floats transparently over the dark
 * hero and turns solid white once the page scrolls. Every other page keeps
 * the solid sticky header.
 */
export default function Header({ overlay = false }: { overlay?: boolean }) {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    if (!overlay) return;
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [overlay]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const solid = !overlay || scrolled || open;
  const ink = solid ? C.ink : C.onDark;

  return (
    <header
      className={`${overlay ? "fixed" : "sticky"} top-0 left-0 z-50 w-full`}
      style={{
        backgroundColor: solid ? "rgba(255,255,255,0.94)" : "rgba(255,255,255,0)",
        backdropFilter: solid ? "saturate(140%) blur(12px)" : "none",
        WebkitBackdropFilter: solid ? "saturate(140%) blur(12px)" : "none",
        borderBottom: `1px solid ${solid ? C.hairlineOnLight : "rgba(255,255,255,0)"}`,
        transition: "background-color 240ms ease, border-color 240ms ease",
      }}
    >
      <div className="mx-auto flex h-[68px] w-full max-w-7xl items-center justify-between px-5 sm:px-8 lg:px-12">
        <Link href="/" aria-label="Evalative home" className="mk-press">
          <Logo onDark={!solid} />
        </Link>

        <nav aria-label="Main navigation" className="hidden items-center gap-9 md:flex">
          {NAV_LINKS.map((link) => {
            const active = pathname === link.href;
            return (
              <Link
                key={link.href}
                href={link.href}
                aria-current={active ? "page" : undefined}
                className="link-sweep text-[14px]"
                style={{ fontFamily: F.sans, color: ink, fontWeight: active ? 600 : 500, transition: "color 240ms ease" }}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        <div className="hidden items-center gap-6 md:flex">
          <SignedOut>
            <SignInButton mode="modal">
              <button type="button" className="link-sweep text-[14px]" style={{ fontFamily: F.sans, color: ink, fontWeight: 500 }}>
                Log in
              </button>
            </SignInButton>
            <SignUpButton mode="modal">
              <button
                type="button"
                className="mk-btn min-h-[40px] px-5 text-[14px] font-semibold"
                style={{ fontFamily: F.sans, borderRadius: 2, backgroundColor: solid ? C.ink : C.gold, color: solid ? C.white : C.ink, transition: "background-color 240ms ease, color 240ms ease, transform 160ms cubic-bezier(.23,1,.32,1)" }}
              >
                Try it free
              </button>
            </SignUpButton>
          </SignedOut>
          <SignedIn>
            <Link href="/dashboard" className="link-sweep text-[14px]" style={{ fontFamily: F.sans, color: ink, fontWeight: 500 }}>
              Dashboard
            </Link>
            <UserButton afterSignOutUrl="/" />
          </SignedIn>
        </div>

        <button
          type="button"
          className="mk-press -mr-2 flex h-11 w-11 flex-col items-center justify-center gap-[5px] md:hidden"
          aria-label={open ? "Close menu" : "Open menu"}
          aria-expanded={open}
          aria-controls="mobile-menu"
          onClick={() => setOpen((v) => !v)}
        >
          <span style={{ width: 22, height: 1.5, background: ink, transition: "transform 200ms ease", transform: open ? "translateY(6.5px) rotate(45deg)" : "none" }} />
          <span style={{ width: 22, height: 1.5, background: ink, transition: "opacity 150ms ease", opacity: open ? 0 : 1 }} />
          <span style={{ width: 22, height: 1.5, background: ink, transition: "transform 200ms ease", transform: open ? "translateY(-6.5px) rotate(-45deg)" : "none" }} />
        </button>
      </div>

      {open && (
        <nav id="mobile-menu" aria-label="Main navigation" className="flex flex-col px-5 pb-6 sm:px-8 md:hidden" style={{ backgroundColor: C.white }}>
          {NAV_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              aria-current={pathname === link.href ? "page" : undefined}
              onClick={() => setOpen(false)}
              className="py-3 text-[16px]"
              style={{ fontFamily: F.sans, color: C.ink, fontWeight: pathname === link.href ? 600 : 500, borderBottom: `1px solid ${C.hairlineOnLight}` }}
            >
              {link.label}
            </Link>
          ))}
          <SignedOut>
            <div className="mt-5 grid grid-cols-2 gap-3">
              <SignInButton mode="modal">
                <button type="button" onClick={() => setOpen(false)} className="mk-btn min-h-[48px] text-[15px] font-semibold" style={{ fontFamily: F.sans, color: C.ink, border: `1px solid ${C.ink}`, borderRadius: 2 }}>
                  Log in
                </button>
              </SignInButton>
              <SignUpButton mode="modal">
                <button type="button" onClick={() => setOpen(false)} className="mk-btn min-h-[48px] text-[15px] font-semibold" style={{ fontFamily: F.sans, color: C.white, backgroundColor: C.ink, borderRadius: 2 }}>
                  Try it free
                </button>
              </SignUpButton>
            </div>
          </SignedOut>
          <SignedIn>
            <Link href="/dashboard" onClick={() => setOpen(false)} className="py-3 text-[16px]" style={{ fontFamily: F.sans, color: C.ink, fontWeight: 500 }}>
              Dashboard
            </Link>
            <div className="mt-2 flex items-center gap-3">
              <UserButton afterSignOutUrl="/" />
              <span className="text-[14px]" style={{ fontFamily: F.sans, color: C.ink }}>
                Account
              </span>
            </div>
          </SignedIn>
        </nav>
      )}
    </header>
  );
}
