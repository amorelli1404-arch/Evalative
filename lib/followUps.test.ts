import { describe, expect, test } from "vitest";
import { MAX_FOLLOW_UPS, addFollowUp, dueState, localDay, parseFollowUps, removeFollowUp, sortFollowUps, toggleFollowUp, type FollowUp } from "./followUps";

const item = (id: string, dueOn: string | null = null, isDone = false): FollowUp => ({ id, text: id, dueOn, propertyId: null, isDone });

describe("follow-ups", () => {
  test("adds tidy text and refuses blanks, bad dates and a full list", () => {
    expect(addFollowUp([], { text: "  call   bank ", dueOn: "2026-13-40", propertyId: null }, "1")).toEqual([{ id: "1", text: "call bank", dueOn: null, propertyId: null, isDone: false }]);
    expect(addFollowUp([], { text: " ", dueOn: null, propertyId: null }, "1")).toEqual([]);
    const full = Array.from({ length: MAX_FOLLOW_UPS }, (_, i) => item(`${i}`));
    expect(addFollowUp(full, { text: "x", dueOn: null, propertyId: null }, "n")).toHaveLength(MAX_FOLLOW_UPS);
  });
  test("sorts by due date, undated after dated, done last", () => {
    expect(sortFollowUps([item("done", "2026-01-01", true), item("none"), item("late", "2026-12-30"), item("soon", "2026-12-22")]).map((i) => i.id)).toEqual(["soon", "late", "none", "done"]);
  });
  test("toggles and removes by id", () => {
    expect(toggleFollowUp([item("a"), item("b")], "b").map((i) => i.isDone)).toEqual([false, true]);
    expect(removeFollowUp([item("a"), item("b")], "a").map((i) => i.id)).toEqual(["b"]);
  });
  test("states whether something is overdue, due today or later", () => {
    expect(dueState(item("a", "2026-12-20"), "2026-12-21")).toEqual({ label: "Overdue since Dec 20", tone: "overdue" });
    expect(dueState(item("a", "2026-12-21"), "2026-12-21")?.tone).toBe("today");
    expect(dueState(item("a", "2026-12-20", true), "2026-12-21")?.tone).toBe("later");
    expect(dueState(item("a"), "2026-12-21")).toBeNull();
  });
  test("uses the local calendar day", () => expect(localDay(new Date(2026, 0, 5, 23, 59))).toBe("2026-01-05"));
  test("survives damaged storage", () => {
    expect(parseFollowUps("{")).toEqual([]);
    expect(parseFollowUps(JSON.stringify([{ id: "a", text: "ok", dueOn: "x" }, { id: 4 }, null]))).toEqual([{ id: "a", text: "ok", dueOn: null, propertyId: null, isDone: false }]);
  });
});
