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
    <main className="flex flex-1 flex-col items-center justify-center gap-6 p-8 pt-16">
      <Balloons house className="w-48 motion-safe:animate-[float_6s_ease-in-out_infinite]" />
      <div className="text-center">
        <h1 className="font-display text-3xl">ふたりの冒険準備</h1>
        <p className="mt-2 text-muted">結婚式という大冒険へ、ふたりで出発しよう</p>
      </div>
      <form action={signIn}>
        <button className="btn bg-balloon-red px-6 py-3">Google でログイン</button>
      </form>
    </main>
  );
}
