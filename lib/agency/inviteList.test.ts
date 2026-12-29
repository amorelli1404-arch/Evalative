import { expect, test } from "vitest";
import { emailsInvitations, emailsText, invitationText, invitedText } from "../../components/dashboard/personal/agency/inviteWords";
import { AgencyStateSchema, type AgencyInvitation } from "../api/agency";
import { checkInvites, readInviteList, toSend, type InviteCheck } from "./inviteList";

const NOBODY = { team: [], teams: [], invitations: [] };
function check(text: string, now: Parameters<typeof checkInvites>[1] = NOBODY): InviteCheck {
  const list = readInviteList(text, now.teams);
  if ("error" in list) throw new Error(list.error);
  return checkInvites(list, now);
}
const people = (text: string) => check(text).people.map(({ email, name, team }) => [email, name, team]);
const plain = (...names: string[]) => names.map((name) => [`${name}@example.com`, null, null]);

test("addresses on lines, with commas, or as an email program writes them, and nobody is dropped without a word", () => {
  expect(people("ann@example.com\r\n\r\n BOB@example.com \n")).toEqual(plain("ann", "bob"));
  expect(people("ann@example.com, bob@example.com; cy@example.com")).toEqual(plain("ann", "bob", "cy"));
  expect(people("ann@example.com, bob@example.com\ncy@example.com, di@example.com")).toEqual(plain("ann", "bob", "cy", "di"));
  expect(people("Emails\nann@example.com, bob@example.com\n\u200Bmailto:cy@example.com.")).toEqual(plain("ann", "bob", "cy"));
  expect(people('Ann Smith <ann@example.com>, "Lee, Bob" <bob@example.com>; Cy O\'Hara <cy@example.com>')).toEqual([["ann@example.com", "Ann Smith", null], ["bob@example.com", "Lee, Bob", null], ["cy@example.com", "Cy O'Hara", null]]);
  expect(people("1. Ann Smith - ann@example.com\n2. o'neil@example.com")).toEqual([["ann@example.com", "Ann Smith", null], ["o'neil@example.com", null, null]]);
  expect(check("ann@example.com, Bob, cy@example").leftOut).toEqual([{ line: 1, text: "Bob", reason: "There is no email address." }, { line: 1, text: "cy@example", reason: "This is not an email address." }]);
  expect([readInviteList(" ", []), readInviteList("Ann\nBob", [])].every((list) => "error" in list)).toBe(true);
});

test("rows out of a spreadsheet, with a title, column names in any order, or none at all", () => {
  const ann = ["ann@example.com", "Ann Smith", "North"];
  expect(people("Our agents\t\t\nOffice\tFull Name\tE-mail\tPhone\nNorth\tAnn Smith\tann@example.com\t555 0100\n\tBob Lee\tbob@example.com\t")).toEqual([ann, ["bob@example.com", "Bob Lee", null]]);
  expect(people('First Name [Required],Last Name [Required],Email Address [Required],Team\nAnn,Smith,ann@example.com,North\n"Bo, Jr",Kerr,bo@example.com,""')).toEqual([ann, ["bo@example.com", "Bo, Jr Kerr", null]]);
  expect(people("Ann Smith\tann@example.com\tNorth office\nBob Lee\tbob@example.com\tNorth office")).toEqual([["ann@example.com", "Ann Smith", null], ["bob@example.com", "Bob Lee", null]]);
  expect(people("Ann,Smith,ann@example.com\nBob,Lee,bob@example.com")).toEqual(plain("ann", "bob"));

  const unknown = readInviteList("Wer\tKontakt\tOrt\nAnn Smith\tann@example.com\tNorth", []);
  expect(unknown).toMatchObject({ headers: ["Wer", "Kontakt", "Ort"], mapping: { email: 1, name: null, team: null }, isUnsure: true });
  expect(readInviteList("Name,Email,Phone\nAnn Smith,ann@example.com,555 0100", [])).toMatchObject({ isUnsure: false });
});

