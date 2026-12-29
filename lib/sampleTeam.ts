/** lib/sampleTeam.ts: the made-up people of the sample agency (lib/sampleAgency.ts). The first one is the reader, an owner. */

import { SAMPLE_BRANDING } from "./sampleAgency";

export interface SampleMember {
  id: string;
  name: string;
}

export const SAMPLE_AGENCY_ID = "sample-agency";
export const ALEX: SampleMember = { id: "sample-member-1", name: SAMPLE_BRANDING.contact_name ?? "Alex Sample" };
export const CASEY: SampleMember = { id: "sample-member-2", name: "Casey Example" };
export const ROBIN: SampleMember = { id: "sample-member-3", name: "Robin Specimen" };
export const SAMPLE_TEAM: readonly SampleMember[] = [ALEX, CASEY, ROBIN];
