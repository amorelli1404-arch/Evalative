import { describe, expect, test } from "vitest";
import { addressErrors, joinAddress, splitAddress } from "./addressLine";

const AUSTIN = { street: "123 Main St", city: "Austin", state: "TX", zip: "78701" };

describe("splitAddress reads a whole address", () => {
  test.each([
    ["123 Main St, Austin, TX 78701"],
    ["  123  Main St ,Austin,tx   78701 "],
    ["123 Main St, Austin, Texas 78701"],
    ["123 Main St, Austin, TX, 78701"],
    ["123 Main St, Austin, TX 78701, USA"],
    ["123 Main St, Austin, TX 78701, United States"],
    ["123 Main St\nAustin, TX 78701"],
  ])("%s", (text) => {
    expect(splitAddress(text)).toEqual({ parts: AUSTIN, isComplete: true });
  });

  test("keeps a unit with the street", () => {
    expect(splitAddress("1011 W 23rd St, Apt 307, Austin, TX 78705").parts.street).toBe("1011 W 23rd St, Apt 307");
    expect(splitAddress("1011 W 23rd St, #307, Austin, TX 78705").isComplete).toBe(true);
  });

  test("tells a state from a city of the same name", () => {
    expect(splitAddress("350 5th Ave, New York, NY 10118").parts).toMatchObject({ city: "New York", state: "NY" });
    expect(splitAddress("350 5th Ave, New York, New York 10118").parts).toMatchObject({ city: "New York", state: "NY" });
    expect(splitAddress("1 Elm St, Washington, DC 20001").parts).toMatchObject({ city: "Washington", state: "DC" });
    expect(splitAddress("1 Elm St, Charleston, West Virginia 25301").parts).toMatchObject({ city: "Charleston", state: "WV" });
  });

  test("keeps the longer ZIP code", () => {
    expect(splitAddress("123 Main St, Austin, TX 78701-1234")).toEqual({ parts: { ...AUSTIN, zip: "78701-1234" }, isComplete: true });
  });
});

describe("splitAddress never looks up a guess", () => {
  test("without commas it suggests where the city starts, to be checked", () => {
    expect(splitAddress("5500 Grand Lake Dr San Antonio TX 78244")).toEqual({
      parts: { street: "5500 Grand Lake Dr", city: "San Antonio", state: "TX", zip: "78244" },
      isComplete: false,
    });
  });

  test("a comma after the city only is still a guess", () => {
    expect(splitAddress("5500 Grand Lake Dr San Antonio, TX 78244")).toMatchObject({ parts: { street: "5500 Grand Lake Dr", city: "San Antonio" }, isComplete: false });
  });

  test.each([
    ["123 Main St", { street: "123 Main St", city: "", state: "", zip: "" }],
    ["123 Main Ct", { street: "123 Main Ct", city: "", state: "", zip: "" }],
    ["123 Main St Austin TX", { street: "123 Main St", city: "Austin", state: "TX", zip: "" }],
    ["123 Main St, Austin", { street: "123 Main St", city: "Austin", state: "", zip: "" }],
    ["123 Main St, Austin, TX", { street: "123 Main St", city: "Austin", state: "TX", zip: "" }],
    ["123 Main St, 78701", { street: "123 Main St", city: "", state: "", zip: "78701" }],
    ["123 Main St, Apt 4, TX 78701", { street: "123 Main St, Apt 4", city: "", state: "TX", zip: "78701" }],
    ["350 5th Ave, New York 10118", { street: "350 5th Ave", city: "", state: "NY", zip: "10118" }],
    ["", { street: "", city: "", state: "", zip: "" }],
  ])("%s keeps what it can and is not complete", (text, parts) => {
    expect(splitAddress(text)).toEqual({ parts, isComplete: false });
  });

  test("an extra part that is not a unit is asked about", () => {
    expect(splitAddress("123 Main St, Hyde Park, Austin, TX 78701").isComplete).toBe(false);
  });

  test.each([["Main St, Austin, TX 78701"], ["5th Ave, New York, NY 10001"], ["W 23rd St, Austin, TX 78705"], ["42nd St, New York, NY 10036"]])("no house number: %s", (text) => {
    expect(splitAddress(text).isComplete).toBe(false);
  });

  test.each([["100 Elm St, Port Washington 11050"], ["100 Elm St, West New York 07093"], ["100 Elm St, Austin Texas 78701"]])("a city that ends in a state's name: %s", (text) => {
    expect(splitAddress(text).isComplete).toBe(false);
  });

  test.each([["12-34 56th St, Queens, NY 11101"], ["N6W23001 Bluemound Rd, Waukesha, WI 53188"], ["123A Main St, Austin, TX 78701"], ["1 E 5th St, Austin, TX 78701"]])("unusual house numbers are fine: %s", (text) => {
    expect(splitAddress(text).isComplete).toBe(true);
  });
});

describe("addressErrors", () => {
  test("nothing to fix in a whole address", () => {
    expect(addressErrors(AUSTIN)).toEqual({});
  });

  test("names each missing part", () => {
    expect(Object.keys(addressErrors({ street: "", city: " ", state: "", zip: "787" }))).toEqual(["street", "city", "state", "zip"]);
    expect(addressErrors({ ...AUSTIN, street: "Main St" })).toEqual({ street: "Start with the house number." });
  });
});

test("joinAddress leaves out what is missing", () => {
  expect(joinAddress(AUSTIN)).toBe("123 Main St, Austin, TX 78701");
  expect(joinAddress({ street: "123 Main St", city: "", state: "TX", zip: "" })).toBe("123 Main St, TX");
});
