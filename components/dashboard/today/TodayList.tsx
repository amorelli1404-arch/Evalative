"use client";

/** components/dashboard/today/TodayList.tsx: the first of what needs doing today. All of it, with the agent's follow-ups, is on Tasks (TasksView.tsx). */

import { useFollowUps } from "../home/useFollowUps";
import { Card, TONE } from "../cards";
import { COLORS, TYPE } from "../theme";
import { TextAction } from "../ui";
import { attentionList, type AttentionInput, type AttentionItem, type OpenableItem } from "./attentionItems";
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

const rowOf = (item: AttentionItem): TodayRow =>
  item.kind === "followUp"
    ? { key: item.id, label: "Your follow-up", title: item.item.text, detail: "", flag: item.due.label, tone: DUE_TONE[item.due.tone] }
    : { key: `${item.label}:${item.id}`, label: item.label, title: item.title, detail: item.details[0] ?? "", flag: item.flag, tone: item.tone };

interface TodayListProps extends Omit<AttentionInput, "followUps"> {
  isSample: boolean;
  isLoadingTypical: boolean;
  actions: TodayActions;
}

export default function TodayList({ isSample, isLoadingTypical, actions, ...input }: TodayListProps) {
  const followUps = useFollowUps();
  const { items } = attentionList({ ...input, followUps: followUps.items });
  return (
    <Card headingLevel={2} titleId="today-title" title="Today" tag={isSample ? "Sample data" : undefined} action={<TextAction className="no-print" onClick={actions.openTasks}>{items.length > SHOWN ? `All ${items.length} tasks` : "All tasks"}</TextAction>}>
      {items.length === 0 && !isLoadingTypical && <p style={{ ...TYPE.body, color: COLORS.inkMuted }}>Nothing is due today.</p>}
      <ul>
        {items.slice(0, SHOWN).map((item) => {
          const { key, label, title, detail, flag, tone } = rowOf(item);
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
