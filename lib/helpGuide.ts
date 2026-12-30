/**
 * lib/helpGuide.ts
 *
 * The words of the Help page (components/dashboard/help/HelpView.tsx): the
 * way from a first meeting to a priced listing, and the common questions.
 * Only what the dashboard does today.
 */

import { COMPANY_EMAIL } from "./inquiry";
import type { WorkspaceViewKey } from "./workspaceNav";

/** Where a button leads: a page, or a valuation that starts empty. */
export type HelpTarget = WorkspaceViewKey | "new_valuation";

export interface HelpStep {
  title: string;
  detail: string;
  action: string;
  opens: HelpTarget;
}

export const HELP_STEPS: readonly HelpStep[] = [
  { title: "Add your client", detail: "Save their name, how to reach them and what they want to do.", action: "Open Clients", opens: "clients" },
  { title: "Start a valuation", detail: "Enter the property and choose the client it is for.", action: "New valuation", opens: "new_valuation" },
  { title: "Work out the value range", detail: "Add homes that sold nearby, adjust for the differences, set your prices and approve the valuation.", action: "Open Valuations", opens: "valuations" },
  { title: "Create the listing", detail: "Set the list price and check what your client keeps after costs.", action: "Open Listings", opens: "listings" },
  { title: "Print the listing presentation", detail: "One report for your client, on paper or as a PDF.", action: "Open the presentation", opens: "presentation" },
];

export interface HelpQuestion {
  id: string;
  question: string;
  /** What the answer covers, in a few words. */
  about: string;
  answer: readonly string[];
  /** For somebody whose work is kept in this browser, where that changes the answer. */
  answerInBrowser?: readonly string[];
  /** In place of `answer` and `answerApart` where many people can be invited at once: whether the server emails them or not. */
  withInviteList?: Record<"emailed" | "notEmailed", Pick<HelpQuestion, "answer" | "answerApart">>;
  /** For an agency that keeps work apart, where that changes the answer. True for an agent, a manager and an owner. */
  answerApart?: readonly string[];
  link?: { label: string; opens: HelpTarget };
  /** True where an agency's service has to offer it, which an earlier version of the service does not. */
  needsRemovals?: boolean;
}

const INVITE_YOURSELF = "An owner of the agency enters the agent's email address in Settings, under Team. Evalative does not send an email, so let them know yourself. They sign up with exactly that address and find the invitation in their own Settings.";
const INVITE_BY_EMAIL = "An owner of the agency enters the agent's email address in Settings, under Team. Evalative emails them an invitation. They sign up with exactly that address and find the invitation in their own Settings.";
const INVITE_MANY = "To invite many people at once, choose Add many people there and paste a list or choose a CSV file. You see who will be invited before anything is sent.";
const NEW_AGENT_APART = "A new agent sees only their own clients and work. An owner can put them in a team and give them clients.";

