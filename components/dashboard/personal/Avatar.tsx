import { COLORS, TYPE } from "../theme";

/** The user's photo, or the first letter of the workspace's name. Decorative: the text beside it says whose it is. */
export default function Avatar({ name, photoUrl, size }: { name: string | null; photoUrl: string | null; size: number }) {
  const frame = { width: size, height: size, borderRadius: "var(--ws-radius)" } as const;
  if (photoUrl) {
    // eslint-disable-next-line @next/next/no-img-element -- an object URL for a file in this browser
    return <img src={photoUrl} alt="" width={size} height={size} className="ws-enter shrink-0 object-cover" style={frame} />;
  }
  return (
    <span aria-hidden="true" className="shrink-0 inline-flex items-center justify-center" style={{ ...frame, ...TYPE.subTitle, fontSize: Math.round(size * 0.45), lineHeight: 1, color: COLORS.accent, backgroundColor: COLORS.accentSoft }}>
      {Array.from(name ?? "Your")[0].toUpperCase()}
    </span>
  );
}
