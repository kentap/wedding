"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import type { FormState } from "../guests/actions";
import { mediaOf, oembedSchema, parseSceneForm, parseSongForm, songInfoOf } from "./schema";

const uuid = z.uuid();

export async function saveScene(id: string | null, _: FormState, form: FormData): Promise<FormState> {
  const parsed = parseSceneForm(form);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const supabase = await createClient();
  const { error } = id
    ? await supabase.from("bgm_scenes").update(parsed.data).eq("id", uuid.parse(id))
    : await supabase.from("bgm_scenes").insert(parsed.data);
  if (error?.code === "23505") return { error: `「${parsed.data.name}」は既にあります` };
  if (error) return { error: error.message };
  revalidatePath("/", "layout");
  return {};
}

// 候補曲があるシーンは DB の外部キー（on delete restrict）で削除できない
export async function deleteScene(id: string) {
  const supabase = await createClient();
  const { error } = await supabase.from("bgm_scenes").delete().eq("id", uuid.parse(id));
  if (error) throw new Error(error.code === "23503" ? "候補曲があるシーンは削除できません" : error.message);
  revalidatePath("/", "layout");
}

export async function saveSong(id: string | null, form: FormData): Promise<FormState> {
  const parsed = parseSongForm(form);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const supabase = await createClient();
  if (id) {
    // 別のシーンへ移した曲は候補に戻す（移動先が1曲のシーンなら決定が重なるため）
    const songId = uuid.parse(id);
    const { data: current } = await supabase.from("bgm_songs").select("scene_id").eq("id", songId).single();
    const moved = current !== null && current.scene_id !== parsed.data.scene_id;
    const { error } = await supabase.from("bgm_songs").update(moved ? { ...parsed.data, is_decided: false } : parsed.data).eq("id", songId);
    if (error) return { error: error.message };
  } else {
    const { error } = await supabase.from("bgm_songs").insert(parsed.data);
    if (error) return { error: error.message };
  }
  revalidatePath("/", "layout");
  return { message: "保存しました" };
}

export async function deleteSong(id: string) {
  const supabase = await createClient();
  const { error } = await supabase.from("bgm_songs").delete().eq("id", uuid.parse(id));
  if (error) throw error;
  revalidatePath("/", "layout");
}

// 決定はシーンに1曲。決定にするときは同じシーンの他の曲の決定を外す（DB 関数で1トランザクション）
export async function decideSong(id: string, decided: boolean) {
  const supabase = await createClient();
  const { error } = await supabase.rpc("decide_bgm_song", { song_id: uuid.parse(id), decided: z.boolean().parse(decided) });
  if (error) throw error;
  revalidatePath("/", "layout");
}

// YouTube の URL から曲名・アーティストを取得する（API キー不要の oEmbed）。
// 取得先は検証済みの動画 ID で組み立てた www.youtube.com の URL だけなので、任意の URL へのアクセスには使えない
export async function lookupYoutube(url: string) {
  const media = mediaOf(String(url));
  if (media?.kind !== "youtube") return null;
  const target = encodeURIComponent(`https://www.youtube.com/watch?v=${media.id}`);
  try {
    const res = await fetch(`https://www.youtube.com/oembed?format=json&url=${target}`, { signal: AbortSignal.timeout(5000) });
    if (!res.ok) return null;
    const parsed = oembedSchema.safeParse(await res.json());
    return parsed.success ? songInfoOf(parsed.data) : null;
  } catch {
    return null;
  }
}
