import { describe, expect, test } from "vitest";
import type { AgencyState } from "../api/agency";
import { setupSteps } from "./setupSteps";

const OWNER = { id: "p1", name: "Ann", email: "ann@example.com", role: "owner", joined_at: "2026-12-01T00:00:00Z", is_you: true } as const;
const AGENT = { ...OWNER, id: "p2", name: "Ben", email: "ben@example.com", role: "agent", is_you: false } as const;
const INVITATION = { id: "i1", email: "cy@example.com", created_at: "2026-12-01T00:00:00Z", expires_at: "2026-12-31T00:00:00Z" };
const NEW_AGENCY: AgencyState = {
  agency: { id: "a1", agency_name: "Harbor Realty" },
  role: "owner",
  contact: {},
  team: [OWNER],
  invitations: [],
  invitations_for_you: [],
  seat_limit: 5,
  seats_used: 1,
};
const doneOf = (state: AgencyState, valuationCount: number) => setupSteps(state, valuationCount).map(({ key, isDone }) => [key, isDone]);

describe("setupSteps", () => {
  test("gives a new owner three open steps", () => {
    expect(doneOf(NEW_AGENCY, 0)).toEqual([["logo", false], ["invite", false], ["valuation", false]]);
  });

  test("counts a logo, an open invitation or a second person, and a valuation as done", () => {
    const withLogo: AgencyState = { ...NEW_AGENCY, agency: { id: "a1", agency_name: "Harbor Realty", logo: "data:image/png;base64,AA==" } };
    const allDone = [["logo", true], ["invite", true], ["valuation", true]];

    expect(doneOf({ ...withLogo, invitations: [INVITATION] }, 1)).toEqual(allDone);
    expect(doneOf({ ...withLogo, team: [OWNER, AGENT] }, 1)).toEqual(allDone);
  });

  test("shows nothing to an agent, or to somebody without an agency", () => {
    expect(setupSteps({ ...NEW_AGENCY, role: "agent" }, 0)).toEqual([]);
    expect(setupSteps({ ...NEW_AGENCY, agency: null, role: null }, 0)).toEqual([]);
    expect(setupSteps(null, 0)).toEqual([]);
  });
});
