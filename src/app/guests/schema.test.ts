import { expect, test } from "vitest";
import { parseGuestForm } from "./schema";

const form = (o: Record<string, string>) => {
  const f = new FormData();
  Object.entries(o).forEach(([k, v]) => f.set(k, v));
  return f;
};
const base = {
  household_id: "", last_name: " 山田 ", first_name: "太郎", last_name_kana: "", first_name_kana: "",
  honorific: "様", side: "groom", relationship_category: "friend", relationship_detail: "",
  group_tag: "大学", priority: "must", contact_status: "candidate", attendance: "unknown",
  allergies: "", notes: "",
};

test("parseGuestForm trims, nulls empty fields and reads checkbox", () => {
  const r = parseGuestForm(form({ ...base, is_child: "on" }));
  expect(r.success && r.data).toMatchObject({
    last_name: "山田", household_id: null, relationship_detail: null, group_tag: "大学", is_child: true,
  });
});

test("parseGuestForm rejects unknown status and empty last name", () => {
  expect(parseGuestForm(form({ ...base, contact_status: "hacked" })).success).toBe(false);
  expect(parseGuestForm(form({ ...base, last_name: " " })).success).toBe(false);
});
