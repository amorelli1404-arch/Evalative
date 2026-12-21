import { MARKETING_FONT as F } from "./tokens";

/**
 * components/marketing/Logo.tsx
 *
 * Header/footer lockup. The mark is a line drawing of the building in
 * public/logo.png (stepped tower of vertical rules), redrawn as an SVG so
 * it stays sharp and can take any colour.
 */
export function LogoMark({ color = "currentColor", size = 26 }: { color?: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" fill="none" aria-hidden="true">
      <g stroke={color} strokeWidth="1.6" strokeLinecap="square">
        <path d="M4 25V15h4" />
        <path d="M4 18h4M4 21h4" />
        <path d="M9 25V7M12 25V5.5M15 25V4.5" />
        <path d="M15 4.5 22 8v17" />
        <path d="M18.5 25V12.5" />
        <path d="M2 25.5h24" />
      </g>
    </svg>
  );
}

export default function Logo({
  color,
  onDark = false,
  compactBelow480 = false,
}: {
  color?: string;
  onDark?: boolean;
  /** Below 480px show only the mark (the wordmark stays for screen readers); the header uses it while its chapter label shows. */
  compactBelow480?: boolean;
}) {
  const c = color ?? (onDark ? "#F7F5EF" : "#1A1A1A");
  return (
    <span className="inline-flex items-center gap-2.5" style={{ color: c }}>
      <LogoMark color={onDark ? "#D4AF37" : c} />
      <span
        className={compactBelow480 ? "max-[479px]:sr-only" : undefined}
        style={{ fontFamily: F.display, fontWeight: 600, fontSize: "21px", letterSpacing: "0.01em", lineHeight: 1 }}
      >
        Evalative
      </span>
    </span>
  );
}
