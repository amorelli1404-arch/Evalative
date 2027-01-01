"use client";

/**
 * components/dashboard/agencyAssistant/AssistantView.tsx
 *
 * The Assistant: answers from the agency's own records, messages to approve,
 * reminders, and reviews on a schedule. The answers are worked out by the
 * dashboard's own rules (lib/agencyAssistant/). Where the service has an AI,
 * it only reads a question that was not recognized and rewrites a message.
 */

import { useUser } from "@clerk/nextjs";
import { useEffect, useRef, useState } from "react";
import { agencyPerformance, appointmentBrief, comparableSupport, leadsToFollowUp, marketWeek, opportunityReview, priceReviews, valuationReviews } from "../../../lib/agencyAssistant/answers";
import { ABOUT_NOTHING, ASSISTANT_TOPICS, aboutProperty, topicOf, understand, type AskedAbout, type AssistantRequest, type AssistantTopic } from "../../../lib/agencyAssistant/ask";
import { matchingBuyers } from "../../../lib/agencyAssistant/buyers";
import type { AssistantRecords } from "../../../lib/agencyAssistant/context";
import { titleOf } from "../../../lib/agencyAssistant/context";
import { messageDraft } from "../../../lib/agencyAssistant/drafts";
import { withOpened } from "../../../lib/agencyAssistant/schedule";
import type { Answer, AnswerTarget, MessageAbout, TopicKey } from "../../../lib/agencyAssistant/types";
import type { AgencyMonthProfit } from "../../../lib/agencyMonth";
import { describeAiRefusal } from "../../../lib/api/assistant";
import { useAssistantAi } from "../../../lib/api/hooks";
import { markContacted } from "../../../lib/clients";
import { localDay } from "../../../lib/followUps";
import { isOpenListing } from "../../../lib/listings";
import { useAgencyAccount } from "../agency/AgencyAccountProvider";
import { useAgency } from "../agency/AgencyProvider";
import { useAgencyIdentity } from "../agency/useAgencyIdentity";
import { useWhoseWork } from "../agency/useWorkScope";
import WaitingForAccount from "../agency/WaitingForAccount";
import { Card, SecondaryButton } from "../cards";
import { useLeadAccount } from "../leads/useLeadDesk";
import { SelectField, TextField, type SelectOption } from "../personal/fields";
import type { PanelProps } from "../PremiumDashboard";
import { DemoNotice, LoadingState } from "../states";
import { COLORS, TYPE } from "../theme";
import { useMonthProfit } from "../today/useMonthProfit";
import { PrimaryButton, SectionHeader } from "../ui";
import AnswerCard from "./AnswerCard";
import MessageCard from "./MessageCard";
import SchedulePanel from "./SchedulePanel";
import { useAssistantRecords, useOpenTarget, useReminders, useSchedule } from "./useAssistant";

const MAX_QUESTION = 300;
const MUTED = { ...TYPE.body, color: COLORS.inkMuted } as const;
const NOT_UNDERSTOOD = "I can't answer that from your records. Try one of the questions below.";

/** The answer to a request, or null when it first needs to know what it is about. */
function answerTo(records: AssistantRecords, topic: TopicKey, about: AskedAbout, profit: AgencyMonthProfit | null): Answer | null {
  if (topic === "price_reviews") return priceReviews(records);
  if (topic === "market_week") return marketWeek(records);
  if (topic === "leads") return leadsToFollowUp(records, new Date());
  if (topic === "performance") return agencyPerformance(records, profit);
  if (topic === "valuation_reviews") return valuationReviews(records);
  if (topic === "opportunities") return opportunityReview(records);
  if (topic === "comparables") return about.valuationId === null ? null : comparableSupport(records, about.valuationId);
  if (topic === "buyers") return about.propertyId === null ? null : matchingBuyers(records, about.propertyId);
  if (topic === "brief") return about.propertyId !== null ? appointmentBrief(records, { propertyId: about.propertyId }) : about.valuationId === null ? null : appointmentBrief(records, { valuationId: about.valuationId });
  return null;
}

/** What a message is written about, once it is known. */
function messageAbout(topic: TopicKey, { listingId, person }: AskedAbout): MessageAbout | null {
  if (topic === "seller_update") return listingId === null ? null : { kind: "seller", listingId };
  if (topic !== "follow_up" || person === null) return null;
  return person.kind === "client" ? { kind: "client", clientId: person.id } : { kind: "lead", leadId: person.id };
}

const CHOOSE: Record<Exclude<AssistantTopic["needs"], null>, { label: string; none: string }> = {
  home: { label: "Which property?", none: "You have no saved properties yet." }, valuation: { label: "Which valuation?", none: "You have no valuations yet." },
  listing: { label: "Which listing?", none: "You have no open listings yet." }, person: { label: "To whom?", none: "You have no clients or leads yet." },
};

