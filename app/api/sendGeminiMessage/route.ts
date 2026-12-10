import axios from "axios";
import { NextRequest, NextResponse } from "next/server";
import { clientSupabase } from "@/app/lib/supabase/client";
import { MAX_AI_MESSAGE_LENGTH } from "@/app/lib/aiMessageLimit";

const apiKey = process.env.GEMINI_API_KEY;

// 運営者の鍵で払うので、1回あたりの量に天井を付ける。登録すれば誰でも呼べる（人ごとの回数の上限はまだ無い。docs/known-issues.md）。
// maxOutputTokens は考える分（thinking）と答えを合わせた上限
const GENERATION_CONFIG = {
  maxOutputTokens: 4096,
  thinkingConfig: { thinkingBudget: 1024 },
};
// 上限で切れた答え（finishReason が MAX_TOKENS）に添える文
const TRUNCATED_NOTE = "（答えが長いため、途中で切れています。質問を分けると続きを聞けます）";

interface Part {
  text: string;
}

export async function POST(request: NextRequest) {
  // ログインしている人だけに Gemini を使わせる
  const token = request.headers.get("authorization")?.replace(/^Bearer /, "");
  const { data } = token
    ? await clientSupabase.auth.getUser(token)
    : { data: { user: null } };
  if (!data.user) {
    return NextResponse.json({ error: "ログインが必要です。" }, { status: 401 });
  }

  try {
    // 本文が JSON として壊れていても、500 ではなく 400 で断る
    const body: unknown = await request.json().catch(() => null);
    const message =
      body && typeof body === "object" ? (body as { message?: unknown }).message : undefined;

    if (typeof message !== "string" || !message) {
      return NextResponse.json({ error: "メッセージが提供されていません。" }, { status: 400 });
    }
    if (message.length > MAX_AI_MESSAGE_LENGTH) {
      return NextResponse.json(
        { error: `質問は${MAX_AI_MESSAGE_LENGTH}字までにしてください。` },
        { status: 400 }
      );
    }

    const response = await axios.post(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent`,
      {
        contents: [{ parts: [{ text: message }] }],
        generationConfig: GENERATION_CONFIG,
      },
      {
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
      }
    );

    const candidate = response.data?.candidates?.[0];
    const truncated = candidate?.finishReason === "MAX_TOKENS";
    const parts: Part[] | undefined = candidate?.content?.parts;
    if (!parts) {
      // 考える分で上限を使い切ると、答えが空のまま MAX_TOKENS で返る
      if (truncated) {
        return NextResponse.json({ content: TRUNCATED_NOTE });
      }
      throw new Error("応答データが有効ではありません。");
    }

    const messageContent = parts.map((part) => part.text).join("\n");

    return NextResponse.json({
      content: truncated ? `${messageContent}\n\n${TRUNCATED_NOTE}` : messageContent,
    });
  } catch (error) {
    console.error("Gemini APIエラー:", error instanceof Error ? error.message : error);
    return NextResponse.json({ error: "API呼び出しに失敗しました。" }, { status: 500 });
  }
}
