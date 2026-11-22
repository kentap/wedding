import { z } from "zod";
import { formToObject, keys, optional } from "../guests/schema";

// DB の check 制約と対応させる（supabase/migrations/*_bgm.sql）
export const ISUM = { unknown: "未確認", registered: "ISUM登録あり", not_registered: "ISUM登録なし" } as const;

// allow_multiple: 歓談など複数曲を決定できるシーン
export type Scene = { id: string; name: string; sort_order: number; allow_multiple: boolean };
export type Song = {
  id: string;
  scene_id: string;
  title: string;
  artist: string | null;
  youtube_url: string | null;
  amazon_url: string | null;
  start_seconds: number;
  isum: keyof typeof ISUM;
  is_decided: boolean;
  notes: string | null;
};

// URL がどのサービスか判定する。YouTube はページ内で再生、Amazon Music はリンクで開く
export type Media = { kind: "youtube"; id: string } | { kind: "amazon" };
export function mediaOf(url: string): Media | null {
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return null;
  }
  if (u.protocol !== "https:") return null;
  const host = u.hostname.replace(/^(www|m|music)\./, "");
  if (host === "youtube.com" || host === "youtu.be") {
    const id = host === "youtu.be"
      ? u.pathname.slice(1)
      : u.searchParams.get("v") ?? u.pathname.match(/^\/(?:embed|shorts|live)\/([^/]+)/)?.[1];
    return id && /^[\w-]{11}$/.test(id) ? { kind: "youtube", id } : null;
  }
  if (/(^|\.)amazon\.(co\.jp|com)$/.test(u.hostname) && (u.hostname.startsWith("music.") || u.pathname.startsWith("/music"))) {
    return { kind: "amazon" };
  }
  return null;
}

// 「1:23」や「83」を秒にする（空欄は 0）
export const parseStart = (v: string) => {
  const m = v.trim().match(/^(?:(\d+):)?(\d+)$/);
  if (!v.trim()) return 0;
  return m ? Number(m[1] ?? 0) * 60 + Number(m[2]) : NaN;
};
// 曲を探すときの検索ページ（別タブで開く）
export const searchUrls = (query: string) => {
  const q = encodeURIComponent(query.trim());
  return { youtube: `https://www.youtube.com/results?search_query=${q}`, amazon: `https://music.amazon.co.jp/search/${q}` };
};

// YouTube の oEmbed（動画のタイトルとチャンネル名）から曲名・アーティストを作る。
// 音源動画（「アーティスト - Topic」のチャンネル）はタイトルがそのまま曲名。それ以外は手で整えてもらう
export const oembedSchema = z.object({ title: z.string().max(500), author_name: z.string().max(500) });
export function songInfoOf({ title, author_name }: z.infer<typeof oembedSchema>) {
  return { title: title.trim(), artist: author_name.replace(/ - Topic$/, "").trim() };
}

export const formatStart = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

export const sceneSchema = z.object({
  name: z.string().trim().min(1, "シーン名は必須です").max(50),
  sort_order: z.coerce.number({ error: "「並び順」の値が不正です" }).int().min(0).max(10_000),
  allow_multiple: z.boolean(),
});

export const songSchema = z.object({
  scene_id: z.uuid({ error: "シーンを選んでください" }),
  title: z.string().trim().min(1, "曲名は必須です").max(200),
  artist: optional,
  youtube_url: optional.refine((v) => v === null || mediaOf(v)?.kind === "youtube", "YouTube の URL を入力してください"),
  amazon_url: optional.refine((v) => v === null || mediaOf(v)?.kind === "amazon", "Amazon Music の URL を入力してください"),
  start_seconds: z.string().transform(parseStart).pipe(
    z.number({ error: "開始位置は「1:23」の形で入力してください" }).int().min(0).max(36_000),
  ),
  isum: z.enum(keys(ISUM)),
  notes: optional,
});

export const parseSceneForm = (form: FormData) =>
  sceneSchema.safeParse({ ...formToObject(sceneSchema.shape, form), allow_multiple: form.get("allow_multiple") === "on" });
export const parseSongForm = (form: FormData) => songSchema.safeParse(formToObject(songSchema.shape, form));
