import type { Metadata, Viewport } from "next";
import { Cormorant_Garamond, Shippori_Mincho, Shippori_Mincho_B1 } from "next/font/google";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Balloons } from "./balloons";
import "./globals.css";

const body = Shippori_Mincho({ weight: ["400", "600"], subsets: ["latin"], variable: "--font-body" });
const title = Shippori_Mincho_B1({ weight: "800", subsets: ["latin"], variable: "--font-title" });
// 見出しの英字・数字用
const latin = Cormorant_Garamond({ weight: ["500", "700"], subsets: ["latin"], variable: "--font-latin" });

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
  { href: "/estimates", label: "見積" },
  { href: "/bgm", label: "BGM" },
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
    <html lang="ja" className={`${body.variable} ${title.variable} ${latin.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col font-sans">
        {data?.claims && (
          <header className="mx-auto flex w-full max-w-5xl flex-wrap items-center gap-x-4 gap-y-2 px-4 pt-4">
            <Link href="/" className="flex items-center gap-1.5">
              <Balloons className="h-11 w-11 motion-safe:animate-[float_6s_ease-in-out_infinite]" />
              <span className="flex flex-col leading-tight">
                <span className="font-display text-xl">ふたりの冒険準備</span>
                <span className="font-display text-[11px] tracking-[0.3em] text-muted">OUR WEDDING JOURNEY</span>
              </span>
            </Link>
            <nav className="order-last flex w-full gap-2 sm:order-none sm:w-auto">
              {isMember &&
                NAV.map((n) => (
                  <Link key={n.href} href={n.href}
                    className="flex-1 rounded-lg border-2 border-dashed border-line bg-paper/90 px-4 py-1.5 text-center font-bold tracking-wider shadow-sm transition hover:-rotate-1 hover:bg-paper sm:flex-none">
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
