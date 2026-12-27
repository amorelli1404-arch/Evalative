import LineReveal from "../motion/LineReveal";

/**
 * components/marketing/chapters/PartIntro.tsx
 *
 * The name of a part that is no chapter of its own, in a chapter's letters and
 * without a number: the questions below the plans, and on /about the steps and
 * the dashboard. The text under it is there from the start.
 */
export default function PartIntro({ id, name, text, className = "" }: { id: string; name: string; text: string; className?: string }) {
  return (
    <div data-quiet="" className={className}>
      <h2 id={`${id}-title`} tabIndex={-1} data-chapter-title="" className="title title--chapter">
        <LineReveal text={name} start="top 92%" />
      </h2>
      <p className="lede mt-6">{text}</p>
    </div>
  );
}
