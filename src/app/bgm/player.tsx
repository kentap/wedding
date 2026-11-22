"use client";

import { useEffect, useState } from "react";
import { formatStart, searchUrls } from "./schema";

// 同時に鳴らないよう、試聴を始めたら他のプレーヤーを閉じる
const EVENT = "bgm-play";
const LINK = "text-sm underline";
const external = { target: "_blank", rel: "noopener noreferrer" } as const;

// YouTube はページ内で試聴、Amazon Music はリンクで開く。URL がないほうは検索ページを開いて探す
export function Player({ songId, youtubeId, amazonUrl, start, query }: {
  songId: string; youtubeId: string | null; amazonUrl: string | null; start: number; query: string;
}) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const close = (e: Event) => (e as CustomEvent).detail !== songId && setOpen(false);
    window.addEventListener(EVENT, close);
    return () => window.removeEventListener(EVENT, close);
  }, [songId]);
  const toggle = () => {
    if (!open) window.dispatchEvent(new CustomEvent(EVENT, { detail: songId }));
    setOpen(!open);
  };
  const search = searchUrls(query);

  return (
    <div className="flex w-full flex-col gap-2">
      <div className="flex flex-wrap items-center gap-3">
        {youtubeId ? (
          <>
            <button type="button" onClick={toggle} className="btn bg-balloon-red px-3 py-1 text-sm">
              {open ? "■ 止める" : `▶ 試聴${start > 0 ? `（${formatStart(start)} から）` : ""}`}
            </button>
            {/* 権利者が埋め込みを禁止している動画は、ページ内で再生できないので YouTube で開く */}
            <a href={`https://www.youtube.com/watch?v=${youtubeId}&t=${start}s`} {...external} className={`${LINK} text-muted`}>
              YouTube で開く
            </a>
          </>
        ) : (
          <a href={search.youtube} {...external} className={`${LINK} text-muted`}>YouTube で探す</a>
        )}
        {amazonUrl ? (
          <a href={amazonUrl} {...external} className={`${LINK} text-balloon-blue`}>Amazon Music で開く</a>
        ) : (
          <a href={search.amazon} {...external} className={`${LINK} text-muted`}>Amazon Music で探す</a>
        )}
      </div>
      {open && youtubeId && (
        // youtube-nocookie ではなく www.youtube.com を使い、ブラウザのログイン状態（Premium など）で再生する
        <iframe src={`https://www.youtube.com/embed/${youtubeId}?start=${start}&autoplay=1&rel=0`} title="試聴"
          allow="autoplay; encrypted-media; picture-in-picture" allowFullScreen referrerPolicy="strict-origin-when-cross-origin"
          className="aspect-video w-full max-w-xl rounded-xl" />
      )}
    </div>
  );
}
