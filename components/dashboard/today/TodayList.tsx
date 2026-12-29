"use client";

/** components/dashboard/today/TodayList.tsx: the first of what is due today or overdue. What needs doing without a date, such as a price to review or a draft report, is on Tasks with the rest (TasksView.tsx). */

import { missingClientChoice } from "../../../lib/agency/workScope";
import { titled, usePeopleChoice } from "../agency/usePeopleChoice";
import { useWorkScope } from "../agency/useWorkScope";
import { useFollowUps } from "../home/useFollowUps";
import { Card, TONE } from "../cards";
import { COLORS, TYPE } from "../theme";
import { TextAction } from "../ui";
import { attentionList, dueItems, type AttentionInput, type AttentionItem, type OpenableItem } from "./attentionItems";
import { openAttentionItem, type TodayActions } from "./useTodayActions";

const SHOWN = 5;
const DUE_TONE = { overdue: "negative", today: "warning", later: "neutral" } as const;

interface TodayRow {
  key: string;
  label: string;
  title: string;
  detail: string;
  flag: string;
  tone: OpenableItem["tone"];
}

const rowOf = (item: AttentionItem, followUpLabel: string): TodayRow =>
  item.kind === "followUp"
    ? { key: item.id, label: followUpLabel, title: item.item.text, detail: "", flag: item.due.label, tone: DUE_TONE[item.due.tone] }
    : { key: `${item.label}:${item.id}`, label: item.label, title: item.title, detail: item.details[0] ?? "", flag: item.flag, tone: item.tone };

/** Says how many there are when some of them are not here. */
function allTasksText(total: number, shown: number): string {
  if (total <= shown) return "All tasks";
  return total === 1 ? "1 task without a date" : `All ${total.toLocaleString("en-US")} tasks`;
}

interface TodayListProps extends Omit<AttentionInput, "followUps"> {
  isSample: boolean;
  actions: TodayActions;
}

export default function TodayList({ isSample, actions, ...input }: TodayListProps) {
  const followUps = useFollowUps();
  const scope = useWorkScope();
  const { name, isYours, isShown } = usePeopleChoice();
  const everything = { ...input, followUps: followUps.items.filter(({ id }) => isShown("task", id)), missingClient: scope === null ? undefined : missingClientChoice(scope) };
  const items = dueItems(everything).slice(0, SHOWN);
  const total = attentionList(everything).items.length;
  return (
    <Card headingLevel={2} titleId="today-title" title={titled("Today", name)} tag={isSample ? "Sample data" : undefined} action={<TextAction className="no-print" onClick={actions.openTasks}>{allTasksText(total, items.length)}</TextAction>}>
      {items.length === 0 && <p style={{ ...TYPE.body, color: COLORS.inkMuted }}>Nothing is due today.</p>}
      <ul>
        {items.map((item) => {
          const { key, label, title, detail, flag, tone } = rowOf(item, isYours ? "Your follow-up" : "Follow-up");
          return (
            <li key={key} className="-mx-2" style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
              <button type="button" onClick={() => (item.kind === "followUp" ? actions.openTasks() : openAttentionItem(item, actions))} className="ws-row block min-h-[44px] w-full px-2 py-2.5 text-left">
                <span className="flex flex-wrap items-baseline justify-between gap-x-3" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>
                  <span>{label}</span>
                  <span style={{ fontWeight: 500, color: tone === "neutral" ? COLORS.inkMuted : TONE[tone].fg }}>{flag}</span>
                </span>
                <span className="block break-words" style={{ ...TYPE.body, fontWeight: 600, color: COLORS.ink }}>{title}</span>
                {detail !== "" && <span className="block break-words" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{detail}</span>}
              </button>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
