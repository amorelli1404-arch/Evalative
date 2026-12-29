import { COLORS, TYPE } from "../../theme";

/** How the lists of the Team cards look: running text, the name a row starts with, and the line above each row. */
export const BODY = { ...TYPE.body, color: COLORS.inkMuted } as const;
export const NAME = { ...TYPE.body, fontWeight: 550, color: COLORS.ink } as const;
export const PROBLEM = { ...TYPE.body, color: COLORS.clay } as const;
export const ROW = { borderTop: `1px solid ${COLORS.hairline}` } as const;

export const countOf = (count: number, one: string, many: string): string => `${count.toLocaleString("en-US")} ${count === 1 ? one : many}`;