export const HELP_QUESTIONS: readonly HelpQuestion[] = [
  {
    id: "kept",
    question: "Where is my work kept?",
    about: "Who can see it, and on which device",
    answer: ["Your clients, listings, valuations and reports are kept with your agency. Everyone on your team sees them, on any computer. Photos stay in this browser."],
    answerApart: [
      "Your clients, listings, valuations and reports are kept with your agency, on any computer. An agent sees only their own clients and work, a manager also their team's, and an owner everybody's.",
      "To pass work to a colleague, open the client and choose Give to. Their listings, valuations and properties go along. Colleagues who work on the same property both see its details. Photos stay in this browser.",
    ],
    answerInBrowser: ["Your clients, listings and valuations are kept in this browser, on this computer. Clearing this site's data removes them. To keep them with your agency and share them with your team, sign in to your own dashboard, then set up or join its workspace in Settings."],
    link: { label: "Open Settings", opens: "profile" },
  },
  {
    id: "invite",
    question: "How do I add an agent?",
    about: "Invitations and seats",
    answer: [INVITE_YOURSELF],
    answerApart: [
      INVITE_YOURSELF,
      NEW_AGENT_APART,
    ],
    withInviteList: {
      emailed: { answer: [INVITE_BY_EMAIL, INVITE_MANY], answerApart: [INVITE_BY_EMAIL, INVITE_MANY, NEW_AGENT_APART] },
      notEmailed: { answer: [INVITE_YOURSELF, INVITE_MANY], answerApart: [INVITE_YOURSELF, INVITE_MANY, NEW_AGENT_APART] },
    },
    answerInBrowser: ["Sign in to your own dashboard and set up your agency's workspace in Settings first. Then you invite agents there, under Team."],
    link: { label: "Open Settings", opens: "team" },
  },
  {
    id: "leads",
    question: "How do leads work?",
    about: "Who gets a new lead, and what counts as an answer",
    answer: [
      "Somebody who writes through the form on your website becomes a lead. It goes to one agent, with a time to answer. If nobody records a call, an email or a meeting in time, it goes to the next agent. After ten agents, or when none is left, the owners are told.",
      "The automatic reply does not count as an answer. An owner sets up the form, the time and the reply in Settings.",
    ],
    answerApart: [
      "Somebody who writes through the form on your website becomes a lead. If they are a client already, it goes first to whoever looks after them. Otherwise it goes to one agent, with a time to answer. If nobody records a call, an email or a meeting in time, it goes to the next agent. After ten agents, or when none is left, the owners are told.",
      "Whoever records the first contact with somebody new looks after that client from then on. The automatic reply does not count as an answer. An owner sets up the form, the time and the reply in Settings.",
    ],
    answerInBrowser: ["Leads need your agency's workspace. Sign in to your own dashboard and set it up in Settings first."],
    link: { label: "Open Leads", opens: "leads" },
  },
  {
    id: "appointment",
    question: "How do I prepare for a listing appointment?",
    about: "The brief, the home's history and the three prices",
    answer: [
      "Open the listing. While it is a lead or an appointment, Prepare for the appointment shows whether the day, the size and bedrooms, the valuation and the presentation are ready. The appointment brief puts what your records say about the home on one paper. It is for your agency only.",
      "In the valuation, comparable sales are listed with the closest first, each with one line on how it compares. Start from the value range fills the three list prices from your adjusted sales, and you can change each one. Before you approve, read the draft of the presentation and add an opening in your own words.",
    ],
    link: { label: "Open Pipeline", opens: "listings" },
  },
  {
    id: "sell-faster",
    question: "How do I keep an active listing moving?",
    about: "Showings, offers, seller updates and buyers who fit",
    answer: [
      "On the listing, record the inquiries, showings and offers under Buyer activity. Price review lists what the listing asks for next, each with its reason. Below it you see similar homes for sale, how long similar homes took to sell, and which of your clients the home may suit. These come from the files you import under Market.",
      "Seller update makes one page a week for your client. You can print it or open an email draft in your own mail program: Evalative does not send it. Buyers' names and your private notes are never on it.",
      "If a listing ends without a sale, choose It ended without a sale under the stage. It is then never counted as sold.",
    ],
    link: { label: "Open Pipeline", opens: "listings" },
  },
  {
    id: "agency-performance",
    question: "How is my agency doing?",
    about: "Won, sold and earned by month and quarter, for owners only",
    answer: [
      "Agency performance shows what your agency won, sold and earned in a month or quarter, beside the period before. Choose a figure to see the listings and valuations behind it, and those that could not be counted with the reason. Dates to fill in lists what is missing.",
      "The commission in your pipeline is an estimate: the list price times the rate you entered. Your closed listings among the sales in your files is a count, not a market share, because the files do not name the listing office.",
    ],
    answerInBrowser: ["Agency performance needs your agency's workspace. Sign in to your own dashboard and set it up in Settings first."],
    link: { label: "Open Agency performance", opens: "performance" },
  },
  {
    id: "agent-profit",
    question: "How is agent profit worked out?",
    about: "What an agent brings the agency, for owners only",
    answer: [
      "It is the commission your agency received, minus what the agent was paid, referral and franchise fees and other deal costs. The costs you put down to that agent, such as leads or software, come off as well. A deal with an amount missing counts in no total until you enter it.",
      "Only owners can open it. It is a management estimate from the figures entered, not accounting, payroll or tax advice.",
    ],
    answerInBrowser: ["Agent profit needs your agency's workspace. Sign in to your own dashboard and set it up in Settings first."],
    link: { label: "Open Agent profit", opens: "profit" },
  },
  {
    id: "restore",
    question: "Can I bring back something I removed?",
    about: "Recently deleted, for 30 days",
    answer: ["Yes, for 30 days. A client, listing or valuation you remove waits under Recently deleted, below the list it was in. A property you remove cannot be brought back."],
    needsRemovals: true,
  },
  {
    id: "export",
    question: "Can I download my data?",
    about: "A copy of what is saved",
    answer: ["Yes, from your own dashboard. Open Settings and look for Download your data. In an agency's workspace, an owner downloads the data of the whole agency. Settings lists what is not included, such as photos."],
    answerApart: [
      "An owner downloads the data of the whole agency in Settings, under Download your data. Settings lists what is not included, such as photos.",
      "Everybody can use Download CSV on Clients, Leads, Pipeline, Valuations and Opportunities. The file holds only what you can see there.",
    ],
    link: { label: "Open Settings", opens: "profile" },
  },
  {
    id: "delete",
    question: "How do I delete an agency or an account?",
    about: "What asking does, and what it does not",
    needsRemovals: true,
    answer: [
      "An owner can ask in Settings for the agency to be deleted. Asking deletes nothing by itself, and an owner can withdraw the request. Download your data first.",
      `To delete your own account, write to ${COMPANY_EMAIL}.`,
    ],
    link: { label: "Open Settings", opens: "profile" },
  },
  {
    id: "appraisal",
    question: "Is a valuation an appraisal?",
    about: "What you can tell your client",
    answer: ["No. It is a comparative market analysis: an estimate from the sales you choose and the adjustments you make. Only a licensed or certified appraiser can give an appraisal."],
  },
  {
    id: "samples",
    question: "Which figures are samples?",
    about: "The sample dashboard, and the Sample data mark",
    answer: ["Everything in the sample dashboard, as the line at its top says, until you enter your own. Elsewhere, only what is marked Sample data. Samples are made up to show how the dashboard works, and never describe a real address, listing or sale."],
  },
];

export const HELP_MAIL_SUBJECT = "Help with Evalative";
