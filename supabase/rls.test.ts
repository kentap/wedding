// ローカル Supabase 専用: npm run test:rls
import { createClient } from "@supabase/supabase-js";
import { createHmac, randomUUID } from "node:crypto";
import { afterAll, beforeAll, expect, test } from "vitest";

const { API_URL, ANON_KEY, SERVICE_ROLE_KEY, JWT_SECRET } = process.env;
const admin = createClient(API_URL!, SERVICE_ROLE_KEY!);
const TABLES = ["members", "households", "guests", "estimates", "estimate_items", "estimate_categories"];

// Google ログイン後と同等のアクセストークンをローカルの JWT_SECRET で発行
async function signedIn(email: string) {
  const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const body = `${b64({ alg: "HS256", typ: "JWT" })}.${b64({
    sub: randomUUID(), email, role: "authenticated", aud: "authenticated",
    exp: Math.floor(Date.now() / 1000) + 600,
  })}`;
  const token = `${body}.${createHmac("sha256", JWT_SECRET!).update(body).digest("base64url")}`;
  return createClient(API_URL!, ANON_KEY!, {
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
}

let member: Awaited<ReturnType<typeof signedIn>>;
let outsider: typeof member;
let estimateId: string;
let categoryId: string;

beforeAll(async () => {
  await admin.from("guests").delete().like("notes", "rls-test%");
  await admin.from("estimates").delete().like("notes", "rls-test%"); // 明細は cascade
  await admin.from("members").upsert({ email: "member@example.com" });
  await admin.from("guests").insert({ last_name: "既存", side: "groom", relationship_category: "friend", notes: "rls-test" });
  const { data: est } = await admin.from("estimates").insert({ title: "初期", issued_on: "2026-10-01", notes: "rls-test" }).select().single();
  estimateId = est!.id;
  await admin.from("estimate_categories").delete().like("name", "rls-test%");
  const { data: cat } = await admin.from("estimate_categories").insert({ name: "rls-test" }).select().single();
  categoryId = cat!.id;
  await admin.from("estimate_items").insert({ estimate_id: estimateId, category_id: categoryId, name: "料理", unit_price: 15000, quantity: 60 });
  member = await signedIn("member@example.com");
  outsider = await signedIn("outsider@example.com");
});

// アイテムは全画面の選択肢に出るので、テスト用のものは残さない（明細を先に消す）
afterAll(async () => {
  await admin.from("estimates").delete().like("notes", "rls-test%");
  await admin.from("estimate_categories").delete().like("name", "rls-test%");
});

test("member can read and write guests, updated_by is set", async () => {
  const { data, error } = await member
    .from("guests")
    .insert({ last_name: "テスト", side: "bride", relationship_category: "family", notes: "rls-test-member" })
    .select()
    .single();
  expect(error).toBeNull();
  expect(data.updated_by).toBe("member@example.com");
});

test("member can write estimates and items", async () => {
  const { data, error } = await member
    .from("estimates")
    .insert({ title: "初期", issued_on: "2026-10-01", notes: "rls-test-member" })
    .select()
    .single();
  expect(error).toBeNull();
  expect(data.updated_by).toBe("member@example.com");
  const { error: itemError } = await member.from("estimate_items").insert({ estimate_id: data.id, category_id: categoryId, name: "ドレス", unit_price: 300000 });
  expect(itemError).toBeNull();
});

test("categories used by items cannot be deleted, unused ones can", async () => {
  const { error } = await member.from("estimate_categories").delete().eq("id", categoryId);
  expect(error?.code).toBe("23503");
  const { data: unused } = await member.from("estimate_categories").insert({ name: "rls-test-unused" }).select().single();
  expect(unused.updated_by).toBe("member@example.com");
  expect((await member.from("estimate_categories").delete().eq("id", unused.id)).error).toBeNull();
});

test("member cannot modify members", async () => {
  const { error } = await member.from("members").insert({ email: "evil@example.com" });
  expect(error).not.toBeNull();
});

for (const [who, client] of [["anon", () => createClient(API_URL!, ANON_KEY!)], ["outsider", () => outsider]] as const) {
  test(`${who} cannot read or write any table`, async () => {
    const c = client();
    for (const t of TABLES) {
      const { data } = await c.from(t).select("*");
      expect(data ?? []).toEqual([]);
    }
    const { error } = await c
      .from("guests")
      .insert({ last_name: "侵入", side: "groom", relationship_category: "other", notes: "rls-test-x" });
    expect(error).not.toBeNull();
    const { data: updated } = await c.from("guests").update({ notes: "rls-test-hacked" }).neq("id", "00000000-0000-0000-0000-000000000000").select();
    expect(updated ?? []).toEqual([]);

    const { error: estError } = await c.from("estimates").insert({ title: "x", issued_on: "2026-10-01", notes: "rls-test-x" });
    expect(estError).not.toBeNull();
    const { error: itemError } = await c.from("estimate_items").insert({ estimate_id: estimateId, category_id: categoryId, name: "侵入", unit_price: 1 });
    expect((await c.from("estimate_categories").insert({ name: "rls-test-x" })).error).not.toBeNull();
    expect(itemError).not.toBeNull();
    const { data: hacked } = await c.from("estimate_items").update({ unit_price: 0 }).eq("estimate_id", estimateId).select();
    expect(hacked ?? []).toEqual([]);
  });
}
