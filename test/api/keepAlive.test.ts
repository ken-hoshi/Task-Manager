/**
 * @jest-environment node
 */
// NextResponse は Fetch API の Response を使うので、jsdom ではなく node の環境で動かす
import { GET } from "@/app/api/keepAlive/route";

const rpc = jest.fn();

jest.mock("../../app/lib/supabase/client", () => ({
  clientSupabase: { rpc: (...args: unknown[]) => rpc(...args) },
}));

const SECRET = "test-cron-secret-0123456789";
const ORIGINAL_SECRET = process.env.CRON_SECRET;

const request = (authorization?: string) =>
  new Request("http://localhost/api/keepAlive", {
    headers: authorization ? { authorization } : {},
  });

beforeEach(() => {
  rpc.mockReset();
  // 断るべき呼び出しで DB まで進んでしまったら、200 が返って分かるようにする
  rpc.mockResolvedValue({ data: 3, error: null });
  process.env.CRON_SECRET = SECRET;
  jest.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  jest.restoreAllMocks();
  if (ORIGINAL_SECRET === undefined) delete process.env.CRON_SECRET;
  else process.env.CRON_SECRET = ORIGINAL_SECRET;
});

describe("GET /api/keepAlive", () => {
  it("合言葉が合えば keep_alive を呼び、状態の件数を 200 で返す", async () => {
    rpc.mockResolvedValue({ data: 3, error: null });

    const res = await GET(request(`Bearer ${SECRET}`));

    expect(rpc).toHaveBeenCalledWith("keep_alive");
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, statusCount: 3 });
  });

  it("DB がエラーを返したら 500 を返し、エラーの中身は返さない", async () => {
    rpc.mockResolvedValue({ data: null, error: { message: "boom" } });

    const res = await GET(request(`Bearer ${SECRET}`));

    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ ok: false });
  });

  it.each([
    ["Authorization が無い", undefined],
    ["合言葉が違う", "Bearer wrong-secret"],
    ["Bearer が付いていない", SECRET],
  ])("%s ときは 401 を返し、DB を呼ばない", async (_label, authorization) => {
    const res = await GET(request(authorization));

    expect(res.status).toBe(401);
    expect(rpc).not.toHaveBeenCalled();
  });

  it("サーバーに CRON_SECRET が無いときは、だれの呼び出しも 401 にする", async () => {
    delete process.env.CRON_SECRET;

    const res = await GET(request("Bearer undefined"));

    expect(res.status).toBe(401);
    expect(rpc).not.toHaveBeenCalled();
  });
});
