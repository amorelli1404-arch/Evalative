import { expect, test } from "vitest";
import { AgencyStateSchema } from "../api/agency";
import { roomPercent, roomUsedText, roomWarning } from "./room";

const room = (records: number, megabytes: number) => ({ records, record_limit: 10_000, bytes: megabytes * 1_000_000, byte_limit: 40_000_000 });

test("the room an agency has left: the larger of the two counts, owners hear of it from 80%, and a service that does not say is no empty workspace", () => {
  const live = { agency: null, role: null, contact: {}, team: [], invitations: [], invitations_for_you: [], seat_limit: 10, seats_used: 0 };

  expect(AgencyStateSchema.parse(live).room).toBeUndefined();
  expect(roomUsedText(room(8_200, 31.4))).toBe("Room used: 8,200 of 10,000 records and 31 of 40 MB.");
  expect(roomUsedText(room(3, 0.2))).toBe("Room used: 3 of 10,000 records and less than 1 of 40 MB.");
  expect([roomPercent(room(8_200, 31)), roomPercent(room(100, 36))]).toEqual([82, 90]);
  expect([null, undefined, room(7_999, 31.9)].map(roomWarning)).toEqual([null, null, null]);
  expect([room(8_000, 1), room(9_999, 1), room(10_000, 1), room(10_400, 1), room(100, 39.98), room(100, 39.995)].map((one) => roomWarning(one)?.isFull)).toEqual([false, false, true, true, false, true]);
  expect(roomWarning(room(8_200, 31))?.title).toBe("Your agency's workspace is 82% full.");
});
