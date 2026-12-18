"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { SignedIn, SignedOut, SignInButton, UserButton } from "@clerk/nextjs";
import { MARKETING_COLORS as C, MARKETING_FONT as F } from "./tokens";
import Logo from "./Logo";

/**
 * Homepage anchors are written as "/#..." so they work from every page.
 * /tours is a static HTML rewrite, so it needs a plain <a> (hard
 * navigation), never next/link.
 */
type NavLink = { href: string; label: string; plain?: boolean };

const NAV_LINKS: NavLink[] = [
  { href: "/#how-it-works", label: "How it works" },
  { href: "/tours", label: "Tours demo", plain: true },
  { href: "/#roadmap", label: "Roadmap" },
  { href: "/#pricing", label: "Pricing" },
  { href: "/about", label: "About" },
];

const CTA_HREF = "/#demo";
const CTA_LABEL = "Try the sample";

function NavAnchor({ link, className, style, onClick, current }: { link: NavLink; className: string; style: CSSProperties; onClick?: () => void; current: boolean }) {
  const common = { className, style, onClick, "aria-current": current ? ("page" as const) : undefined };
  return link.plain ? (
    <a href={link.href} {...common}>
      {link.label}
    </a>
  ) : (
    <Link href={link.href} {...common}>
      {link.label}
    </Link>
  );
}

/**
 * components/marketing/Header.tsx (shared by every page)
 *
 * `overlay` (homepage only): the header floats transparently over the dark
 * hero and turns opaque white with a hairline after 24px of scroll. Every
 * other page renders the solid sticky header.
 *
 * The auth cluster has a fixed width so Clerk's late client render can't
 * shift the nav (design brief §2.15). Clerk's SignUpButton lives in the
 * Pricing section's Free card only.
 */
