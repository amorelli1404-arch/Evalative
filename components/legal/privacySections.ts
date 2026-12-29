import { whenServiceIsOn } from "../../lib/api/config";
import type { LegalSection } from "../marketing/page/LegalDocument";

/**
 * components/legal/privacySections.ts
 *
 * The text of the Privacy Policy. Where it depends on whether homes can be
 * looked up by address, both wordings stand here, the one for a site with the
 * account service first (lib/api/config.ts). Payments are not live, so they
 * are written as future ("once the paid plan opens"). What is stored and who is
 * sent an address must match evalative-backend (schema/, services/).
 */

/** The day the policy changed. Set the first one to the day the service is switched on. */
export const PRIVACY_UPDATED = whenServiceIsOn("December 29, 2026", "December 23, 2026");

export const PRIVACY_SECTIONS: LegalSection[] = [
  {
    heading: "Overview",
    body: [
      whenServiceIsOn(
        "Evalative (\"we\", \"us\") provides automated property evaluations. Results come from a home you add by its address, from a sample home, or from numbers you type in yourself. This policy explains what information we collect when you use our site and service, how we use it, and the choices you have. It applies to evalative.com and the app itself.",
        "Evalative (\"we\", \"us\") provides automated property evaluations. It is a working prototype: today every result comes from a sample home, sample market data or numbers you type in yourself. This policy explains what information we collect when you use our site and service, how we use it, and the choices you have. It applies to evalative.com and the app itself.",
      ),
    ],
  },
  {
    heading: "Information we collect",
    body: [
      `Account information: ${whenServiceIsOn("your name, if you give one, your email address, and the sign-in details", "your email address and the sign-in details")} handled by our sign-in provider. Once paid plans open, billing details will be handled by a payment processor, and we won't store full card numbers ourselves.`,
      whenServiceIsOn(
        "Homes you add by address: the address, the figures we find for it, and what you save about that home: your mortgage balance and rate, the decisions you run, alerts and group names.",
        "Property information you submit: details you enter about a property, such as an address or answers about its condition, where a feature asks for them.",
      ),
      ...whenServiceIsOn(
        [
          "Agency workspaces: the agency's name, logo and contact details, each member's name and contact details for reports, the names, if given, and email addresses of people who are invited, and the clients, listings, valuations, tasks, reports and figures that members add or bring in from their browser. Client records can hold a client's name, contact details and income.",
          "Messages to an agency: when you write to an agency through its Evalative form or website, we store your contact details and message for that agency. Resend delivers any automatic reply. Spam is deleted after 30 days, other messages when the agency deletes them.",
        ],
        [] as string[],
      ),
      "Technical data: our hosting provider handles your IP address and browser details to deliver the site. We don't track which pages you view or which features you use.",
      ...whenServiceIsOn(
        ["Error reports: when a page of the dashboard or our service fails, we record the kind of error, the page and where in our code it happened. The report holds no name, address or anything you typed, and we delete it after 90 days."],
        [] as string[],
      ),
    ],
  },
  {
    heading: "How we use your information",
    body: [
      whenServiceIsOn(
        "To look up the homes you add, work out your evaluations, keep their figures up to date and check the alerts you set.",
        "To generate your property evaluations. When monthly updates and the decision journal launch, also to update your figures and keep your journal.",
      ),
      "To answer support requests and, once the paid plan opens, to run your subscription, including billing and renewals.",
      "To send you service updates. Any marketing email would be opt-in, with an unsubscribe link in every message.",
    ],
  },
  {
    heading: "How Evalative makes money",
    body: [
      "Evalative plans to earn money from subscriptions once the paid plan opens. We don't sell homes, loans or renovations, and we don't take commissions or referral fees.",
    ],
  },
  {
    heading: "Data sources & third parties",
    body: [
      whenServiceIsOn(
        "When you add a home by its address, we send the address to RentCast, a US property data company, and the address or its map location to the U.S. Census Bureau. We send the map location to a flood map service run by FEMA or, if that is unavailable, by Esri, a mapping company. We don't send them your name or email address. We also use published figures from sources such as Freddie Mac, the Federal Housing Finance Agency and the Bureau of Labor Statistics, which need no information about you.",
        "Today we don't look up addresses. When real property data is switched on, we plan to send the address you enter to RentCast, a US property data company, and the address or its map location to the U.S. Census Bureau and to a flood map service run by FEMA or, if that is unavailable, by Esri, a mapping company. We also plan to use published figures from Freddie Mac, the Federal Housing Finance Agency and the Bureau of Labor Statistics, which need no information about you. We'll update this policy before any of this starts.",
      ),
      whenServiceIsOn(
        "We use standard infrastructure providers for hosting, our database and sign-in, and will use a payment processor once the paid plan opens. These providers process data on our behalf under their own security and confidentiality obligations, and none of them receive your information for their own marketing use.",
        "We use standard infrastructure providers for hosting and sign-in, and will use a payment processor once the paid plan opens. These providers process data on our behalf under their own security and confidentiality obligations, and none of them receive your information for their own marketing use.",
      ),
      ...whenServiceIsOn(
        ["If you choose email notifications, we send your email address to Resend, which delivers them. If you turn on browser notifications, your browser's maker delivers them, without any content."],
        [] as string[],
      ),
      ...whenServiceIsOn(
        ["If an agency invites you, we send your email address, the agency's name and its office email, if it has one, to Resend, which delivers the invitation."],
        [] as string[],
      ),
      ...whenServiceIsOn(
        ["An agent can send a client a private link to a listing presentation. Anyone who has the link can open it until it expires or the agent turns it off. Mortgage payoff and net proceeds are left out unless the agent includes them."],
        [] as string[],
      ),
      whenServiceIsOn(
        "The dashboards load a photo from Unsplash and map tiles from OpenStreetMap. Both see your IP address when you open those views, and OpenStreetMap sees the area the map shows, which is the one around the home you have open.",
        "The sample dashboard loads a photo from Unsplash and map tiles from OpenStreetMap, which see your IP address when you open those views.",
      ),
    ],
  },
  {
    heading: "Data retention",
    body: [
      whenServiceIsOn(
        "We keep your account information and the homes you add by address for as long as your account is active. When you remove a home, its figures, decisions and alerts are deleted with it. Outside an agency workspace, reports you save in the dashboard stay in your own browser until you remove them. A client, listing or valuation you remove there is kept in your browser for 30 days so you can bring it back, and is cleared the next time you open the dashboard after that. If you delete your account, we remove your personal information and the property data we hold for you within a reasonable period, except, once the paid plan opens, limited billing records we're required to keep for legal or tax purposes.",
        "We keep your account information for as long as your account is active. Today we don't store your evaluations. Once we do, we'll keep them for the same time. If you delete your account, we remove your personal information and any property data we hold within a reasonable period, except, once the paid plan opens, limited billing records we're required to keep for legal or tax purposes.",
      ),
      ...whenServiceIsOn(
        ["What members add to an agency workspace belongs to the agency. Everyone in the agency can see it, unless an owner has chosen that agents see only their own clients and work. Then an agent sees their own, a manager sees their team's, and an owner sees everything. Colleagues who work on the same home both see that home's details. Imported market sales, what is decided about ended listings, watched areas and new leads that nobody has taken are seen by everyone. The commissions, agent splits, pay and costs entered under Agent profit are an exception: only the agency's owners can see them. What members add stays with the agency when a member leaves or deletes their account. A record that is removed can be brought back for 30 days. After that, its content is deleted. A deal, split or cost removed from Agent profit is deleted right away."],
        [] as string[],
      ),
      ...whenServiceIsOn(
        ["An invitation to an agency, with the name and email address in it, is deleted 90 days after it was used, withdrawn or ran out."],
        [] as string[],
      ),
    ],
  },
  {
    heading: "Your rights & choices",
    body: [
      "You can access, correct, or delete your account information at any time from your account settings, or by contacting us. Depending on where you live, you may have additional rights over your personal data under applicable privacy law. Reach out and we'll help.",
    ],
  },
  {
    heading: "EU/UK/EEA users: GDPR rights",
    body: [
      "If you're in the EU, UK, or EEA, you have the right to access, rectify, erase, or restrict our processing of your personal data, to object to processing, and to receive your data in a portable format. Where we rely on your consent (for example, marketing email), you can withdraw it at any time without affecting processing done before the withdrawal.",
      "Our legal basis for processing is: performance of our contract with you (generating evaluations and, once the paid plan opens, running your subscription), our legitimate interest in operating and improving the product, and your consent where noted above (marketing email).",
      "If you believe we haven't handled your data properly, you have the right to lodge a complaint with your local data protection authority.",
      "Where your data is transferred outside the EU/UK/EEA (for example, to infrastructure providers, or to a payment processor once the paid plan opens), we rely on appropriate safeguards such as Standard Contractual Clauses.",
    ],
  },
  {
    heading: "Cookies & analytics",
    body: [
      whenServiceIsOn(
        "We use essential cookies to keep you logged in. Homes you add by address are kept in your account on our servers, with their mortgage balance and rate, group names, alerts and the decisions you run. The records of an agency workspace are kept on our servers too, and photos stay in your browser. Outside an agency workspace, everything else you enter in a dashboard (other figures you change for those homes, homes you type in yourself, names, income, contact details, notes and photos) is saved in your own browser. Anyone who uses the same browser can see what is saved there, and it stays until you remove it or clear this site's data, even if you delete your account. We don't run analytics or a newsletter today, and we don't use third-party ad-tracking cookies. If we add analytics, we'll update this policy first.",
        "We use essential cookies to keep you logged in. What you enter in a dashboard (homes, names, figures, income, contact details, notes and photos) is saved in your own browser, not on our servers. Anyone who uses the same browser can see it, and it stays until you remove it or clear this site's data, even if you delete your account. We don't run analytics or a newsletter today, and we don't use third-party ad-tracking cookies. If we add analytics, we'll update this policy first.",
      ),
      "Questions you type into \"Ask a question\" are matched with ready answers in your browser. They aren't sent to us, and they're gone when you close the tab.",
    ],
  },
  {
    heading: "Security",
    body: [
      "Connections to Evalative are encrypted with HTTPS, and we follow standard practices to protect stored data. No system is perfectly secure, but we treat your property and account data as sensitive by default.",
    ],
  },
  {
    heading: "Children's privacy",
    body: ["Evalative is not directed to children under 16, and we don't knowingly collect information from them."],
  },
  {
    heading: "Changes to this policy",
    body: ["If we make material changes to this policy, we'll post the update here and adjust the date above."],
  },
  {
    heading: "Contact us",
    body: ["Questions about this policy or your data can be sent to privacy@evalative.com."],
  },
];
