/**
 * @jest-environment node
 */
// next.config.js が、すべてのページにセキュリティのヘッダーを付けることを確かめる
// eslint-disable-next-line @typescript-eslint/no-require-imports
const nextConfig = require("../../next.config.js");

type HeaderRule = { source: string; headers: { key: string; value: string }[] };

describe("next.config.js のヘッダー", () => {
  it("すべてのページに、ほかのサイトの枠に入れない・参照元を外へ送らない・種類を推測しないヘッダーを付ける", async () => {
    expect(typeof nextConfig.headers).toBe("function");

    const rules: HeaderRule[] = await nextConfig.headers();
    const all = rules.find((rule) => rule.source === "/:path*");
    expect(all).toBeDefined();

    const headers = Object.fromEntries(all!.headers.map((h) => [h.key, h.value]));
    expect(headers).toEqual({
      "Content-Security-Policy": "frame-ancestors 'none'",
      "X-Frame-Options": "DENY",
      "Referrer-Policy": "same-origin",
      "X-Content-Type-Options": "nosniff",
    });
  });
});
