import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { clientSupabase } from "@/app/lib/supabase/client";

// ビルドのときに結果を固めず、呼ばれるたびに DB に問い合わせる
export const dynamic = "force-dynamic";

// 応答の時間から合言葉を当てられないように、同じ長さのハッシュにしてから一定の時間で比べる
const sameSecret = (a: string, b: string) =>
  timingSafeEqual(createHash("sha256").update(a).digest(), createHash("sha256").update(b).digest());

// Vercel Cron が毎日呼ぶ（vercel.json）。無料プランの Supabase が使われずに自動で止まるのを防ぐ。
// Vercel は環境変数 CRON_SECRET の値を Authorization: Bearer で送るので、合わない呼び出しは DB に進ませない
export async function GET(request: Request) {
  const cronSecret = process.env.CRON_SECRET;
  const authorization = request.headers.get("authorization") ?? "";
  if (!cronSecret || !sameSecret(authorization, `Bearer ${cronSecret}`)) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }

  const { data, error } = await clientSupabase.rpc("keep_alive");

  if (error) {
    console.error("Keep alive:", error.message);
    return NextResponse.json({ ok: false }, { status: 500 });
  }
  return NextResponse.json({ ok: true, statusCount: data });
}
