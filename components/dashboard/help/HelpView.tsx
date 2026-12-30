"use client";

/**
 * components/dashboard/help/HelpView.tsx
 *
 * Help: the work in order, each step with the button that opens it, the
 * common questions, and how to reach us. The words are in lib/helpGuide.ts.
 */

import type { ReactNode } from "react";
import { mailLink } from "../../../lib/clients";
import { HELP_MAIL_SUBJECT, HELP_QUESTIONS, HELP_STEPS, type HelpQuestion, type HelpStep, type HelpTarget } from "../../../lib/helpGuide";
import { COMPANY_EMAIL } from "../../../lib/inquiry";
import { useAgencyAccount } from "../agency/AgencyAccountProvider";
import KeptWhere from "../agency/KeptWhere";
import { Card, SecondaryButton } from "../cards";
import Fold from "../Fold";
import type { PanelProps } from "../PremiumDashboard";
import { COLORS, SPACE, TYPE } from "../theme";
import { useTodayActions } from "../today/useTodayActions";
import { SectionHeader, TextAction } from "../ui";

const BODY = { ...TYPE.body, color: COLORS.inkMuted } as const;
/** No client or property in it: only what the message is about. */
const MAIL_HREF = `${mailLink(COMPANY_EMAIL)}?subject=${encodeURIComponent(HELP_MAIL_SUBJECT)}`;

type Open = (target: HelpTarget) => void;

function StepRow({ step, number, onOpen }: { step: HelpStep; number: number; onOpen: Open }) {
  return (
    <li className="py-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-3" style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
      <div className="min-w-0 flex-1 basis-64 flex gap-4">
        {/* The list says the number itself to a screen reader. */}
        <span aria-hidden="true" className="tabular-nums" style={{ ...TYPE.body, fontWeight: 600, color: COLORS.inkFaint }}>{number}</span>
        <div className="min-w-0">
          <p style={{ ...TYPE.body, fontWeight: 600, color: COLORS.ink }}>{step.title}</p>
          <p style={BODY}>{step.detail}</p>
        </div>
      </div>
      <SecondaryButton size="md" className="no-print" onClick={() => onOpen(step.opens)}>{step.action}</SecondaryButton>
    </li>
  );
}

function Paragraphs({ lines }: { lines: readonly string[] }): ReactNode {
  return lines.map((line) => <p key={line} className="max-w-3xl break-words" style={BODY}>{line}</p>);
}

function Question({ item, onOpen }: { item: HelpQuestion; onOpen: Open }) {
  const { link } = item;
  return (
    <Fold title={item.question} detail={item.about} headingLevel={3}>
      <div className="px-4 flex flex-col items-start gap-3">
        <KeptWhere shared={<Paragraphs lines={item.answer} />} apart={() => <Paragraphs lines={item.answerApart ?? item.answer} />} here={<Paragraphs lines={item.answerInBrowser ?? item.answer} />} />
        {link && <TextAction className="no-print min-h-[44px]" onClick={() => onOpen(link.opens)}>{link.label}</TextAction>}
      </div>
    </Fold>
  );
}

export default function HelpView({ onNavigate }: PanelProps) {
  const { state, session } = useAgencyAccount();
  const { newValuation } = useTodayActions(onNavigate);
  const open: Open = (target) => (target === "new_valuation" ? newValuation() : onNavigate(target));
  // A service that takes no deletion request does not list what an agency removed either (DeleteAgencyPart asks the same).
  const hasRemovals = session === null || state?.deletion_requested_at !== undefined;
  const sends = state?.sends_invitations;
  const questions = HELP_QUESTIONS.filter((item) => hasRemovals || !item.needsRemovals)
    .map((item) => (sends === undefined ? item : { ...item, ...item.withInviteList?.[sends ? "emailed" : "notEmailed"] }));
  return (
    <div className={SPACE.block}>
      <SectionHeader level="view" className="" title="Help" description="How to take a client from first meeting to a priced listing." />
      <Card headingLevel={2} titleId="help-steps-title" title="From client to listing">
        <ol>{HELP_STEPS.map((step, index) => <StepRow key={step.title} step={step} number={index + 1} onOpen={open} />)}</ol>
      </Card>
      <Card headingLevel={2} titleId="help-questions-title" title="Common questions">
        <div className={SPACE.folds}>{questions.map((item) => <Question key={item.id} item={item} onOpen={open} />)}</div>
      </Card>
      <Card headingLevel={2} titleId="help-contact-title" title="Contact us">
        <p style={BODY}>
          Write to <a href={MAIL_HREF} className="ws-link" style={{ color: COLORS.ink }}>{COMPANY_EMAIL}</a>. Say which page you were on and what you expected.
        </p>
      </Card>
    </div>
  );
}
