import { describe, expect, it, vi } from "vitest";
import {
  COMPANY_EMAIL, INQUIRY_FIELDS, MESSAGE_MAX_LENGTH, checkInquiry, inquiryDestination, inquiryMailto, inquiryText, sendInquiry,
  type InquiryDraft,
} from "./inquiry";

const PROFESSIONAL: InquiryDraft = {
  name: "Pat Example", email: "pat@example.com", company: "Example Realty", teamSize: "2 to 5", monthlyAnalyses: "11 to 50",
};

describe("what the forms ask", () => {
  it("asks a professional for the six things sales needs, only the message being optional", () => {
    expect(INQUIRY_FIELDS.professionals.map((field) => field.name)).toEqual(["name", "email", "company", "teamSize", "monthlyAnalyses", "message"]);
    for (const kind of ["professionals", "report"] as const) {
      expect(INQUIRY_FIELDS[kind].filter((field) => field.isOptional).map((field) => field.name)).toEqual(["message"]);
    }
  });
});

describe("checkInquiry", () => {
  it("passes a complete inquiry and leaves out what was not filled in", () => {
    const { values, errors } = checkInquiry("professionals", { ...PROFESSIONAL, message: "   " });
    expect(errors).toEqual({});
    expect(values).toEqual(PROFESSIONAL);
  });

  it("names every field that is missing", () => {
    expect(Object.keys(checkInquiry("professionals", {}).errors)).toEqual(["name", "email", "company", "teamSize", "monthlyAnalyses"]);
    expect(Object.keys(checkInquiry("report", {}).errors)).toEqual(["name", "email", "decision"]);
  });

  it("refuses an email address nobody could answer", () => {
    for (const email of ["pat", "pat@", "pat@example", "pat @example.com"]) {
      expect(checkInquiry("professionals", { ...PROFESSIONAL, email }).errors.email, email).toMatch(/email address like/);
    }
  });

  it("refuses a choice that is not on the list, and a text that is too long", () => {
    expect(checkInquiry("professionals", { ...PROFESSIONAL, teamSize: "a million" }).errors.teamSize).toBeDefined();
    expect(checkInquiry("professionals", { ...PROFESSIONAL, message: "a".repeat(MESSAGE_MAX_LENGTH + 1) }).errors.message).toMatch(/under 1000/);
  });

  it("keeps a name on one line, so it cannot add lines of its own", () => {
    expect(checkInquiry("professionals", { ...PROFESSIONAL, name: " Pat\r\nBcc: someone@example.com " }).values.name).toBe("Pat Bcc: someone@example.com");
  });
});

describe("inquiryDestination", () => {
  it("uses the form service when one is set", () => {
    expect(inquiryDestination("https://forms.example.com/abc", "sales@example.com")).toEqual({ by: "service", url: "https://forms.example.com/abc" });
  });

  it("never posts a visitor's details to an address that is not secure", () => {
    for (const endpoint of ["http://forms.example.com/abc", "javascript:alert(1)", "not a url", ""]) {
      expect(inquiryDestination(endpoint, "sales@example.com"), endpoint).toEqual({ by: "email", address: "sales@example.com" });
    }
  });

  it("falls back to the company's published address", () => {
    expect(inquiryDestination(undefined, undefined)).toEqual({ by: "email", address: COMPANY_EMAIL });
    expect(inquiryDestination(undefined, "not an address")).toEqual({ by: "email", address: COMPANY_EMAIL });
  });
});

describe("the prepared email", () => {
  it("has every answer on a line of its own, then the message", () => {
    expect(inquiryText("professionals", { ...PROFESSIONAL, message: "Two offices.\nCall in the morning." })).toBe(
      "Name: Pat Example\nBusiness email: pat@example.com\nCompany name: Example Realty\nNumber of team members: 2 to 5\nEstimated property analyses a month: 11 to 50\n\nTwo offices.\nCall in the morning.",
    );
  });

  it("cannot be bent by what was typed", () => {
    const link = inquiryMailto("professionals", { ...PROFESSIONAL, company: "A&B?cc=x@example.com" }, "sales@example.com");
    const url = new URL(link);
    expect(url.pathname).toBe("sales@example.com");
    expect(Array.from(url.searchParams.keys())).toEqual(["subject", "body"]);
    expect(url.searchParams.get("body")).toContain("Company name: A&B?cc=x@example.com");
  });
});

describe("sendInquiry", () => {
  const send = (response: () => Promise<Response>) => vi.fn<typeof fetch>(response);

  it("says yes only when the service accepted it", async () => {
    const service = send(async () => new Response("{}", { status: 200 }));
    expect(await sendInquiry("https://forms.example.com/abc", "professionals", PROFESSIONAL, service)).toBe(true);
    const [url, init] = service.mock.calls[0];
    expect(url).toBe("https://forms.example.com/abc");
    expect(JSON.parse(String(init?.body))).toEqual({ subject: "Evalative for real estate professionals", about: "professionals", ...PROFESSIONAL });
  });

  it("says no when the service refuses or cannot be reached", async () => {
    expect(await sendInquiry("https://forms.example.com/abc", "report", {}, send(async () => new Response("", { status: 422 })))).toBe(false);
    expect(await sendInquiry("https://forms.example.com/abc", "report", {}, send(async () => { throw new TypeError("offline"); }))).toBe(false);
  });
});
