// ローカル Supabase 専用: npm run test:rls
import { createClient } from "@supabase/supabase-js";
import { createHmac, randomUUID } from "node:crypto";
import { afterAll, beforeAll, expect, test } from "vitest";

const { API_URL, ANON_KEY, SERVICE_ROLE_KEY, JWT_SECRET } = process.env;
const admin = createClient(API_URL!, SERVICE_ROLE_KEY!);
const TABLES = ["members", "households", "guests", "estimates", "estimate_items", "estimate_categories", "bgm_scenes", "bgm_songs"];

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

// テスト用のシーンと候補曲を消す（候補曲があるとシーンは削除できない）
async function cleanBgm() {
  const { data } = await admin.from("bgm_scenes").select("id").like("name", "rls-test%");
  const ids = (data ?? []).map((s) => s.id);
  await admin.from("bgm_songs").delete().in("scene_id", ids);
  await admin.from("bgm_scenes").delete().in("id", ids);
}

let member: Awaited<ReturnType<typeof signedIn>>;
let outsider: typeof member;
let estimateId: string;
let categoryId: string;
let sceneId: string;
let existingSongId: string;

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
  await cleanBgm();
  const { data: scene } = await admin.from("bgm_scenes").insert({ name: "rls-test" }).select().single();
  sceneId = scene!.id;
  const { data: song } = await admin.from("bgm_songs").insert({ scene_id: sceneId, title: "既存の候補" }).select().single();
  existingSongId = song!.id;
  await admin.from("estimate_items").insert({ estimate_id: estimateId, category_id: categoryId, name: "料理", unit_price: 15000, quantity: 60 });
  member = await signedIn("member@example.com");
  outsider = await signedIn("outsider@example.com");
});

// アイテムは全画面の選択肢に出るので、テスト用のものは残さない（明細を先に消す）
afterAll(async () => {
  await admin.from("estimates").delete().like("notes", "rls-test%");
  await admin.from("estimate_categories").delete().like("name", "rls-test%");
  await cleanBgm();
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

test("bgm: scenes with songs cannot be deleted, http urls are rejected", async () => {
  expect((await member.from("bgm_scenes").delete().eq("id", sceneId)).error?.code).toBe("23503");
  expect((await member.from("bgm_songs").insert({ scene_id: sceneId, title: "x", youtube_url: "http://example.com" })).error?.code).toBe("23514");
});

test("bgm: decide_bgm_song keeps one decision in single scenes and adds in multiple scenes", async () => {
  const { data: s2 } = await member.from("bgm_songs").insert({ scene_id: sceneId, title: "切替先" }).select().single();
  const decide = (id: string, decided: boolean) => member.rpc("decide_bgm_song", { song_id: id, decided });
  const decidedTitles = async () =>
    ((await admin.from("bgm_songs").select("title").eq("scene_id", sceneId).eq("is_decided", true).order("title")).data ?? []).map((r) => r.title);

  // 1曲のシーン: 新しく決定すると前の決定が外れる
  expect((await decide(existingSongId, true)).error).toBeNull();
  expect(await decidedTitles()).toEqual(["既存の候補"]);
  expect((await decide(s2!.id, true)).error).toBeNull();
  expect(await decidedTitles()).toEqual(["切替先"]);
  // 2人が同時に別の曲を決定しても、1曲のシーンでは決定が重ならない（シーンの行ロック）
  await Promise.all([decide(existingSongId, true), decide(s2!.id, true)]);
  expect(await decidedTitles()).toHaveLength(1);
  await decide(s2!.id, true);

  // 複数曲のシーン: 決定を追加できる
  await member.from("bgm_scenes").update({ allow_multiple: true }).eq("id", sceneId);
  expect((await decide(existingSongId, true)).error).toBeNull();
  expect(await decidedTitles()).toEqual(["切替先", "既存の候補"]);
  expect((await decide(s2!.id, false)).error).toBeNull();
  expect(await decidedTitles()).toEqual(["既存の候補"]);

  await member.from("bgm_scenes").update({ allow_multiple: false }).eq("id", sceneId);
  await decide(existingSongId, false);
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
    expect((await c.from("bgm_scenes").insert({ name: "rls-test-x" })).error).not.toBeNull();
    expect((await c.from("bgm_songs").insert({ scene_id: sceneId, title: "侵入" })).error).not.toBeNull();
    expect((await c.from("bgm_songs").update({ title: "侵入" }).eq("scene_id", sceneId).select()).data ?? []).toEqual([]);
    expect((await c.from("bgm_songs").delete().eq("scene_id", sceneId).select()).data ?? []).toEqual([]);
    expect((await c.from("bgm_scenes").update({ name: "侵入" }).eq("id", sceneId).select()).data ?? []).toEqual([]);
    expect((await c.from("bgm_scenes").delete().eq("id", sceneId).select()).data ?? []).toEqual([]);
    await c.rpc("decide_bgm_song", { song_id: existingSongId, decided: true });
    const { data: untouched } = await admin.from("bgm_songs").select("title, is_decided").eq("id", existingSongId).single();
    expect(untouched).toEqual({ title: "既存の候補", is_decided: false });
    expect(itemError).not.toBeNull();
    const { data: hacked } = await c.from("estimate_items").update({ unit_price: 0 }).eq("estimate_id", estimateId).select();
    expect(hacked ?? []).toEqual([]);
  });
}
