/**
 * components/assistant/topicsAgency.ts
 *
 * The assistant's answers about the shared workspace, what is saved where,
 * the plan, and the site itself.
 */

import { whenServiceIsOn } from "../../lib/api/config";
import { COMPANY_EMAIL } from "../../lib/inquiry";
import { BOOK_DEMO, PLAN_CUSTOM_LINE, PLAN_FEATURES, PLAN_LINE, PLAN_NAME, SEE_SAMPLE } from "../../lib/plan";
import { faq, helpAnswer, type Topic } from "./topicParts";

export const AGENCY: readonly Topic[] = [
  {
    id: "agency-workspace",
    group: "agency",
    question: "How does the shared workspace work?",
    asks: ["agency workspace", "shared workspace", "work with my team", "do my colleagues see my clients", "set up our agency", "create a workspace", "team access", "who sees my listings", "see one agent's work", "show one team's clients", "what does nobody look after"],
    answer: ["Everyone in your agency sees the same clients, listings and valuations, each with their own login, unless an owner has chosen that agents see only their own. An owner sets the workspace up in Settings and invites the agents. What an agent adds belongs to the agency and stays there when they leave.", "To see one person's work, choose them under Whose work, above your lists. Owners can also choose a team, or Nobody for what no one looks after. A manager chooses among the people in their team, and an agent who sees only their own work has no such choice."],
    links: [{ label: "Open Settings", view: "profile" }],
    next: ["add-an-agent", "branding", "how-many-agents", "export-our-data"],
  },
  {
    id: "add-an-agent",
    group: "agency",
    question: "How do I add an agent?",
    asks: ["invite an agent", "add a colleague", "invite my team", "add a user", "send an invitation", "invite many people", "upload a list of agents", "join my agency", "i was invited"],
    // The assistant does not know whether this server emails invitations, so it says where that is written.
    answer: ["An owner of the agency invites agents in Settings, under Team: one by their email address, or many from a list. Settings says whether Evalative emails the invitation or you let them know yourself. They sign up with exactly the invited address and find the invitation in their own Settings."],
    links: [{ label: "Open Settings", view: "team" }],
    next: ["how-many-agents", "agency-workspace"],
  },
  {
    id: "monthly-summary",
    group: "agency",
    question: "Can I see how my agency is doing?",
    asks: ["team summary", "monthly summary", "how is my team doing", "owner overview", "signed listings this month", "valuations approved this month", "agency performance", "how many listings did we win", "conversion rate", "market share", "average time to sell", "compare quarters"],
    answer: ["Yes, if you are an owner. The Dashboard shows this month so far beside the month before. Agents don't see it.", ...helpAnswer("agency-performance")],
    links: [{ label: "Open Agency performance", view: "performance" }, { label: "Open Dashboard", view: "home" }],
    next: ["agency-workspace", "add-an-agent", "what-is-due-today"],
  },
  {
    id: "branding",
    group: "agency",
    question: "How do I put our logo on the reports?",
    asks: ["agency logo", "branding", "add our logo", "our name and logo on the presentation", "white label", "brand color", "contact details on reports", "license number on reports"],
    answer: ["An owner adds the agency's name, logo and contact details in Settings. The name and logo are printed on your listing presentations, property reports, investor reports, market reports and client updates. An agent can add their own contact details there, and those are printed instead of the agency's. Where an agent leaves a field blank, the agency's own is printed."],
    links: [{ label: "Open Settings", view: "agency_details" }],
    next: ["can-i-export-a-report", "agency-workspace"],
  },
  {
    id: "is-my-data-saved",
    group: "agency",
    question: "Where is my data saved, and who sees it?",
    asks: ["is my data safe", "is my data private", "privacy", "who can see my information", "do you store my data", "do you sell my data", "is it secure", "will my work be lost", "see my work on another device", "sync between devices", "are my clients details safe"],
    answer: whenServiceIsOn(
      [
        "In an agency's workspace, your clients, listings, valuations and reports are saved with your agency, and your team sees them on any computer. An owner can choose that agents see only their own clients and work, a manager their team's, and an owner everything. Photos stay in the browser.",
        "In the sample dashboard, and until your agency has a workspace, they stay in your own browser. A property you look up by its address is saved in your account, and in an agency's workspace the colleagues who may see your work see it too.",
        "We don't run analytics, and we don't use ad-tracking cookies.",
      ],
      [
        "In your own browser, on your own device. What you enter isn't sent to us. It stays until you remove it or clear this site's data, and it doesn't follow you to another device.",
        "Anyone who uses the same browser can see it. We don't run analytics, and we don't use ad-tracking cookies.",
      ],
    ),
    links: [{ label: "Privacy Policy", href: "/privacy" }],
    next: ["export-our-data", "delete-my-data", "agency-workspace"],
  },
  {
    id: "export-our-data",
    group: "agency",
    question: "Can I download our data?",
    asks: ["export our data", "download everything", "backup", "take my data with me", "export my clients", "data export", "leave and take our records"],
    answer: helpAnswer("export"),
    links: [{ label: "Open Settings", view: "profile" }],
    next: ["restore-removed", "is-my-data-saved"],
  },
  {
    id: "restore-removed",
    group: "agency",
    question: "Can I bring back something I removed?",
    asks: ["restore a client", "restore a deleted listing", "recently deleted", "i deleted something by mistake", "undelete", "recover a valuation"],
    answer: helpAnswer("restore"),
    links: [{ label: "Open Clients", view: "clients" }, { label: "Open Listings", view: "listings" }],
    next: ["delete-my-data", "export-our-data"],
  },
  {
    id: "delete-my-data",
    group: "agency",
    question: "How do I delete my data?",
    asks: ["remove my information", "erase everything", "delete a client", "delete my account", "close my account", "delete the agency", "clear my browser data"],
    answer: whenServiceIsOn(
      ["Remove a client, listing, valuation or property on its own page. What stays in your browser goes when you clear this site's data in the browser's settings.", ...helpAnswer("delete")],
      ["Your work is in your browser: remove it on its own page, or clear this site's data in the browser's settings.", `To delete an account, write to ${COMPANY_EMAIL}.`],
    ),
    links: [{ label: "Open Settings", view: "profile" }, { label: "Privacy Policy", href: "/privacy" }],
    next: ["export-our-data", "restore-removed"],
  },
];