test("who is left out and why, and teams found whatever their case", () => {
  const now = { team: [{ email: "Owner@example.com" }], teams: [{ name: "North Office" }], invitations: [{ email: "di@example.com" }] };
  const { people: found, leftOut, newTeams } = check("Email\tName\tTeam\nann@example.com\tAnn\t north  office \nowner@example.com\t\t\ndi@example.com\t\tEast\nbob@example.com\tBob\tSouth\nANN@example.com\tAnn again\t\ncy@example.com\tCy\tsouth\n\tEd Poe\tNorth Office\nbad@\t\t", now);

  expect(found.map(({ email, team, isNewTeam }) => [email, team, isNewTeam])).toEqual([["ann@example.com", "North Office", false], ["bob@example.com", "South", true], ["cy@example.com", "South", true]]);
  expect(leftOut.map(({ line, text, reason }) => `${line} ${text}: ${reason}`)).toEqual(["3 owner@example.com: Works here already.", "4 di@example.com: Invited already.", "6 ann@example.com: Twice in the list, first on line 2.", "8 Ed Poe, North Office: There is no email address.", "9 bad@: This is not an email address."]);
  expect(newTeams).toEqual(["South"]);
  expect([true, false].map((addTeams) => toSend(found, addTeams).map(({ team }) => team))).toEqual([["North Office", "South", "South"], ["North Office", null, null]]);
});

test("an older server says nothing about emails, which is not the same as email being off", () => {
  const invitation = { id: "i1", email: "ann@example.com", created_at: "2026-12-29T10:00:00Z", expires_at: "2027-01-28T10:00:00Z" };
  const older = { agency: null, role: null, contact: {}, team: [], invitations: [invitation], invitations_for_you: [], seat_limit: 10, seats_used: 1 };
  const sent = { ...invitation, name: "Ann Smith", team_id: "t1", email_status: "sent", email_sent_at: "2026-12-29T10:00:05Z", email_problem: null, can_send_again: false };

  expect(AgencyStateSchema.parse(older).sends_invitations).toBeUndefined();
  expect(AgencyStateSchema.parse(older).invitations).toEqual([{ ...invitation, name: null, team_id: null, email_status: null, email_sent_at: null, email_problem: null, can_send_again: false }]);
  expect(AgencyStateSchema.parse({ ...older, sends_invitations: false, invitations: [sent] })).toMatchObject({ sends_invitations: false, invitations: [sent] });
});

test("an office's address is never taken for a person's, a stray quote swallows nobody, and a column that was not used is asked about", () => {
  const office = "front@example.com";
  const both = [["ann@example.com", "Ann Smith", null], ["bob@example.com", "Bob Lee", null]];
  expect(people(`Name,Office Email,Email\nAnn Smith,${office},ann@example.com\nBob Lee,${office},bob@example.com`)).toEqual(both);
  const roster = `Member Name\tOffice Name\tOffice Email\tMember Email\nAnn Smith\tNorth\t${office}\tann@example.com\nBob Lee\tNorth\t${office}\tbob@example.com`;
  expect(people(roster)).toEqual(both.map(([email, name]) => [email, name, "North"]));
  expect(readInviteList(roster, [])).toMatchObject({ mapping: { email: 3, name: 0, team: 1 }, isUnsure: true });

  expect(people('Name\tEmail\tTeam\n"Ace Lee\tace@example.com\tNorth\nBob "Bo" Ray\tbob@example.com\tNorth\n"Cy ""C"" Orr"\tcy@example.com\t"South\nBay"\n"Di\tdi@example.com\t')).toEqual([
    ["ace@example.com", '"Ace Lee', "North"], ["bob@example.com", 'Bob "Bo" Ray', "North"], ["cy@example.com", 'Cy "C" Orr', "South Bay"], ["di@example.com", '"Di', null],
  ]);

  const bare = "Ann Smith\tann@example.com\tnorth\nBob Lee\tbob@example.com\tNorth";
  expect(readInviteList(bare, [{ name: "North" }])).toMatchObject({ mapping: { email: 1, name: 0, team: 2 }, isUnsure: false });
  expect(readInviteList(bare, [])).toMatchObject({ headers: ["Column 1: Ann Smith", "Column 2: ann@example.com", "Column 3: north"], mapping: { name: 0, team: null }, isUnsure: true });
  expect(people(`Name,Email (Office),Email (Personal)\nAnn Smith,${office},ann@example.com\nBob Lee,${office},bob@example.com`)).toEqual(both);

  // Typed by hand: a row without its last cell, a stray quote, somebody without an address in the first row.
  const north = { ...NOBODY, teams: [{ name: "North" }] };
  const found = (text: string) => { const { people: some, leftOut } = check(text, north); return [some.map(({ email, name, team }) => [email, name, team]), leftOut.map(({ text: left }) => left)]; };
  expect(found("Ann Smith,ann@example.com,North\nBob Lee,bob@example.com")).toEqual([[["ann@example.com", "Ann Smith", "North"], both[1]], []]);
  expect(found('Name,Email,Team\n"Ann Smith,ann@example.com,North\nBob Lee,bob@example.com,')).toEqual([[["ann@example.com", '"Ann Smith', "North"], both[1]], []]);
  expect(found("Cy Orr\t\tNorth\nAnn Smith\tann@example.com\tNorth\nBob Lee\tbob@example.com\t")).toEqual([[["ann@example.com", "Ann Smith", "North"], both[1]], ["Cy Orr, North"]]);
  expect(found("Ann Smith ann@example.com, North\nbob@example.com (Bob Lee)")).toEqual([[["ann@example.com", "Ann Smith", "North"], both[1]], []]);
  expect(found("Ann Smith ann@example.com, Di\ncy@example.com, bob@example.com")).toEqual([[both[0], ...plain("cy", "bob")], ["Di"]]);
  // Somebody above the first address is not a column name.
  for (const cy of ["Cy Orr\tcy(at)example.com", "Cy Orr\tno address yet", "Cy Orr\tno email yet"]) expect(found(`${cy}\nAnn Smith\tann@example.com\nBob Lee\tbob@example.com`)).toEqual([both, [expect.stringMatching(/^Cy Orr, /)]]);
  for (const who of ["Joe Mailer", "Cy Orr - no email yet"]) expect(found(`${who}\nann@example.com\nbob@example.com`)).toEqual([plain("ann", "bob"), [who]]);
  expect(readInviteList("Ann Smith\tann@example.com\t555 0100", [])).toMatchObject({ mapping: { name: 0 }, isUnsure: false });
});

