import { fetchAttachedFiles } from "@/app/lib/api/fetchAttachedFiles";
import { mockClient, resetSupabaseMock, setResponses } from "../helpers/mockSupabase";

jest.mock("../../app/lib/supabase/client", () => ({
  clientSupabase: require("../helpers/mockSupabase").mockClient,
}));

const ok = (data: unknown) => ({ data, error: null });

// jsdom には URL.createObjectURL が無いので、渡された Blob を控える形で差し替える
const createdBlobs: Blob[] = [];
const originalCreateObjectURL = URL.createObjectURL;

beforeEach(() => {
  resetSupabaseMock();
  createdBlobs.length = 0;
  URL.createObjectURL = jest.fn((blob: Blob) => {
    createdBlobs.push(blob);
    return `blob:test/${createdBlobs.length}`;
  });
});
afterEach(() => {
  URL.createObjectURL = originalCreateObjectURL;
  jest.restoreAllMocks();
});

describe("fetchAttachedFiles", () => {
  it("リンクの URL は、上げた人が決めた種類に関わらずダウンロードの形（application/octet-stream）で作る", async () => {
    setResponses("task_attachments", ok([
      { id: 7, task_id: 1, file_path: "public/page.html_20261209", file_name: "page.html" },
    ]));
    // ストレージは、上げたときの種類（ここでは HTML）のまま返す
    jest.spyOn(mockClient.storage, "from").mockReturnValue({
      download: async () => ({ data: new Blob(["<p>x</p>"], { type: "text/html" }), error: null }),
    } as unknown as ReturnType<typeof mockClient.storage.from>);

    const result = await fetchAttachedFiles(1, [1]);

    expect(createdBlobs).toHaveLength(1);
    expect(createdBlobs[0].type).toBe("application/octet-stream");
    // 編集のポップアップが使う File は、元の名前と種類のまま
    const [entry] = result[0].fileDataArray;
    expect(entry.file.name).toBe("page.html");
    expect(entry.file.type).toBe("text/html");
    // 種類だけを変え、中身はファイルと同じ
    expect(createdBlobs[0].size).toBe(entry.file.size);
    expect(entry.url).toBe("blob:test/1");
    expect(entry.attachmentId).toBe(7);
  });
});
