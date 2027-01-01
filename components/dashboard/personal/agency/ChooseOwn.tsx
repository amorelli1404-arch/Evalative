import type { UnsureItem } from "../../../../lib/agency/ownLists";
import { COLORS, TYPE } from "../../theme";

const BODY = { ...TYPE.body, color: COLORS.inkMuted } as const;

interface ChooseOwnProps {
  items: readonly UnsureItem[];
  chosenIds: ReadonlySet<string>;
  isBusy?: boolean;
  onChoose: (id: string, isChosen: boolean) => void;
}

/** Older properties and tasks carry no name of who wrote them, so the person says which are theirs. */
export default function ChooseOwn({ items, chosenIds, isBusy = false, onChoose }: ChooseOwnProps) {
  return (
    <fieldset className="flex flex-col gap-1">
      <legend className="mb-1" style={{ ...TYPE.body, color: COLORS.ink }}>Another account has used this browser too. Tick the properties and tasks that are yours.</legend>
      {items.map(({ id, kind, label }) => (
        <label key={`${kind}-${id}`} className="flex items-center gap-3 min-h-[44px] min-w-0" style={BODY}>
          <input type="checkbox" checked={chosenIds.has(id)} disabled={isBusy} onChange={(event) => onChoose(id, event.target.checked)} className="h-5 w-5 shrink-0" style={{ accentColor: COLORS.accent }} />
          <span className="min-w-0 break-words"><span style={{ color: COLORS.ink }}>{label}</span> · {kind === "task" ? "Task" : "Property"}</span>
        </label>
      ))}
    </fieldset>
  );
}