test("what is said about the emails is what the server answered", () => {
  const one = (email: string, change: Partial<AgencyInvitation>): AgencyInvitation => ({ id: email, email, created_at: "2026-12-29T12:00:00Z", expires_at: "2027-01-28T12:00:00Z", name: null, team_id: null, email_status: "sent", email_sent_at: "2026-12-29T12:00:00Z", email_problem: null, can_send_again: false, ...change });
  const waiting = one("cy@example.com", { email_status: "waiting", email_sent_at: null });
  const refused = one("di@example.com", { email_status: "failed", email_problem: "refused", can_send_again: true });
  const invitations = [one("ann@example.com", {}), one("bob@example.com", {}), waiting, refused, one("earlier@example.com", {})];
  const state = AgencyStateSchema.parse({ agency: null, role: null, contact: {}, team: [], invitations, invitations_for_you: [], seat_limit: null, seats_used: 6, sends_invitations: true });

  expect(invitedText({ state, invited: 4, already_here: 1, already_invited: 0 }, ["Ann@example.com", "bob@example.com", "cy@example.com", "di@example.com"]))
    .toBe("4 people are invited. 2 emails were sent, 1 goes out over the next few days, and 1 could not be sent. 1 person already works here.");
  expect([[one("ann@example.com", {})], [waiting], [one("ann@example.com", { email_status: null })], [waiting, waiting]].map((some) => emailsText(some, true)))
    .toEqual(["The email was sent.", "The email goes out in the next few days.", "Let them know yourself.", "2 emails go out over the next few days."]);
  // An agency that waits to be deleted emails nobody, so nothing is promised.
  expect(emailsInvitations({ ...state, deletion_requested_at: "2026-12-29T12:00:00Z" })).toBe(false);
  expect(emailsText([waiting], false)).toBe("Let them know yourself.");
  expect(invitationText(waiting, true)).toBe("Email waiting to go out.");
  expect(invitationText(waiting, false)).toMatch(/^Invited, not joined yet\. Open until Jan 28\.$/);
  expect(invitationText(refused, true)).toBe("The email could not be sent. Check the address, or let them know yourself.");
  expect(invitationText({ ...refused, email_problem: "too_many" }, true)).toBe("This address got several invitations already. Let the person know yourself.");
  expect(invitationText({ ...refused, email_problem: "no_answer" }, true)).toBe("The email could not be sent. Send it again, or let them know yourself.");
});
