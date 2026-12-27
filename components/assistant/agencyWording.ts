/**
 * components/assistant/agencyWording.ts
 *
 * The assistant is shared with the public pages, which speak to anyone. Inside
 * the dashboard the reader is an agent, so the same answers are said about a
 * client and a property there. Only the words shown change: what a question
 * finds stays the same on every page.
 */

/** About the public pages, so not offered from the dashboard's list. */
const PUBLIC_ONLY: readonly string[] = ["show-me-around", "the-3d-flight", "photos-on-the-site"];

export const isForAgents = (topicId: string): boolean => !PUBLIC_ONLY.includes(topicId);

/** Longer phrases first: the last two rules take every home that is left. */
const REWORDED: readonly (readonly [RegExp, string])[] = [
  [/^What is my home worth\?/, "What is a property worth?"],
  [/^Can I use my own home\?/, "Can I use a client's property?"],
  [/^Can I afford this home\?/, "Can my client afford this property?"],
  [/^Should I buy or keep renting\?/, "Should my client buy or keep renting?"],
  [/^Should I sell or rent it out\?/, "Should my client sell or rent it out?"],
  [/^Should I renovate or sell as it is\?/, "Should my client renovate or sell as it is?"],
  [/^Can I compare a new loan with my current one\?/, "Can I compare a new loan with my client's current one?"],
  [/^What do you do with my address\?/, "What do you do with a property's address?"],
  [/Evalative helps you decide whether to renovate, sell, rent or buy a home in the United States\. It adds up what each choice would cost or earn you/, "Evalative helps you advise clients on whether to renovate, sell, rent or buy in the United States. It adds up what each choice would cost or earn them"],
  [/how long you plan to stay\. We do the math with formulas you can see\. You get the choice that leaves you better off/, "how long your client plans to stay. We do the math with formulas you can see. You get the choice that leaves your client better off"],
  [/It depends on your price, your rent, your rate and how long you'll stay\./, "It depends on the price, the rent, the rate and how long your client will stay."],
  [/Type in what you still owe, your current rate, and the new rate and fees a lender offered you\./, "Type in what your client still owes, the current rate, and the new rate and fees a lender offered."],
  [/so check them against your own quotes/, "so check them against contractors' quotes"],
  [/For your own rate and fees, ask a lender for a Loan Estimate, the standard form they must give you after you apply\./, "For the actual rate and fees, your client can ask a lender for a Loan Estimate, the standard form a lender must give after an application."],
  [/^Type your price, loan, rent and costs|(?<=^Yes\. )Type your price, loan, rent and costs/, "Type the price, loan, rent and costs"],
  [/Evalative compares your choices in dollars/, "Evalative compares your client's choices in dollars"],
  [/It doesn't replace an agent, a lender or an appraiser: take the report to them\./, "It doesn't replace your own judgment, a lender or an appraiser."],
  [/a local agent's comparison with homes/, "your own comparison with homes"],
  [/ask an appraiser, or a local agent for a comparison with homes/, "ask an appraiser, or use your own comparison with homes"],
  [/\b[Yy]our homes and numbers\b/, "Your properties and numbers"],
  [/\bfor your home\b/g, "for that property"],
  [/\byour home\b/g, "the property"],
  [/\bYour home\b/g, "The property"],
  [/\bhomes\b(?! prices?)/g, "properties"],
  // "Expected time in the home" is a field's name, and "home price" is what the trade says.
  [/(?<!time in the )\bhome\b(?! price| in 3D)/g, "property"],
];

/** A line of the assistant, as an agent reads it in the dashboard. */
export const forAgents = (text: string): string => REWORDED.reduce((said, [from, to]) => said.replace(from, to), text);
