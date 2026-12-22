import { COLORS } from "../theme";

/** The outline of a floor plan behind the welcome panel. Decoration only. */
export default function FloorPlan() {
  return (
    <svg aria-hidden="true" viewBox="0 0 360 260" width="360" height="260" fill="none" stroke={COLORS.lineStrong} strokeWidth="1" className="no-print absolute -z-10 -right-14 -top-10 hidden sm:block" style={{ opacity: 0.55 }}>
      <path d="M20 20h320v220H210v-60h-60v60H20z" />
      <path d="M26 26h308v208h-118v-60h-72v60H26z" />
      <path d="M150 26v70M150 126v48M150 110h40M220 110h114M220 26v44M220 98v12M26 150h64M118 150h32" />
      <path d="M150 96a30 30 0 0 1 30 30M90 150a28 28 0 0 1 28-28M220 70a28 28 0 0 0-28 28" strokeDasharray="3 4" />
      <path d="M270 110v124M270 172h64" />
    </svg>
  );
}
