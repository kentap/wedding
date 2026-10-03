"use client";

import Link from "next/link";
import { useActionState } from "react";
import { importGuests } from "../actions";

export function ImportForm() {
  const [state, action, pending] = useActionState(importGuests, {});
  return (
    <form action={action} className="card flex flex-col gap-3">
      <input type="file" name="file" accept=".csv,text/csv" required className="input" />
      {state.error && <p className="whitespace-pre-line text-red-600">{state.error}</p>}
      {state.message && (
        <p className="whitespace-pre-line">
          {state.message}{" "}
          <Link href="/guests" className="text-balloon-blue underline">一覧へ</Link>
        </p>
      )}
      <button disabled={pending} className="btn bg-balloon-red self-start">
        {pending ? "取り込み中…" : "取り込む"}
      </button>
    </form>
  );
}