export default function Header({ overlay = false }: { overlay?: boolean }) {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const pathname = usePathname();
  const toggleRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!overlay) return;
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [overlay]);

  /** Close the menu; return focus to the toggle unless the user is moving on (a link was chosen). */
  const closeMenu = useCallback((returnFocus: boolean) => {
    setOpen(false);
    if (!returnFocus) return;
    requestAnimationFrame(() => {
      const toggle = toggleRef.current;
      if (toggle && document.activeElement !== toggle) toggle.focus();
    });
  }, []);

  useEffect(() => {
    if (!open) return;
    // Move focus into the menu when it opens.
    const first = menuRef.current?.querySelector<HTMLElement>("a, button");
    first?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeMenu(true);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, closeMenu]);

  // Close the menu if the viewport grows past the mobile breakpoint.
  useEffect(() => {
    if (!open) return;
    const mq = window.matchMedia("(min-width: 768px)");
    const onChange = () => mq.matches && setOpen(false);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [open]);

  const solid = !overlay || scrolled || open;
  const ink = solid ? C.ink : C.onDark;

  return (
    <header
      className={`${overlay ? "fixed" : "sticky"} left-0 top-0 z-50 w-full ${solid ? "" : "mk-focus-dark"}`}
      style={{
        // Opaque when solid (not translucent), transparent over the hero.
        backgroundColor: solid ? C.white : "rgba(255,255,255,0)",
        borderBottom: `1px solid ${solid ? C.hairlineOnLight : "rgba(255,255,255,0)"}`,
        transition: "background-color 200ms ease, border-color 200ms ease",
      }}
    >
      <div className="mx-auto flex h-14 w-full max-w-[1200px] items-center justify-between gap-6 px-5 sm:px-8 md:h-[68px] lg:px-12">
        <Link href="/" aria-label="Evalative home" className="mk-press inline-flex min-h-[44px] shrink-0 items-center">
          <Logo onDark={!solid} />
        </Link>

        <nav aria-label="Main" className="hidden items-center gap-7 lg:gap-8 md:flex">
          {NAV_LINKS.map((link) => {
            const active = !link.href.includes("#") && pathname === link.href;
            return (
              <NavAnchor
                key={link.href}
                link={link}
                current={active}
                className="link-sweep inline-flex min-h-[44px] items-center whitespace-nowrap text-[14px]"
                style={{ fontFamily: F.sans, color: ink, fontWeight: active ? 600 : 500, transition: "color 200ms ease" }}
              />
            );
          })}
        </nav>

        <div className="hidden shrink-0 items-center gap-4 md:flex">
          {/* Fixed-width auth slot: empty until Clerk loads, same width after. */}
          <div className="flex w-[160px] items-center justify-end gap-4">
            <SignedOut>
              <SignInButton mode="modal">
                <button type="button" className="link-sweep inline-flex min-h-[44px] items-center text-[14px]" style={{ fontFamily: F.sans, color: ink, fontWeight: 500 }}>
                  Log in
                </button>
              </SignInButton>
            </SignedOut>
            <SignedIn>
              <Link href="/dashboard" className="link-sweep inline-flex min-h-[44px] items-center text-[14px]" style={{ fontFamily: F.sans, color: ink, fontWeight: 500 }}>
                Dashboard
              </Link>
              <UserButton afterSignOutUrl="/" />
            </SignedIn>
          </div>
          <Link
            href={CTA_HREF}
            className="mk-btn inline-flex min-h-[44px] items-center whitespace-nowrap px-5 text-[14px] font-semibold"
            style={{
              fontFamily: F.sans,
              borderRadius: 2,
              backgroundColor: solid ? C.ink : C.gold,
              color: solid ? C.white : C.ink,
              border: `1px solid ${solid ? C.ink : C.gold}`,
            }}
          >
            {CTA_LABEL}
          </Link>
        </div>

        <button
          ref={toggleRef}
          type="button"
          className="mk-press -mr-2 flex h-11 w-11 flex-col items-center justify-center gap-[5px] md:hidden"
          aria-label={open ? "Close menu" : "Open menu"}
          aria-expanded={open}
          aria-controls="mobile-menu"
          onClick={() => (open ? closeMenu(true) : setOpen(true))}
        >
          <span aria-hidden="true" style={{ width: 22, height: 1.5, background: ink, transition: "transform 200ms ease", transform: open ? "translateY(6.5px) rotate(45deg)" : "none" }} />
          <span aria-hidden="true" style={{ width: 22, height: 1.5, background: ink, transition: "opacity 150ms ease", opacity: open ? 0 : 1 }} />
          <span aria-hidden="true" style={{ width: 22, height: 1.5, background: ink, transition: "transform 200ms ease", transform: open ? "translateY(-6.5px) rotate(-45deg)" : "none" }} />
        </button>
      </div>

      {open && (
        <nav
          id="mobile-menu"
          ref={menuRef}
          aria-label="Main"
          className="flex max-h-[calc(100dvh-56px)] flex-col overflow-y-auto px-5 pb-6 sm:px-8 md:hidden"
          style={{ backgroundColor: C.white, borderTop: `1px solid ${C.hairlineOnLight}` }}
        >
          {NAV_LINKS.map((link) => {
            const active = !link.href.includes("#") && pathname === link.href;
            return (
              <NavAnchor
                key={link.href}
                link={link}
                current={active}
                onClick={() => closeMenu(false)}
                className="flex min-h-[48px] items-center text-[16px]"
                style={{ fontFamily: F.sans, color: C.ink, fontWeight: active ? 600 : 500, borderBottom: `1px solid ${C.hairlineOnLight}` }}
              />
            );
          })}
          <div className="mt-5 grid grid-cols-2 gap-3">
            <SignedOut>
              <SignInButton mode="modal">
                <button
                  type="button"
                  onClick={() => closeMenu(false)}
                  className="mk-btn min-h-[48px] text-[15px] font-semibold"
                  style={{ fontFamily: F.sans, color: C.ink, border: `1px solid ${C.ink}`, borderRadius: 2 }}
                >
                  Log in
                </button>
              </SignInButton>
            </SignedOut>
            <SignedIn>
              <Link
                href="/dashboard"
                onClick={() => closeMenu(false)}
                className="mk-btn inline-flex min-h-[48px] items-center justify-center text-[15px] font-semibold"
                style={{ fontFamily: F.sans, color: C.ink, border: `1px solid ${C.ink}`, borderRadius: 2 }}
              >
                Dashboard
              </Link>
            </SignedIn>
            <Link
              href={CTA_HREF}
              onClick={() => closeMenu(false)}
              className="mk-btn col-start-2 inline-flex min-h-[48px] items-center justify-center text-[15px] font-semibold"
              style={{ fontFamily: F.sans, color: C.white, backgroundColor: C.ink, border: `1px solid ${C.ink}`, borderRadius: 2 }}
            >
              {CTA_LABEL}
            </Link>
          </div>
          <SignedIn>
            <div className="mt-4 flex min-h-[44px] items-center gap-3">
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
