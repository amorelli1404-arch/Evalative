/**
 * components/BrandWordmark.tsx
 *
 * The official Evalative wordmark: the supplied artwork with its white
 * background removed, never redrawn or recoloured. Its navy is unreadable on
 * the dark workspace, so `onDark` sets it on a light plate that also gives it
 * its clear space. A plain <img> so the same mark prints in reports.
 */

/** Size of public/brand/evalative-wordmark.png; the proportions are always kept. */
const ARTWORK = { width: 1266, height: 273 } as const;
const PLATE_COLOR = "#F4F6F9";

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
  const image = (
    // eslint-disable-next-line @next/next/no-img-element -- next/image is lazy and would be missing from a printed report
    <img src="/brand/evalative-wordmark.png" alt={alt} width={width} height={height} className="block max-w-none" style={{ width, height }} />
  );
  if (!onDark) return <span className={`inline-block ${className}`}>{image}</span>;
  return (
    <span className={`inline-block ${className}`} style={{ backgroundColor: PLATE_COLOR, padding: `${Math.round(height * 0.4)}px ${Math.round(height * 0.6)}px`, borderRadius: 4 }}>
      {image}
    </span>
  );
}
