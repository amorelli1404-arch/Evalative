import Wordmark from "./brand/Wordmark";
import { WORDMARK_INK, WORDMARK_LIGHT } from "./brand/outlines";

/**
 * components/marketing/Logo.tsx
 *
 * The logo of the header and the footer: the team's wordmark alone, navy on
 * light ground and off-white on dark.
 */
export default function Logo({
  onDark = false,
  height = 25,
  compactBelow480 = false,
}: {
  onDark?: boolean;
  /** Height of the lettering in px, from the top of the "l" to the foot. */
  height?: number;
  /** Below 480px show only the "E"; the header uses it while its chapter label shows. */
  compactBelow480?: boolean;
}) {
  return (
    <span className="logo" style={{ color: onDark ? WORDMARK_LIGHT : WORDMARK_INK }}>
      <Wordmark height={height} weight={12} className={compactBelow480 ? "max-[479px]:hidden" : undefined} />
      {compactBelow480 ? <Wordmark mark="E" height={height} weight={12} className="min-[480px]:hidden" /> : null}
    </span>
  );
}