export const PLAN: readonly Topic[] = [
  {
    ...faq("what-does-it-cost"),
    group: "plan",
    asks: ["how much is it", "is it free", "price", "pricing", "how much does evalative cost", "is there a free version", "subscription price", "monthly fee", "which plans are there", "price per agent", "is there a discount", "custom pricing", "price for a big agency"],
    links: [{ label: "See the plan", href: "/pricing" }, BOOK_DEMO],
    next: ["what-does-the-plan-include", "how-do-we-start", "how-many-agents"],
  },
  {
    id: "what-does-the-plan-include",
    group: "plan",
    question: "What does the plan include?",
    asks: ["what is included", "what do we get", "what is in the plan", "plan features", "is everything included"],
    answer: [`${PLAN_NAME} is ${PLAN_LINE}. ${PLAN_CUSTOM_LINE}. The plan includes:`, ...PLAN_FEATURES],
    links: [{ label: "See the plan", href: "/pricing" }, BOOK_DEMO],
    next: ["what-does-it-cost", "can-i-try-it-first", "how-many-agents"],
  },
  {
    ...faq("how-do-we-start"),
    group: "plan",
    asks: ["book a demo", "schedule a demo", "request a demo", "how do i buy it", "how do we subscribe", "where do i pay", "payment methods", "will i be charged", "do you need my credit card", "talk to sales", "get started", "checkout"],
    links: [BOOK_DEMO],
    next: ["can-i-try-it-first", "what-does-it-cost", "what-about-cancellation-and-refunds"],
  },
  {
    ...faq("how-many-agents"),
    group: "plan",
    asks: ["number of agents", "how many users", "how many people can use it", "seats", "maximum number of agents", "user limit", "is there a price per user", "we have many agents", "unlimited agents", "we are a big agency", "enterprise plan"],
    links: [BOOK_DEMO],
    next: ["add-an-agent", "agency-workspace", "what-does-it-cost"],
  },
  {
    ...faq("what-about-cancellation-and-refunds"),
    group: "plan",
    asks: ["cancel my subscription", "refund", "money back", "how do i cancel", "stop the plan", "is there a contract", "minimum term"],
    links: [BOOK_DEMO],
    next: ["how-do-we-start", "contact-a-person"],
  },
  {
    ...faq("how-does-evalative-make-money"),
    group: "plan",
    asks: ["do you get commissions", "do you take a share of my commission", "referral fees", "are you independent", "what is the catch", "do you sell leads", "business model"],
    links: [{ label: "About Evalative", href: "/about" }],
    next: ["what-does-it-cost", "is-my-data-saved"],
  },
];

