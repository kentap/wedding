"use client";

import { useState, useTransition } from "react";
import type { FormState } from "../guests/actions";
import { lookupYoutube, saveSong } from "./actions";
import { formatStart, ISUM, mediaOf, searchUrls, type Scene, type Song } from "./schema";

// 候補曲の追加・編集。失敗しても入力が消えないよう、Server Action を自前で呼ぶ
export function SongForm({ sceneId, song, scenes }: { sceneId: string; song?: Song; scenes: Scene[] }) {
  const [state, setState] = useState<FormState>({});
  const [pending, start] = useTransition();
  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    start(async () => {
      const result = await saveSong(song?.id ?? null, new FormData(form));
      setState(result);
      if (!result.error && !song) {
        form.reset();
        setLookup(null);
      }
    });
  };

  // YouTube の URL を貼ったら、動画の名前を曲名・アーティストに入れる（検索時の入力は不完全なことがあるため）。
  // 保存時に上書きせず入力欄に入れるのは、MV のタイトルなどを確認して直せるようにするため
  const [lookup, setLookup] = useState<string | null>(null);
  const fillFromYoutube = (e: React.FormEvent<HTMLInputElement>) => {
    const input = e.currentTarget;
    const media = mediaOf(input.value.trim());
    if (media?.kind !== "youtube" || media.id === lookup) return;
    setLookup(media.id);
    start(async () => {
      const info = await lookupYoutube(input.value.trim());
      if (!info) return setState({ message: "YouTube から曲名を取得できませんでした" });
      const form = input.form!;
      (form.elements.namedItem("title") as HTMLInputElement).value = info.title;
      (form.elements.namedItem("artist") as HTMLInputElement).value = info.artist;
      setState({ message: "YouTube から曲名・アーティストを入れました。必要なら直してから保存してください" });
    });
  };

  // 入力中の曲名とアーティストで検索ページを開く。聴いて決めたら URL を貼って登録する
  const search = (e: React.MouseEvent<HTMLButtonElement>, kind: "youtube" | "amazon") => {
    const field = (name: string) => (e.currentTarget.form!.elements.namedItem(name) as HTMLInputElement).value;
    const query = `${field("title")} ${field("artist")}`.trim();
    if (query) window.open(searchUrls(query)[kind], "_blank", "noopener,noreferrer");
  };

  return (
    <form onSubmit={submit} className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
      {song ? (
        <label className="label">
          シーン
          <select name="scene_id" defaultValue={song.scene_id} className="input">
            {scenes.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </label>
      ) : (
        <input type="hidden" name="scene_id" value={sceneId} />
      )}
      <label className="label">曲名<input name="title" defaultValue={song?.title} required maxLength={200} className="input" /></label>
      <label className="label">アーティスト<input name="artist" defaultValue={song?.artist ?? ""} maxLength={500} className="input" /></label>
      <div className="flex flex-wrap items-center gap-3 text-sm sm:col-span-2">
        <span className="text-muted">曲名・アーティストで探して、聴いたら URL を貼る:</span>
        <button type="button" onClick={(e) => search(e, "youtube")} className="underline">YouTube で探す</button>
        <button type="button" onClick={(e) => search(e, "amazon")} className="underline">Amazon Music で探す</button>
      </div>
      <label className="label">
        YouTube の URL（ページ内で試聴）
        <input name="youtube_url" type="url" defaultValue={song?.youtube_url ?? ""} onInput={fillFromYoutube}
          placeholder="https://www.youtube.com/watch?v=…（貼ると曲名を取得）" className="input" />
      </label>
      <label className="label">
        Amazon Music の URL
        <input name="amazon_url" type="url" defaultValue={song?.amazon_url ?? ""} placeholder="https://music.amazon.co.jp/…" className="input" />
      </label>
      <label className="label">
        試聴の開始位置（YouTube）
        <input name="start_seconds" defaultValue={song && song.start_seconds > 0 ? formatStart(song.start_seconds) : ""}
          placeholder="1:23（空欄なら頭から）" className="input" />
      </label>
      <label className="label">
        ISUM（式場で流せるか）
        <select name="isum" defaultValue={song?.isum ?? "unknown"} className="input">
          {Object.entries(ISUM).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
      </label>
      <label className="label sm:col-span-2">
        メモ
        <textarea name="notes" defaultValue={song?.notes ?? ""} rows={1} maxLength={500} className="input field-sizing-content resize-y" />
      </label>
      {state.error && <p className="text-balloon-red sm:col-span-2">{state.error}</p>}
      {state.message && <p className="font-bold sm:col-span-2">{state.message}</p>}
      <button disabled={pending} className="btn bg-balloon-blue justify-self-start sm:col-span-2">{song ? "保存" : "候補に追加"}</button>
    </form>
  );
}
