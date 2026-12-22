import Link from "next/link";
import DisclaimerBanner from "../legal/DisclaimerBanner";
import TrustBadges from "../marketing/TrustBadges";
import { COLORS, TYPE } from "./theme";

const LINKS = [
  { label: "About", href: "/about" },
  { label: "Pricing", href: "/pricing" },
  { label: "FAQ", href: "/faq" },
  { label: "Terms", href: "/terms" },
  { label: "Privacy", href: "/privacy" },
];

/** The site footer's links, assurances and disclaimer, in the workspace's own colors. */
export default function WorkspaceFooter() {
  return (
    <footer className="ws-root ws-frame-width w-full mt-10 mb-20 lg:mb-0 px-4 lg:px-4 pt-8 pb-8" style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-8 gap-y-3 mb-8">
        <nav aria-label="Footer navigation" className="flex flex-wrap gap-x-6 gap-y-2">
          {LINKS.map((link) => <Link key={link.href} href={link.href} className="ws-link" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{link.label}</Link>)}
        </nav>
        <span style={{ ...TYPE.caption, color: COLORS.inkFaint }}>© {new Date().getFullYear()} Evalative</span>
      </div>
      <div className="mb-8"><TrustBadges variant="dark" /></div>
      <DisclaimerBanner variant="full" onDark />
    </footer>
  );
}
