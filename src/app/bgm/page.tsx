import { ListEditor } from "@/components/list-editor";
import { createClient } from "@/lib/supabase/server";
import { DeleteButton } from "../guests/guest-form";
import { decideSong, deleteScene, deleteSong, saveScene } from "./actions";
import { Player } from "./player";
import { ISUM, mediaOf, type Scene, type Song } from "./schema";
import { SongForm } from "./song-form";

// ISUM の状態の色（デザインガイド: 完了は green、否定は red、未定は line）
const ISUM_COLOR = { unknown: "bg-line", registered: "bg-balloon-green/40", not_registered: "bg-balloon-red/30" } as const;

export default async function BgmPage() {
  const supabase = await createClient();
  const [scenes, songs] = await Promise.all([
    supabase.from("bgm_scenes").select("id, name, sort_order, allow_multiple").order("sort_order").order("name"),
    supabase.from("bgm_songs").select("*").order("created_at"),
  ]);
  const allScenes = (scenes.data ?? []) as Scene[];
  const byScene = Object.groupBy((songs.data ?? []) as Song[], (s) => s.scene_id);
  const decided = allScenes.filter((s) => byScene[s.id]?.some((x) => x.is_decided)).length;
  const unclear = ((songs.data ?? []) as Song[]).filter((s) => s.is_decided && s.isum !== "registered").length;
  const usage = Object.fromEntries(Object.entries(byScene).map(([k, v]) => [k, v!.length]));

  return (
    <main className="flex flex-col gap-4 p-4">
      <h1 className="font-display text-2xl">BGM</h1>
      <div className="card flex flex-wrap items-baseline gap-x-6 gap-y-1">
        <span><b className="font-display text-3xl">{decided}</b> / {allScenes.length} シーン決定</span>
        {unclear > 0 && <span className="text-sm text-balloon-red">決定曲のうち ISUM 未確認・登録なし {unclear} 曲</span>}
        <span className="text-xs text-muted">曲名で探して聴き、URL を貼って候補に登録します。YouTube はページ内で試聴、Amazon Music はリンクで開きます（それぞれログインした状態で再生）</span>
      </div>
      <DecidedList scenes={allScenes} byScene={byScene} />
      <ListEditor id="scenes" noun="シーン" usageLabel="候補曲" items={allScenes} usage={usage}
        hint="披露宴の流れに合わせて、シーンを追加・名前変更できます。「複数」にしたシーン（歓談など）は複数曲を決定できます。"
        flag={{ key: "allow_multiple", label: "複数曲を決定できる", short: "複数" }} save={saveScene} remove={deleteScene} />

      {allScenes.map((scene) => {
        const list = byScene[scene.id] ?? [];
        const picks = list.filter((s) => s.is_decided);
        return (
          <section key={scene.id} id={`scene-${scene.id}`} className="card flex scroll-mt-4 flex-col gap-2">
            <h2 className="flex flex-wrap items-baseline gap-x-3 font-bold">
              {scene.name}
              {scene.allow_multiple && <span className="rounded-full bg-balloon-blue/30 px-2 text-xs font-normal">複数曲</span>}
              <span className="text-sm font-normal text-muted">
                {picks.length > 0
                  ? <>決定: <b className="text-ink">{picks.map((s) => s.title).join("、")}</b></>
                  : `未定（候補 ${list.length} 曲）`}
              </span>
            </h2>
            {list.map((song) => <SongRow key={song.id} song={song} scenes={allScenes} multiple={scene.allow_multiple} />)}
            <details>
              <summary className="cursor-pointer text-sm font-bold text-muted">＋ 候補を追加</summary>
              <SongForm sceneId={scene.id} scenes={allScenes} />
            </details>
          </section>
        );
      })}

    </main>
  );
}

// 決定曲だけをシーン順に一覧する（式場に伝えるときの確認用）。シーン名から各シーンの候補へ移動できる
function DecidedList({ scenes, byScene }: { scenes: Scene[]; byScene: Partial<Record<string, Song[]>> }) {
  const rows = scenes.map((scene) => ({ scene, songs: byScene[scene.id]?.filter((s) => s.is_decided) ?? [] }));
  return (
    <details open className="card">
      <summary className="cursor-pointer font-bold">
        決定曲リスト（{rows.filter((r) => r.songs.length > 0).length} / {rows.length} シーン）
      </summary>
      <ol className="mt-2 flex flex-col text-sm">
        {rows.map(({ scene, songs }) => (
          <li key={scene.id} className="grid grid-cols-[8rem_1fr] items-baseline gap-2 border-b border-line py-1.5 last:border-b-0 sm:grid-cols-[10rem_1fr]">
            <a href={`#scene-${scene.id}`} className="text-muted underline decoration-line hover:decoration-current">{scene.name}</a>
            {songs.length > 0 ? (
              <ul className="flex flex-col gap-1">
                {songs.map((song) => (
                  <li key={song.id} className="flex flex-wrap items-baseline justify-between gap-x-2">
                    <span><b>{song.title}</b>{song.artist && <span className="text-muted"> / {song.artist}</span>}</span>
                    <span className={`rounded-full px-2 text-xs ${ISUM_COLOR[song.isum]}`}>{ISUM[song.isum]}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <span className="text-muted">未定</span>
            )}
          </li>
        ))}
      </ol>
    </details>
  );
}

function SongRow({ song, scenes, multiple }: { song: Song; scenes: Scene[]; multiple: boolean }) {
  const youtube = song.youtube_url ? mediaOf(song.youtube_url) : null;
  return (
    <div className={`flex flex-col gap-2 rounded-xl border-2 p-2 ${song.is_decided ? "border-balloon-yellow bg-balloon-yellow/10" : "border-line"}`}>
      <div className="flex flex-wrap items-center gap-2">
        {song.is_decided && <span className="rounded-full bg-balloon-yellow px-2 text-xs font-bold">決定</span>}
        <b>{song.title}</b>
        {song.artist && <span className="text-sm text-muted">{song.artist}</span>}
        <span className={`rounded-full px-2 text-xs ${ISUM_COLOR[song.isum]}`}>{ISUM[song.isum]}</span>
        <form action={decideSong.bind(null, song.id, !song.is_decided)} className="ml-auto">
          <button className={`btn px-3 py-1 text-sm ${song.is_decided ? "bg-balloon-purple" : "bg-balloon-green"}`}>
            {song.is_decided ? "決定を外す" : multiple ? "決定に追加" : "これに決定"}
          </button>
        </form>
      </div>
      {song.notes && <p className="whitespace-pre-line text-sm">{song.notes}</p>}
      <Player songId={song.id} youtubeId={youtube?.kind === "youtube" ? youtube.id : null} amazonUrl={song.amazon_url}
        start={song.start_seconds} query={`${song.title} ${song.artist ?? ""}`} />
      <details>
        <summary className="cursor-pointer text-sm text-muted">編集</summary>
        <SongForm sceneId={song.scene_id} song={song} scenes={scenes} />
        <div className="mt-2 text-right">
          <DeleteButton action={deleteSong.bind(null, song.id)} message={`「${song.title}」を候補から削除しますか？`} />
        </div>
      </details>
    </div>
  );
}
