// ローカル Supabase 専用: npm run test:rls
import { createClient } from "@supabase/supabase-js";
import { createHmac, randomUUID } from "node:crypto";
import { beforeAll, expect, test } from "vitest";

const { API_URL, ANON_KEY, SERVICE_ROLE_KEY, JWT_SECRET } = process.env;
const admin = createClient(API_URL!, SERVICE_ROLE_KEY!);
const TABLES = ["members", "households", "guests"];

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

beforeAll(async () => {
  await admin.from("guests").delete().like("notes", "rls-test%");
  await admin.from("members").upsert({ email: "member@example.com" });
  await admin.from("guests").insert({ last_name: "既存", side: "groom", relationship_category: "friend", notes: "rls-test" });
  member = await signedIn("member@example.com");
  outsider = await signedIn("outsider@example.com");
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
  });
}
