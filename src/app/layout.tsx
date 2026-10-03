import type { Metadata, Viewport } from "next";
import { Mochiy_Pop_One, Zen_Maru_Gothic } from "next/font/google";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Balloons } from "./balloons";
import "./globals.css";

const maru = Zen_Maru_Gothic({ weight: ["500", "700"], subsets: ["latin"], variable: "--font-maru" });
const pop = Mochiy_Pop_One({ weight: "400", subsets: ["latin"], variable: "--font-pop" });

export const metadata: Metadata = {
  title: "ふたりの冒険準備",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: "#bfe3f2" };

// モジュールを追加したらここに1行足す
const NAV = [
  { href: "/", label: "ホーム" },
  { href: "/guests", label: "招待者" },
  { href: "/households", label: "世帯" },
];

async function signOut() {
  "use server";
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const isMember = data?.claims ? (await supabase.rpc("is_member")).data === true : false;

  return (
    <html lang="ja" className={`${maru.variable} ${pop.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col font-sans">
        {data?.claims && (
          <header className="mx-auto flex w-full max-w-5xl flex-wrap items-center gap-x-4 gap-y-2 px-4 pt-4">
            <Link href="/" className="flex items-center gap-1">
              <Balloons className="h-10 w-10" />
              <span className="font-display text-lg">ふたりの冒険準備</span>
            </Link>
            <nav className="order-last flex w-full gap-2 sm:order-none sm:w-auto">
              {isMember &&
                NAV.map((n) => (
                  <Link key={n.href} href={n.href}
                    className="flex-1 rounded-full bg-paper/80 px-4 py-1.5 text-center font-bold shadow-sm hover:bg-paper sm:flex-none">
                    {n.label}
                  </Link>
                ))}
            </nav>
            <form action={signOut} className="ml-auto">
              <button className="text-sm text-muted hover:underline">ログアウト</button>
            </form>
          </header>
        )}
        <div className="mx-auto w-full max-w-5xl flex-1">
          {data?.claims && !isMember ? (
            <main className="card m-4">アクセス権がありません（{String(data.claims.email)}）</main>
          ) : (
            children
          )}
        </div>
      </body>
    </html>
  );
}
