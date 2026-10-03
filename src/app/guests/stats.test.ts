import { expect, test } from "vitest";
import type { Guest } from "./constants";
import { summarize } from "./stats";

const g = (p: Partial<Guest>) =>
  ({ side: "groom", relationship_category: "friend", contact_status: "candidate", attendance: "unknown", is_child: false, allergies: null, ...p }) as Guest;

test("summarize excludes skipped guests from totals", () => {
  const s = summarize([
    g({ attendance: "yes", is_child: true, allergies: "えび" }),
    g({ side: "bride", attendance: "no" }),
    g({ contact_status: "skipped" }),
  ]);
  expect(s.total).toBe(2);
  expect(s.expected).toBe(1);
  expect(s.attendance.find((a) => a.label === "出席")?.count).toBe(1);
  expect(s.side.map((x) => x.count)).toEqual([1, 1, 0]);
  expect(s.contact.find((c) => c.label === "見送り")?.count).toBe(1);
  expect(s.attendingChildren).toBe(1);
  expect(s.attendingWithAllergies).toBe(1);
});