export const MORE: readonly Topic[] = [
  {
    id: "contact-a-person",
    group: "more",
    question: "How do I reach a person?",
    asks: ["contact", "customer support", "email address", "phone number", "talk to a human", "i want to talk to a person", "live chat", "speak to someone", "complaint", "report a bug", "something is broken", "feedback", "i have a problem"],
    answer: [`Write to ${COMPANY_EMAIL}. There's no phone line or live chat. To see Evalative with your agency in mind, book a demo.`],
    links: [{ label: `Write to ${COMPANY_EMAIL}`, href: `mailto:${COMPANY_EMAIL}` }, BOOK_DEMO],
    next: ["how-do-we-start", "are-you-a-robot"],
  },
  {
    id: "are-you-a-robot",
    group: "more",
    question: "Are you a real person?",
    asks: ["are you a bot", "are you ai", "am i talking to a human", "who am i talking to", "what are you", "are you chatgpt", "how do you work", "do you save this chat", "is this an ai chat", "is this chat private", "who reads my messages"],
    answer: ["No. This is a fixed list of written answers, and I look for the one that fits your question. What you type stays on this device, and nobody reads it."],
    next: ["contact-a-person", "find-my-way"],
  },
  {
    id: "the-3d-flight",
    group: "more",
    question: "What is the 3D flight?",
    asks: ["3d flight", "drone", "fly through a home", "3d tour", "virtual tour", "is the house in the flight real", "3d homes", "can you scan my home", "video of a house", "where do the furniture prices come from"],
    answer: [
      "A 39-second flight through a 3D scan of a furnished home. Each of twelve pieces gets a box with its size and a price. The prices are samples and the sizes are approximate.",
      "It is a showcase and not part of the dashboard: Evalative doesn't scan homes or price furniture. It downloads about 11 MB, so Wi-Fi is best.",
    ],
    links: [{ label: "Open the 3D flight", href: "/flight" }],
    next: ["what-is-evalative", "can-i-try-it-first"],
    isPublicOnly: true,
  },
  {
    id: "photos-on-the-site",
    group: "more",
    question: "Are the homes in the photos real listings?",
    asks: ["where are the photos from", "photo credits", "who took the pictures", "is that house for sale", "images"],
    answer: ["No. They're photos from Unsplash. None of them is for sale here. The photographers are named at the foot of the page."],
    next: ["what-is-evalative"],
    isPublicOnly: true,
  },
  {
    id: "terms-and-privacy",
    group: "more",
    question: "Where are the terms and the privacy policy?",
    asks: ["terms of service", "privacy policy", "legal", "cookies", "gdpr", "conditions", "disclaimer", "liability"],
    answer: ["Both are linked at the foot of every page of the site."],
    links: [{ label: "Terms of Service", href: "/terms" }, { label: "Privacy Policy", href: "/privacy" }],
    next: ["is-my-data-saved", "is-this-an-appraisal"],
  },
  {
    id: "cannot-log-in",
    group: "more",
    question: "I can't log in. What can I do?",
    asks: ["forgot my password", "reset password", "login does not work", "sign in problem", "locked out", "change my password", "too many attempts", "the code did not arrive"],
    answer: [
      "On the log in page, enter your email and choose Forgot password. You get a code by email and set a new password. After several wrong passwords an account is locked for a while, then it opens again. If a code doesn't arrive, look in your spam folder.",
      `If you still can't get in, write to ${COMPANY_EMAIL}. The sample dashboard opens without an account.`,
    ],
    links: [{ label: "Log in", href: "/sign-in" }, SEE_SAMPLE],
    next: ["do-i-need-an-account", "contact-a-person"],
  },
];

/** Said rather than asked. */
export const TALK: readonly Topic[] = [
  {
    id: "hello",
    group: null,
    question: "Hello",
    asks: ["hi", "hey", "hi there", "hello there", "good morning", "good evening", "good afternoon", "yo"],
    answer: ["Hello. Ask me anything about Evalative, or pick a question below."],
    next: ["what-is-evalative", "how-does-a-valuation-work", "what-does-it-cost"],
  },
  {
    id: "thanks",
    group: null,
    question: "Thank you",
    asks: ["thanks", "thank you very much", "thanks a lot", "thx", "great", "perfect", "ok", "okay", "cool", "bye", "goodbye", "good", "nice"],
    answer: ["You're welcome. I'm here if something else comes up."],
  },
];
