/**
 * lib/agency/room.ts
 *
 * How much of its room an agency uses, in words for its owners. The server
 * counts and refuses (core/agency_records.py); it tells owners only, and one
 * from before this says nothing. Then nothing is shown.
 */

import type { AgencyRoom } from "../api/agency";

const MEGABYTE = 1_000_000;
/** From here on owners are told. */
const NEARLY_FULL_PERCENT = 80;
const FULL_PERCENT = 100;
/** Less than this holds hardly any client or listing. The server never passes its limit, so the size alone would stay at 99%. */
const HARDLY_ANY_BYTES = 10_000;

/** The part that is used, by records or by size, whichever is larger. Rounded down, so it is never called full early. */
export function roomPercent({ records, record_limit: recordLimit, bytes, byte_limit: byteLimit }: AgencyRoom): number {
  return Math.floor(Math.max((records * 100) / recordLimit, (bytes * 100) / byteLimit));
}

function megabytesText(bytes: number): string {
  if (bytes > 0 && bytes < MEGABYTE) return "less than 1";
  return Math.floor(bytes / MEGABYTE).toLocaleString("en-US");
}

/** "Room used: 8,200 of 10,000 records and 31 of 40 MB." */
export const roomUsedText = ({ records, record_limit: recordLimit, bytes, byte_limit: byteLimit }: AgencyRoom): string =>
  `Room used: ${records.toLocaleString("en-US")} of ${recordLimit.toLocaleString("en-US")} records and ${megabytesText(bytes)} of ${megabytesText(byteLimit)} MB.`;

export interface RoomWarning {
  title: string;
  /** New work is refused, or nearly all of it. */
  isFull: boolean;
}

/** Null while there is room enough, and where the room is not known. */
export function roomWarning(room: AgencyRoom | null | undefined): RoomWarning | null {
  if (room == null) return null;
  const percent = roomPercent(room);
  if (percent < NEARLY_FULL_PERCENT) return null;
  const isFull = percent >= FULL_PERCENT || room.byte_limit - room.bytes < HARDLY_ANY_BYTES;
  return { title: `Your agency's workspace is ${isFull ? "full" : `${percent}% full`}.`, isFull };
}
