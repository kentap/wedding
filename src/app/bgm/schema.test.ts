import { expect, test } from "vitest";
import { formatStart, mediaOf, parseStart, songSchema } from "./schema";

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
  const base = { scene_id: "00000000-0000-4000-8000-000000000001", title: "曲", artist: "", url: "", start_seconds: "", isum: "unknown", notes: "" };
  expect(songSchema.parse(base)).toMatchObject({ url: null, start_seconds: 0, artist: null });
  expect(songSchema.parse({ ...base, url: "https://youtu.be/dQw4w9WgXcQ", start_seconds: "1:05" })).toMatchObject({ start_seconds: 65 });
  expect(songSchema.safeParse({ ...base, url: "https://example.com" }).error?.issues[0].message).toBe("YouTube か Amazon Music の URL を入力してください");
  expect(songSchema.safeParse({ ...base, start_seconds: "1分" }).error?.issues[0].message).toBe("開始位置は「1:23」の形で入力してください");
});
