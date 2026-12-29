/**
 * lib/addressLine.ts
 *
 * Reads a US address typed or pasted on one line into the parts a lookup
 * needs. Every lookup costs money and an account has few of them, so an
 * address is only complete when nothing about it was guessed. Anything else
 * gives back what could be read, for the reader to check and fill in.
 */

import { STATE_CODES, STATE_TRADE_WAGES, isStateCode } from "./kitchenRenovation/stateLabor";

export interface AddressParts {
  street: string;
  city: string;
  /** Two letters, or empty. */
  state: string;
  zip: string;
}
export const EMPTY_ADDRESS: AddressParts = { street: "", city: "", state: "", zip: "" };

export interface ReadAddress {
  parts: AddressParts;
  /** Every part was there and none was guessed. */
  isComplete: boolean;
}

const COUNTRY = /[\s,]+(usa|u\.s\.a\.|us|united states( of america)?)$/i;
const ZIP_AT_END = /[\s,]+(\d{5}(?:-\d{4})?)$/;
const ZIP = /^\d{5}(-\d{4})?$/;
const CODE_AT_END = /[\s,]+([a-z]{2})$/i;
const UNIT = /^(#|(apt|apartment|unit|suite|ste|bldg|building|floor|fl|lot|trailer|trlr|room|rm|ph|penthouse)\b)/i;
const STREET_WORDS = new Set(
  "aly alley ave avenue blvd boulevard cir circle ct court cv cove dr drive hwy highway ln lane loop pass path pike pkwy parkway pl place plz plaza rd road row run sq square st street ter terrace trl trail way".split(" "),
);
/** "123 Main St North": the end of the street, and no town. */
const DIRECTION = /^(n|s|e|w|ne|nw|se|sw|north|south|east|west|northeast|northwest|southeast|southwest)\.?$/i;
/** The longest city names have about this many words. */
const MAX_CITY_WORDS = 4;

/** Longest first, so West Virginia is not read as Virginia. */
const STATE_NAMES = STATE_CODES.map((code) => ({ code, name: STATE_TRADE_WAGES[code].name.toLowerCase() })).sort((a, b) => b.name.length - a.name.length);

/** A number that is not a numbered street: "123", "12-34" or "N6W23001", but not "5th". */
const HOUSE_NUMBER = /^(?!\d+(st|nd|rd|th)\b)[a-z\d/-]*\d[a-z\d/-]*\s+\S/i;

const hasDigit = (text: string): boolean => /\d/.test(text);
const trimEnd = (text: string): string => text.replace(/[\s,]+$/, "");

function takeZip(text: string): { rest: string; zip: string } {
  const match = ZIP_AT_END.exec(text);
  return match ? { rest: trimEnd(text.slice(0, match.index)), zip: match[1] } : { rest: text, zip: "" };
}

interface TakenState {
  rest: string;
  state: string;
  /** False for a name with no comma before it: Port Washington is a city, not Port in Washington. */
  isSure: boolean;
}

/** `canBeCode`: "123 Main Ct" on its own ends in a street word, not in Connecticut. */
function takeState(text: string, canBeCode: boolean): TakenState {
  const code = CODE_AT_END.exec(text);
  if (code && canBeCode && isStateCode(code[1].toUpperCase())) return { rest: trimEnd(text.slice(0, code.index)), state: code[1].toUpperCase(), isSure: true };
  const lower = text.toLowerCase();
  const named = STATE_NAMES.find(({ name }) => lower.endsWith(name) && /[\s,]/.test(lower.charAt(lower.length - name.length - 1)));
  if (!named) return { rest: text, state: "", isSure: false };
  const before = text.slice(0, text.length - named.name.length);
  return { rest: trimEnd(before), state: named.code, isSure: before.trimEnd().endsWith(",") };
}

/** Without a comma the city probably starts after the last street word. Only ever a suggestion. */
function suggestCity(text: string): Pick<AddressParts, "street" | "city"> {
  const words = text.split(" ");
  const last = words.reduce((found, word, index) => (index >= 2 && STREET_WORDS.has(word.toLowerCase().replace(/\.$/, "")) ? index : found), -1);
  const city = last < 0 ? [] : words.slice(last + 1);
  const isStreetEnd = DIRECTION.test(city.join(" ")) || UNIT.test(city.join(" "));
  if (city.length === 0 || city.length > MAX_CITY_WORDS || isStreetEnd || city.some(hasDigit)) return { street: text, city: "" };
  return { street: words.slice(0, last + 1).join(" "), city: city.join(" ") };
}

function takeCity(text: string): Pick<AddressParts, "street" | "city"> & { isSure: boolean } {
  const pieces = text.split(",").map((piece) => piece.trim()).filter(Boolean);
  if (pieces.length < 2) return { ...suggestCity(pieces[0] ?? ""), isSure: false };
  const last = pieces[pieces.length - 1];
  if (UNIT.test(last) || hasDigit(last)) return { street: pieces.join(", "), city: "", isSure: false };
  return { street: pieces.slice(0, -1).join(", "), city: last, isSure: pieces.slice(1, -1).every((piece) => UNIT.test(piece)) };
}

export function splitAddress(text: string): ReadAddress {
  const line = trimEnd(text.replace(/[\r\n]+/g, ", ").replace(/\s+/g, " ").trim()).replace(COUNTRY, "");
  const { rest: beforeZip, zip } = takeZip(line);
  const { rest, state, isSure: isStateSure } = takeState(beforeZip, zip !== "" || beforeZip.includes(","));
  const { street, city, isSure } = takeCity(rest);
  // "123 Main St Austin TX": the state was left alone above, but after a city it can only be one.
  const late = state === "" && !isSure && city.includes(" ") ? takeState(city, true) : { rest: city, state };
  const parts = { street, city: late.rest, state: late.state, zip };
  return { parts, isComplete: isStateSure && isSure && Object.keys(addressErrors(parts)).length === 0 };
}

export function joinAddress({ street, city, state, zip }: AddressParts): string {
  return [street, city, [state, zip].filter(Boolean).join(" ")].map((piece) => piece.trim()).filter(Boolean).join(", ");
}

/** What is wrong with each part, in the order they are asked for. */
export function addressErrors({ street, city, state, zip }: AddressParts): Partial<Record<keyof AddressParts, string>> {
  return {
    ...(!street.trim() ? { street: "Enter the street address." } : !HOUSE_NUMBER.test(street.trim()) && { street: "Start with the house number." }),
    ...(!city.trim() && { city: "Enter the city." }),
    ...(!isStateCode(state) && { state: "Choose the state." }),
    ...(!ZIP.test(zip.trim()) && { zip: "Enter the 5-digit ZIP code." }),
  };
}