function choicesFor(records: AssistantRecords, needs: Exclude<AssistantTopic["needs"], null>): SelectOption[] {
  if (needs === "valuation") return records.valuations.map(({ id, property }) => ({ value: id, label: property.address }));
  if (needs === "listing") return records.listings.filter(isOpenListing).map(({ id, propertyId }) => ({ value: id, label: titleOf(records, propertyId) }));
  if (needs === "person") return [...records.clients.map(({ id, name }) => ({ value: `client:${id}`, label: name, group: "Clients" })), ...(records.leads ?? []).filter(({ status }) => status !== "spam").map(({ id, name }) => ({ value: `lead:${id}`, label: name, group: "Leads" }))];
  const saved = records.properties.map(({ id, title, locality }) => ({ value: `property:${id}`, label: [title, locality].filter(Boolean).join(", ") }));
  const known = new Set(records.properties.map(({ id }) => id));
  return [...saved, ...records.valuations.filter(({ propertyId }) => propertyId === null || !known.has(propertyId)).map(({ id, property }) => ({ value: `valuation:${id}`, label: `${property.address} (valuation only)` }))];
}

function aboutChoice(records: AssistantRecords, needs: Exclude<AssistantTopic["needs"], null>, value: string): AskedAbout {
  const id = value.slice(value.indexOf(":") + 1);
  if (needs === "valuation") return { ...ABOUT_NOTHING, valuationId: value };
  if (needs === "listing") return { ...ABOUT_NOTHING, listingId: value };
  if (needs === "person") return { ...ABOUT_NOTHING, person: { kind: value.startsWith("lead:") ? "lead" : "client", id } };
  return value.startsWith("valuation:") ? { ...ABOUT_NOTHING, valuationId: id } : aboutProperty(records, id);
}

function ChooseSubject({ topic, records, onChoose }: { topic: AssistantTopic; records: AssistantRecords; onChoose: (about: AskedAbout) => void }) {
  const [value, setValue] = useState("");
  const { needs } = topic;
  if (needs === null) return null;
  // A buyer match needs a saved property: a valuation alone has no listing to compare with.
  const options = choicesFor(records, needs).filter((option) => topic.id !== "buyers" || option.value.startsWith("property:"));
  return (
    <Card title={topic.question} titleId="assistant-subject-title">
      {options.length === 0 ? <p style={MUTED}>{CHOOSE[needs].none}</p> : (
        <form className="flex flex-wrap items-end gap-3" onSubmit={(event) => { event.preventDefault(); if (value !== "") onChoose(aboutChoice(records, needs, value)); }}>
          <div className="min-w-0 flex-1 basis-64"><SelectField label={CHOOSE[needs].label} value={value} onChange={setValue} options={options} emptyLabel="Choose" /></div>
          <PrimaryButton type="submit" disabled={value === ""}>Continue</PrimaryButton>
        </form>
      )}
    </Card>
  );
}

const recordOf = (about: MessageAbout): AnswerTarget => (about.kind === "seller" ? { kind: "listing", id: about.listingId } : about.kind === "client" ? { kind: "client", id: about.clientId } : { kind: "lead", id: about.leadId });
const keyOf = (request: AssistantRequest): string => JSON.stringify(request);

