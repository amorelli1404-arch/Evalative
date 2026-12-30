/**
 * components/dashboard/workspace/icons.tsx
 *
 * The workspace's line icons, one weight on one 24-unit grid. Always
 * decorative: the control beside the icon carries the name.
 */

import type { ReactNode } from "react";

const HOUSE = <path d="M3 10.5 12 4l9 6.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />;
const LENS = <><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4.5 4.5" /></>;

const PATHS = {
  home: HOUSE,
  overview: LENS,
  dashboard: HOUSE,
  clients: <><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c.4-4 3-6 6.5-6s6.1 2 6.5 6M15.5 4.9a3.5 3.5 0 0 1 0 6.2M17.5 14.3c2.3.7 3.7 2.6 4 5.7" /></>,
  pipeline: <><path d="M5 3v18M5 5.5h14v8H5" /><path d="M9 9.5h6" /></>,
  valuations: <><path d="M4 11.5V4h7.5l8.5 8.5-7.5 7.5z" /><path d="M8 8v.01" /></>,
  opportunities: <><circle cx="12" cy="12" r="8.5" /><circle cx="12" cy="12" r="4" /><path d="M12 12v.01" /></>,
  assistant: <><path d="M4 5h16v11h-8.5L7 20v-4H4z" /><path d="M8 9h8M8 12.5h5" /></>,
  deals: <><rect x="5" y="3.5" width="14" height="17" rx="1.5" /><path d="M8.5 7.5h7M8.5 12v.01M12 12v.01M15.5 12v.01M8.5 16v.01M12 16v.01M15.5 16v.01" /></>,
  listings: <><path d="M5 3v18M5 5.5h14v8H5" /><path d="M9 9.5h6" /></>,
  settings: <><circle cx="12" cy="8.5" r="3.8" /><path d="M4.5 20c.6-4 3.6-6 7.5-6s6.9 2 7.5 6" /></>,
  help: <><circle cx="12" cy="12" r="8.5" /><path d="M9.6 9.6a2.5 2.5 0 1 1 3.6 2.3c-.8.4-1.2.9-1.2 1.8M12 16.6v.01" /></>,
  properties: <><rect x="3.5" y="4" width="7" height="7" rx="1" /><rect x="13.5" y="4" width="7" height="7" rx="1" /><rect x="3.5" y="14" width="7" height="6" rx="1" /><rect x="13.5" y="14" width="7" height="6" rx="1" /></>,
  market: <path d="M3.5 19.5h17M5 15l4.5-4.5 3.5 3.5L19.5 7" />,
  scenarios: <path d="M4 7h10M18 7h2M4 17h4M12 17h8M16 4.5v5M10 14.5v5" />,
  reports: <><path d="M6.5 3.5h8l3.5 3.5v13.5h-11.5z" /><path d="M14.5 3.5V7H18M9.5 12.5h5M9.5 16h5" /></>,
  search: <><circle cx="10.5" cy="10.5" r="6" /><path d="m15 15 5 5" /></>,
  sidebar: <><rect x="3.5" y="4.5" width="17" height="15" rx="1.5" /><path d="M9.5 4.5v15" /></>,
  switcher: <path d="m8 9.5 4-4 4 4M8 14.5l4 4 4-4" />,
  pin: <path d="M9 4h6l-1 6 3 3v1.5H7V13l3-3zM12 14.5V20" />,
  camera: <><path d="M4 8h3.5L9 5.5h6L16.5 8H20v11H4z" /><circle cx="12" cy="13" r="3.2" /></>,
  grip: <path d="M9 6.5v.01M15 6.5v.01M9 12v.01M15 12v.01M9 17.5v.01M15 17.5v.01" />,
  up: <path d="m7 14 5-5 5 5" />,
  down: <path d="m7 10 5 5 5-5" />,
  cards: <><rect x="4" y="4.5" width="16" height="6" rx="1" /><rect x="4" y="13.5" width="16" height="6" rx="1" /></>,
  table: <path d="M4 6.5h16M4 12h16M4 17.5h16" />,
  arrow: <path d="M5 12h14M13 6l6 6-6 6" />,
  close: <path d="m6.5 6.5 11 11M17.5 6.5l-11 11" />,
  print: <path d="M7 8.5V4h10v4.5M7 16.5H4v-8h16v8h-3M7 14h10v6H7z" />,
  chevron: <path d="m9 6 6 6-6 6" />,
  key: <><circle cx="8" cy="15.5" r="4" /><path d="m11 12.5 8-8M15.5 8l2.5 2.5" /></>,
  cash: <><rect x="3" y="6.5" width="18" height="11" rx="1.5" /><circle cx="12" cy="12" r="2.6" /><path d="M6.5 12v.01M17.5 12v.01" /></>,
  check: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  plus: <path d="M12 5v14M5 12h14" />,
} satisfies Record<string, ReactNode>;

export type IconName = keyof typeof PATHS;

export function Icon({ name, size = 18, strokeWidth = 1.6, className = "" }: { name: IconName; size?: number; strokeWidth?: number; className?: string }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={`shrink-0 ${className}`}>
      {PATHS[name]}
    </svg>
  );
}
