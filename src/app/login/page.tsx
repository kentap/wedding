import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Balloons } from "../balloons";

async function signIn() {
  "use server";
  const supabase = await createClient();
  const origin = (await headers()).get("origin");
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: `${origin}/auth/callback`,
      // 毎回アカウントを選ばせる（別アカウントからの切り替え用）
      queryParams: { prompt: "select_account" },
    },
  });
  if (error) throw error;
  redirect(data.url);
}

export default function LoginPage() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-8 p-6 pt-12 pb-28">
      <Balloons house className="w-52 motion-safe:animate-[float_6s_ease-in-out_infinite]" />
      <div className="card flex w-full max-w-sm flex-col items-center gap-5 px-6 py-8 text-center">
        <p className="font-display text-sm tracking-[0.35em] text-muted">OUR WEDDING JOURNEY</p>
        <h1 className="font-display text-3xl">ふたりの冒険準備</h1>
        <p className="text-sm leading-relaxed text-muted">
          結婚式という大冒険へ、
          <br />
          ふたりで出発しよう
        </p>
        <form action={signIn} className="w-full">
          <button className="btn w-full bg-balloon-red py-3">Google でログイン</button>
        </form>
      </div>
    </main>
  );
}
