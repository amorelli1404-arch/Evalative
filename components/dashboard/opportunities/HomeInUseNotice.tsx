import { Notice } from "../cards";
import type { HomeCheck } from "./useHomeInUse";

/** Always on the page, so a screen reader hears the answer when it comes. */
export default function HomeInUseNotice({ said }: Pick<HomeCheck, "said">) {
  return <div role="status">{said && <Notice tone="warning" className="mt-3" title={said.title}>{said.text}</Notice>}</div>;
}
