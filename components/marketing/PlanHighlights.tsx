import { whenServiceIsOn } from "../../lib/api/config";
import { PLAN_MAX_AGENTS } from "../../lib/plan";
import ChapterBackdrop from "./chapters/ChapterBackdrop";
import LineReveal from "./motion/LineReveal";

/**
 * components/marketing/PlanHighlights.tsx
 *
 * What the plan holds, on /pricing below the sheet (page/pricing-page.css):
 * the heading on one photo, then six groups in the order an agent works.
 * Every line is something the dashboard does today; most can be seen in the
 * sample dashboard, the shared workspace only with an account.
 */

interface PlanGroup {
  id: string;
  title: string;
  lines: readonly { title: string; body: string }[];
}

const PLAN_GROUPS: readonly PlanGroup[] = [
  {
    id: "price-a-listing",
    title: "Price a listing",
    lines: [
      { title: "Comparable sales", body: "Type in the homes that sold nearby, or import them from a CSV file you have the right to use." },
      { title: "Comparables you can explain", body: "Set one rate for each difference. Every adjustment shows its reason, so your client can follow it." },
      { title: "A value range", body: "It comes from your adjusted sales, with a rating of how strong the evidence is." },
      { title: "Three list prices", body: "You set them. See how each one compares with the sales." },
      { title: "Seller net sheet", body: "Show your client what they keep at each price, after the costs of selling." },
      { title: "Listing presentation", body: "Approve the valuation, and the whole case is on paper, with your agency's name and logo and your contact details. Print it or save it as a PDF." },
      { title: "Send the presentation as a link", body: "Your client opens it in a browser, with no account. You choose when it expires and can turn it off any time." },
    ],
  },
  {
    id: "run-the-pipeline",
    title: "Run the pipeline",
    lines: [
      { title: "Unanswered leads move on", body: "Leads from your website go to an agent with a timer. If nobody answers in time, the next agent gets it." },
      { title: "Clients", body: "How to reach them, what they want to do and the next step." },
      { title: "Listings", body: "Every listing from lead to closed, with its next task, list price and days on market." },
      { title: "See which listings need a price review", body: "Active listings that have been on the market longer than the local median are listed for you, with the figures behind them." },
      { title: "Stay in touch with past clients", body: "Import your closed deals. Evalative tells you when there is a reason to call, and drafts the message for you to send." },
      { title: "Client update", body: "A report on your client's properties for the month. You print it or save it, and pass it on." },
      { title: "Property report", body: "One property on paper, with the figures and where they come from." },
    ],
  },
  {
    id: "know-what-to-do-next",
    title: "Know what to do next",
    lines: [
      { title: "Today's list", body: "The first page shows what is due or overdue: next steps with clients, tasks for your listings and your own follow-ups." },
      { title: "Opportunities", body: "What you could act on, from your own records and the files you import. For example a lead without a valuation, or a listing that ended without a sale." },
      { title: "Evidence and a next step", body: "Each opportunity says why it is there. You can assign it to an agent, save it or dismiss it." },
    ],
  },
  {
    id: "know-your-market",
    title: "Know your market",
    lines: [
      { title: "Market medians", body: "Worked out from the sales your agency imports." },
      { title: "Sources and dates", body: "Each figure shows the sales it comes from and their dates." },
      { title: "What has changed", body: "After each import you see the new sales, new listings and price changes since the file before." },
      { title: "Market report", body: "One page about an area, with your agency's name and logo, to print or save as a PDF." },
    ],
  },
  {
    id: "advise-investors",
    title: "Advise investors",
    lines: [
      { title: "Deal Analyzer", body: "Cap rate and cash flow for a rental property, from the numbers you enter." },
      { title: "Scenarios", body: "Change the price, the rent or the mortgage rate, and compare the results." },
      { title: "Investor report", body: "The deal and its numbers, ready to print or save as a PDF." },
    ],
  },
  {
    id: "agency-workspace",
    title: "Your agency's workspace",
    lines: [
      { title: `Up to ${PLAN_MAX_AGENTS} agents`, body: "The owner counts as one of them. A bigger agency can have more, with custom pricing. Each agent has their own login, and everyone sees the same clients, listings and valuations." },
      { title: "Your branding", body: "Set your agency's name and logo once. They are printed on your listing presentations, property reports, investor reports, market reports and client updates. Each agent can add their own contact details." },
      { title: "Monthly summary", body: "An owner sees the valuations approved, presentations created and listings won this month and the month before." },
      { title: "Know what each agent brings in", body: "Enter your deals, splits and costs. See what the agency keeps, by agent and by month. Only owners see it." },
      { title: "Your data is yours", body: "Download clients, leads, listings, valuations and opportunities as CSV files whenever you want. An owner can download all the agency's records in Settings." },
      { title: "Restore", body: "Bring back a client, listing or valuation for 30 days after you remove it." },
    ],
  },
];

/** What the plan does not do, so that nobody has to ask after a demo. */
const PLAN_LIMITS: readonly { title: string; body: string }[] = [
  { title: "No MLS connection", body: "You bring the sales, typed in or as a CSV file, and confirm that you have the right to use them." },
  { title: "Not an appraisal", body: "A valuation is a comparative market analysis that you prepare. A lender or a court won't accept it as an appraisal." },
  whenServiceIsOn(
    { title: "Limited property lookups", body: "You can look up a property by its address. Each account can keep a limited number of these properties, and the number of lookups is limited each month." },
    { title: "No address lookups", body: "You enter the property's details yourself. Evalative doesn't look up addresses." },
  ),
];

function Group({ id, title, lines }: PlanGroup) {
  return (
    <section aria-labelledby={`plan-${id}`} className="plan-group">
      <h3 id={`plan-${id}`} className="title title--sm">
        {title}
      </h3>
      <ul role="list">
        {lines.map((line) => (
          <li key={line.title}>
            <b>{line.title}</b>
            <p>{line.body}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function PlanHighlights() {
  return (
    <section data-hour="late" data-theme="ink" aria-labelledby="plan-highlights-title" className="chapter mk-focus-dark pricing-detail">
      <div className="pricing-detail__open">
        <ChapterBackdrop photo="facade" />
        <div className="wrap pricing-head">
          <h2 id="plan-highlights-title" className="title">
            <LineReveal text="Everything in the plan" start="top 98%" />
          </h2>
          <p className="lede">From the first meeting with your client to a closed listing.</p>
        </div>
      </div>
      <div className="pricing-detail__plans">
        <div className="wrap">
          {PLAN_GROUPS.map((group) => (
            <Group key={group.id} {...group} />
          ))}
          <Group id="limits" title="What it doesn't do" lines={PLAN_LIMITS} />
        </div>
      </div>
    </section>
  );
}