function Content({ today, onNavigate }: { today: string } & Pick<PanelProps, "onNavigate">) {
  const { isSample, assistantRequest: asked, askAssistant, updateClients } = useAgency();
  const { records, isLoading } = useAssistantRecords(today);
  const { agencyId } = useLeadAccount();
  const ai = useAssistantAi(agencyId);
  const profit = useMonthProfit(today);
  const { user } = useUser();
  const { branding } = useAgencyIdentity();
  const { state } = useAgencyAccount();
  const reminders = useReminders();
  const schedule = useSchedule();
  const open = useOpenTarget(onNavigate);
  const [question, setQuestion] = useState("");
  const [said, setSaid] = useState("");
  const [near, setNear] = useState<readonly AssistantTopic[]>([]);
  const [isReading, setIsReading] = useState(false);
  const resultRef = useRef<HTMLDivElement>(null);
  const sender = [user?.fullName || branding?.contact_name, branding?.agency_name || state?.agency?.agency_name].filter(Boolean).join("\n");

  const show = (request: AssistantRequest | null) => {
    setSaid("");
    setNear([]);
    askAssistant(request);
  };
  const showTopic = (topic: TopicKey, about: AskedAbout) => {
    const message = messageAbout(topic, about);
    show(message === null ? { kind: "answer", topic, about } : { kind: "message", about: message });
  };
  const ask = async () => {
    const text = question.trim();
    if (text === "" || isReading) return;
    const understood = understand(records, text);
    if (understood.topic !== null) return showTopic(understood.topic.id, understood.about);
    let refusal: string | null = null;
    if (ai.read !== null) {
      setIsReading(true);
      try {
        const topic = await ai.read(text);
        if (topic !== null) return showTopic(topic, understood.about);
      } catch (error) {
        // Said below. Any other error leaves the question as it was: not understood.
        refusal = describeAiRefusal(error, "question");
      } finally {
        setIsReading(false);
      }
    }
    show(null);
    setNear(understood.near);
    return setSaid(refusal ?? (understood.near.length === 0 ? NOT_UNDERSTOOD : "I'm not sure what you mean. Did you mean one of these?"));
  };

  // The answer is below what was pressed, so it is brought into view and read out.
  const key = asked === null ? "" : keyOf(asked);
  useEffect(() => { if (key !== "") resultRef.current?.focus(); }, [key]);
  const { update: updateSchedule } = schedule;
  const topicShown = asked?.kind === "answer" ? asked.topic : null;
  const isDueShown = topicShown !== null && !isLoading && schedule.choices.some(({ topic, openedOn }) => topic === topicShown && openedOn !== today);
  useEffect(() => { if (topicShown !== null && isDueShown) updateSchedule((choices) => withOpened(choices, topicShown, today)); }, [topicShown, isDueShown, updateSchedule, today]);

  const answer = asked?.kind === "answer" && !isLoading ? answerTo(records, asked.topic, asked.about, profit.status === "ready" ? profit.profit : null) : null;
  const message = asked?.kind === "message" && !isLoading ? messageDraft(records, asked.about, sender) : null;
  const clientId = message?.clientId ?? null;

  return (
    <>
      <Card>
        <form className="flex flex-wrap items-end gap-3" onSubmit={(event) => { event.preventDefault(); void ask(); }}>
          <div className="min-w-0 flex-1 basis-64"><TextField label="Ask about your work" value={question} onChange={setQuestion} maxLength={MAX_QUESTION} placeholder="Prepare a brief for 12 Oak Street" /></div>
          <PrimaryButton type="submit" isBusy={isReading} disabled={question.trim() === "" || isLoading}>Ask</PrimaryButton>
        </form>
        {ai.read !== null && <p className="mt-2" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>A question that is not recognized is sent to Claude, an AI made by Anthropic, to find out what it asks. Your records are not sent.</p>}
        <p role="status" className={said === "" ? "sr-only" : "mt-3"} style={{ ...TYPE.body, color: COLORS.ink }}>{said}</p>
        <ul aria-label="Questions" className="mt-4 flex flex-wrap gap-2">
          {(near.length > 0 ? near : ASSISTANT_TOPICS).map((topic) => <li key={topic.id}><SecondaryButton onClick={() => showTopic(topic.id, ABOUT_NOTHING)}>{topic.question}</SecondaryButton></li>)}
        </ul>
      </Card>
      <div ref={resultRef} tabIndex={-1} className="ws-anchor min-w-0 empty:hidden" style={{ outline: "none" }}>
        {asked !== null && isLoading && <LoadingState label="Reading your records" />}
        {answer !== null && <AnswerCard key={key} answer={answer} isSample={isSample} reminders={reminders} onOpen={open} onWrite={(about) => show({ kind: "message", about })} />}
        {asked?.kind === "answer" && !isLoading && answer === null && <ChooseSubject key={key} topic={topicOf(asked.topic)} records={records} onChoose={(about) => showTopic(asked.topic, about)} />}
        {asked?.kind === "message" && message !== null && (
          <MessageCard
            key={key} message={message} isSample={isSample} onRewrite={ai.rewrite} onOpenRecord={() => open(recordOf(asked.about))} onClose={() => show(null)}
            onContacted={clientId === null ? null : () => updateClients((list) => markContacted(list, clientId, today))}
          />
        )}
        {asked?.kind === "message" && !isLoading && message === null && <Card title="This record is no longer available"><p style={MUTED}>It may have been removed, or a colleague looks after it.</p></Card>}
      </div>
      <SchedulePanel schedule={schedule} today={today} onOpen={(topic) => showTopic(topic, ABOUT_NOTHING)} />
    </>
  );
}

export default function AssistantView({ onNavigate }: PanelProps) {
  const { isReady, isSample } = useAgency();
  const whoseWork = useWhoseWork();
  if (!isReady) return <WaitingForAccount what="records" />;
  return (
    <div className="flex flex-col gap-5">
      <SectionHeader level="view" className="" eyebrow={whoseWork} title="Assistant" description="Answers from your own records, with their sources. Messages wait for your approval." />
      {isSample && <DemoNotice>These answers are about the made-up agency.</DemoNotice>}
      <Content today={localDay(new Date())} onNavigate={onNavigate} />
    </div>
  );
}
