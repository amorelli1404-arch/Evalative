/**
 * components/BrandWordmark.tsx
 *
 * The official Evalative wordmark: the supplied artwork with its white
 * background removed, never redrawn. Its navy is unreadable on the dark
 * workspace, so `onDark` shows the same artwork in the workspace's light ink,
 * straight on the surface. A plain <img> so the same mark prints in reports.
 */

/** Size of public/brand/evalative-wordmark.png; the proportions are always kept. */
const ARTWORK = { width: 1266, height: 273 } as const;
/** Turns the one-color artwork into a soft white; its shape and transparency are untouched. */
const LIGHT_INK = "brightness(0) invert(0.94)";

interface BrandWordmarkProps {
  /** Height of the lettering in pixels. */
  height?: number;
  onDark?: boolean;
  /** Empty when a link or heading around it already names the site. */
  alt?: string;
  className?: string;
}

export default function BrandWordmark({ height = 20, onDark = false, alt = "Evalative", className = "" }: BrandWordmarkProps) {
  const width = Math.round((height * ARTWORK.width) / ARTWORK.height);
  return (
    <span className={`inline-block ${className}`}>
      {/* eslint-disable-next-line @next/next/no-img-element -- next/image is lazy and would be missing from a printed report */}
      <img src="/brand/evalative-wordmark.png" alt={alt} width={width} height={height} className="block max-w-none" style={{ width, height, filter: onDark ? LIGHT_INK : undefined }} />
    </span>
  );
}
