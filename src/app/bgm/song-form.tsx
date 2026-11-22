"use client";

import { useState, useTransition } from "react";
import type { FormState } from "../guests/actions";
import { saveSong } from "./actions";
import { formatStart, ISUM, type Scene, type Song } from "./schema";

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
      if (!result.error && !song) form.reset();
    });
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
      <label className="label">
        URL（YouTube か Amazon Music）
        <input name="url" type="url" defaultValue={song?.url ?? ""} placeholder="https://www.youtube.com/watch?v=…" className="input" />
      </label>
      <label className="label">
        試聴の開始位置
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
