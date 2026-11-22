import { expect, test } from "vitest";
import { formatStart, mediaOf, parseSceneForm, parseStart, searchUrls, songInfoOf, songSchema } from "./schema";

test("mediaOf recognizes YouTube links in their common shapes", () => {
  for (const url of [
    "https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=42s",
    "https://youtu.be/dQw4w9WgXcQ?si=abc",
    "https://m.youtube.com/watch?v=dQw4w9WgXcQ",
    "https://music.youtube.com/watch?v=dQw4w9WgXcQ&list=x",
    "https://www.youtube.com/shorts/dQw4w9WgXcQ",
    "https://www.youtube.com/embed/dQw4w9WgXcQ",
  ]) expect(mediaOf(url)).toEqual({ kind: "youtube", id: "dQw4w9WgXcQ" });
});

test("mediaOf recognizes Amazon Music and rejects everything else", () => {
  expect(mediaOf("https://music.amazon.co.jp/tracks/B0XXXX")).toEqual({ kind: "amazon" });
  expect(mediaOf("https://www.amazon.co.jp/music/player/albums/B0XXXX")).toEqual({ kind: "amazon" });
  for (const url of [
    "http://www.youtube.com/watch?v=dQw4w9WgXcQ", // https のみ
    "https://www.youtube.com/watch?v=short",
    "https://youtube.com.evil.example/watch?v=dQw4w9WgXcQ",
    "https://www.amazon.co.jp/dp/B0XXXX", // 音楽以外の商品ページ
    "javascript:alert(1)",
    "not a url",
  ]) expect(mediaOf(url)).toBeNull();
});

test("start position accepts m:ss or seconds", () => {
  expect([parseStart(""), parseStart("83"), parseStart("1:23"), parseStart("10:05")]).toEqual([0, 83, 83, 605]);
  expect(parseStart("1分")).toBeNaN();
  expect([formatStart(0), formatStart(83), formatStart(605)]).toEqual(["0:00", "1:23", "10:05"]);
});

test("songSchema validates url and start position with readable messages", () => {
  const base = { scene_id: "00000000-0000-4000-8000-000000000001", title: "曲", artist: "", youtube_url: "", amazon_url: "", start_seconds: "", isum: "unknown", notes: "" };
  expect(songSchema.parse(base)).toMatchObject({ youtube_url: null, amazon_url: null, start_seconds: 0, artist: null });
  expect(songSchema.parse({
    ...base, youtube_url: "https://youtu.be/dQw4w9WgXcQ", amazon_url: "https://music.amazon.co.jp/tracks/B0X", start_seconds: "1:05",
  })).toMatchObject({ start_seconds: 65 });
  // 欄を取り違えたら教える
  expect(songSchema.safeParse({ ...base, youtube_url: "https://music.amazon.co.jp/tracks/B0X" }).error?.issues[0].message).toBe("YouTube の URL を入力してください");
  expect(songSchema.safeParse({ ...base, amazon_url: "https://youtu.be/dQw4w9WgXcQ" }).error?.issues[0].message).toBe("Amazon Music の URL を入力してください");
  expect(songSchema.safeParse({ ...base, start_seconds: "1分" }).error?.issues[0].message).toBe("開始位置は「1:23」の形で入力してください");
});

test("searchUrls builds search pages from title and artist", () => {
  expect(searchUrls(" 糸 中島みゆき ")).toEqual({
    youtube: "https://www.youtube.com/results?search_query=%E7%B3%B8%20%E4%B8%AD%E5%B3%B6%E3%81%BF%E3%82%86%E3%81%8D",
    amazon: "https://music.amazon.co.jp/search/%E7%B3%B8%20%E4%B8%AD%E5%B3%B6%E3%81%BF%E3%82%86%E3%81%8D",
  });
});

test("songInfoOf takes the song title and drops the Topic suffix from the channel", () => {
  expect(songInfoOf({ title: "糸", author_name: "Miyuki Nakajima - Topic" })).toEqual({ title: "糸", artist: "Miyuki Nakajima" });
  expect(songInfoOf({ title: "あいみょん - マリーゴールド【OFFICIAL MUSIC VIDEO】", author_name: "あいみょん" }))
    .toEqual({ title: "あいみょん - マリーゴールド【OFFICIAL MUSIC VIDEO】", artist: "あいみょん" });
});

test("parseSceneForm reads the multiple-songs checkbox", () => {
  const form = (multiple: boolean) => {
    const f = new FormData();
    f.set("name", "歓談");
    f.set("sort_order", "40");
    if (multiple) f.set("allow_multiple", "on");
    return parseSceneForm(f).data;
  };
  expect(form(true)).toEqual({ name: "歓談", sort_order: 40, allow_multiple: true });
  expect(form(false)?.allow_multiple).toBe(false);
});
