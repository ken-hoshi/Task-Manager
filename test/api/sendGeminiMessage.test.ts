/**
 * @jest-environment node
 */
// NextResponse は Fetch API の Response を使うので、jsdom ではなく node の環境で動かす
import { NextRequest } from "next/server";
import axios from "axios";
import { POST } from "@/app/api/sendGeminiMessage/route";

const getUser = jest.fn();

jest.mock("../../app/lib/supabase/client", () => ({
  clientSupabase: { auth: { getUser: (...args: unknown[]) => getUser(...args) } },
}));
jest.mock("axios", () => ({ __esModule: true, default: { post: jest.fn() } }));

const post = axios.post as jest.Mock;

const request = (body: unknown) =>
  new NextRequest("http://localhost/api/sendGeminiMessage", {
    method: "POST",
    headers: { authorization: "Bearer test-token", "content-type": "application/json" },
    body: JSON.stringify(body),
  });

beforeEach(() => {
  getUser.mockReset();
  post.mockReset();
  getUser.mockResolvedValue({ data: { user: { id: "auth-1" } } });
  post.mockResolvedValue({ data: { candidates: [{ content: { parts: [{ text: "答え" }] } }] } });
  jest.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  jest.restoreAllMocks();
});

describe("POST /api/sendGeminiMessage", () => {
  it("4000字を超える質問は 400 で断り、Gemini を呼ばない（運営者の鍵の費用に天井を付ける）", async () => {
    const res = await POST(request({ message: "あ".repeat(4001) }));

    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: "質問は4000字までにしてください。" });
    expect(post).not.toHaveBeenCalled();
  });

  it("文字列でない質問は 400 で断る", async () => {
    const res = await POST(request({ message: { text: "x" } }));

    expect(res.status).toBe(400);
    expect(post).not.toHaveBeenCalled();
  });

  it("4000字ちょうどの質問は、答えの長さと考える量に上限を付けて Gemini に送る", async () => {
    const message = "あ".repeat(4000);

    const res = await POST(request({ message }));

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ content: "答え" });
    expect(post).toHaveBeenCalledTimes(1);
    const [, payload] = post.mock.calls[0];
    expect(payload).toEqual({
      contents: [{ parts: [{ text: message }] }],
      generationConfig: { maxOutputTokens: 4096, thinkingConfig: { thinkingBudget: 1024 } },
    });
  });

  it("本文が JSON として壊れていれば、500 ではなく 400 で断る", async () => {
    const res = await POST(
      new NextRequest("http://localhost/api/sendGeminiMessage", {
        method: "POST",
        headers: { authorization: "Bearer test-token", "content-type": "application/json" },
        body: "{not json",
      })
    );

    expect(res.status).toBe(400);
    expect(post).not.toHaveBeenCalled();
  });

  it("答えが上限（MAX_TOKENS）で切れたら、切れたことを添えて返す", async () => {
    post.mockResolvedValue({
      data: { candidates: [{ finishReason: "MAX_TOKENS", content: { parts: [{ text: "途中まで" }] } }] },
    });

    const res = await POST(request({ message: "長い説明をして" }));

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      content: "途中まで\n\n（答えが長いため、途中で切れています。質問を分けると続きを聞けます）",
    });
  });

  it("考える分で上限を使い切って答えが空なら、切れたことだけを返す（500 にしない）", async () => {
    post.mockResolvedValue({ data: { candidates: [{ finishReason: "MAX_TOKENS" }] } });

    const res = await POST(request({ message: "とても難しい質問" }));

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      content: "（答えが長いため、途中で切れています。質問を分けると続きを聞けます）",
    });
  });

  it("ログインしていなければ 401 で断り、Gemini を呼ばない", async () => {
    getUser.mockResolvedValue({ data: { user: null } });

    const res = await POST(request({ message: "質問" }));

    expect(res.status).toBe(401);
    expect(post).not.toHaveBeenCalled();
  });
});
