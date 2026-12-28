/**
 * lib/pastClientMessage.ts
 *
 * The first words of a message to a past client, for the agent to change and
 * send themselves. It names no figures: what a file or a lookup says may not
 * be the agent's to pass on. It never says or asks whether they want to sell.
 */

import type { Reminder, ReminderReason } from "./pastClients";

/** Names of more than one person, or of a company, are written out. */
const SHARED_NAME = /[&,]|\b(and|family|trust|estate|llc|inc|corp)\b/i;

export function greetingName(name: string): string {
  const words = name.trim().split(" ");
  const isTitle = /^(mr|mrs|ms|miss|dr|prof|rev)\.?$/i.test(words[0]);
  return SHARED_NAME.test(name) || isTitle || words.length < 2 ? name.trim() : words[0];
}

const yearsText = (years: number): string => `${years} ${years === 1 ? "year" : "years"}`;

function sentenceFor({ kind, home, years = 1, isAhead }: ReminderReason): string {
  if (kind === "anniversary") return `${isAhead ? `It will soon be ${yearsText(years)}` : `It has been ${yearsText(years)}`} since you bought ${home}. I hope you are still enjoying it.`;
  if (kind === "nearby") return `Homes near ${home} have sold recently. If you are curious what that means for yours, I can prepare an updated value estimate.`;
  return `I have an updated value estimate for ${home}. If you would like to see it, I will send it to you with the figures behind it.`;
}

export function draftMessage({ clientName, reasons }: Pick<Reminder, "clientName" | "reasons">, sender: string): { subject: string; body: string } {
  // An estimate that is ready says more than an offer to prepare one.
  const told = reasons.filter(({ kind, home }) => kind !== "nearby" || !reasons.some((other) => other.kind === "value" && other.home === home));
  const homes = Array.from(new Set(told.map(({ home }) => home)));
  const lines = [`Hi ${greetingName(clientName)},`, ...told.map(sentenceFor), "If there is anything I can help with, just reply to this message.", ["Best regards,", sender].filter(Boolean).join("\n")];
  return { subject: homes.length === 1 ? `Your home at ${homes[0]}` : "Your homes", body: lines.join("\n\n") };
}
