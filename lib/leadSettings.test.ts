import { describe, expect, it } from "vitest";
import { hasPromise, iframeCode, officeHoursText, readZips } from "../components/dashboard/personal/leads/leadSettingsText";

describe("the lead settings", () => {
  it("writes the website code with the agency's name safe inside the attribute", () => {
    expect(iframeCode("https://www.evalative.com", "abc-123_X", 'Doe & "Sons" <Realty>')).toBe(
      '<iframe src="https://www.evalative.com/inquiry/abc-123_X" title="Contact Doe &amp; &quot;Sons&quot; &lt;Realty&gt;" style="width:100%;height:880px;border:0"></iframe>',
    );
  });

  it("warns about a time or a price in the reply, and not about the default text", () => {
    const promises = ["We call you within 15 minutes.", "You hear from us in an hour.", "We will call tomorrow.", "Homes from $450,000", "Our fee is 2.5%", "We are here until 5:30 PM.", "We reply within one business day."];
    promises.forEach((text) => expect(hasPromise(text), text).toBe(true));
    const plain = ["We received your message", "Hello,\n\nThank you for contacting {agency}. We received your message and passed it to {agent}.\n\n{agency}", "See 1200 Main Street and our 3 offices."];
    plain.forEach((text) => expect(hasPromise(text), text).toBe(false));
  });

  it("says office hours in one line and reads ZIP codes in any order of separators", () => {
    const open = { opens: "09:00", closes: "17:00" };
    expect(officeHoursText([open, open, open, open, open, { opens: "10:00", closes: "12:30" }, null])).toBe("Mon to Fri 9:00 AM to 5:00 PM, Sat 10:00 AM to 12:30 PM");
    expect(readZips("90210, 90211\n90210;10001")).toEqual({ zips: ["90210", "90211", "10001"] });
    expect(readZips("9021")).toHaveProperty("problem");
  });
});
