import { greeting } from "../../../lib/profile";
import { SecondaryButton } from "../cards";
import { COLORS, TYPE } from "../theme";
import { PrimaryButton } from "../ui";

const formatDay = (date: Date): string => date.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" });

interface TodayHeaderProps {
  /** Null until the browser has said what time it is there. */
  now: Date | null;
  name: string | null;
  onNewValuation: () => void;
  onAnalyze: () => void;
}

/** The greeting, the date and the page's one main button, with the property lookup beside it. */
export default function TodayHeader({ now, name, onNewValuation, onAnalyze }: TodayHeaderProps) {
  const title = now === null ? "Welcome" : `${greeting(now.getHours())}${name ? `, ${name}` : ""}`;
  return (
    <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
      <div className="min-w-0">
        <h2 className="break-words" style={{ ...TYPE.viewTitle, color: COLORS.ink }}>{title}</h2>
        {/* Keeps its line while the date is not known, so that nothing below it moves. */}
        <p className="mt-1" style={{ ...TYPE.body, minHeight: `${TYPE.body.lineHeight}em`, color: COLORS.inkMuted }}>{now && formatDay(now)}</p>
      </div>
      <div className="no-print flex flex-wrap items-center gap-2">
        <PrimaryButton onClick={onNewValuation}>New valuation</PrimaryButton>
        <SecondaryButton size="md" onClick={onAnalyze}>Analyze a property</SecondaryButton>
      </div>
    </header>
  );
}
