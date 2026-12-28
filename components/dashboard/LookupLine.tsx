"use client";

/**
 * components/dashboard/LookupLine.tsx
 *
 * The source line under figures looked up for one address, at RentCast or on
 * FEMA's flood map. Neither sends a date of its own, so the line says that
 * its date is the day of the lookup.
 */

import { lookupNote } from "../../lib/lookups";
import { SourceLine, type SourceLineProps } from "./states";

export default function LookupLine({ limitation = null, asOf = null, isDemo = false, ...rest }: SourceLineProps) {
  return <SourceLine {...rest} asOf={asOf} isDemo={isDemo} limitation={isDemo ? limitation : lookupNote(limitation, asOf)} />;
}
