"use client";

import { useEffect, useState } from "react";
import { formatStart, type Media } from "./schema";

// 同時に鳴らないよう、試聴を始めたら他のプレーヤーを閉じる
const EVENT = "bgm-play";

export function Player({ songId, media, url, start }: { songId: string; media: Media; url: string; start: number }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const close = (e: Event) => (e as CustomEvent).detail !== songId && setOpen(false);
    window.addEventListener(EVENT, close);
    return () => window.removeEventListener(EVENT, close);
  }, [songId]);

  if (media.kind === "amazon") {
    return (
      <a href={url} target="_blank" rel="noopener noreferrer" className="text-sm text-balloon-blue underline">
        Amazon Music で開く{start > 0 && `（開始位置 ${formatStart(start)} はアプリで指定してください）`}
      </a>
    );
  }
  const toggle = () => {
    if (!open) window.dispatchEvent(new CustomEvent(EVENT, { detail: songId }));
    setOpen(!open);
  };
  return (
    <div className="flex w-full flex-col gap-2">
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={toggle} className="btn bg-balloon-red px-3 py-1 text-sm">
          {open ? "■ 止める" : `▶ 試聴${start > 0 ? `（${formatStart(start)} から）` : ""}`}
        </button>
        {/* 権利者が埋め込みを禁止している動画は、ページ内で再生できないので YouTube で開く */}
        <a href={`https://www.youtube.com/watch?v=${media.id}&t=${start}s`} target="_blank" rel="noopener noreferrer"
          className="text-sm text-muted underline">YouTube で開く</a>
      </div>
      {open && (
        // youtube-nocookie ではなく www.youtube.com を使い、ブラウザのログイン状態（Premium など）で再生する
        <iframe src={`https://www.youtube.com/embed/${media.id}?start=${start}&autoplay=1&rel=0`} title="試聴"
          allow="autoplay; encrypted-media; picture-in-picture" allowFullScreen referrerPolicy="strict-origin-when-cross-origin"
          className="aspect-video w-full max-w-xl rounded-xl" />
      )}
    </div>
  );
}
