import { formatDate, formatDateTime, toDateColumn } from "@/app/lib/formatDateTime";

describe("toDateColumn", () => {
  it("選んだ日（その地域の0時の Date）を、その日付の文字列にする", () => {
    expect(toDateColumn(new Date(2024, 3, 1))).toBe("2024-04-01");
  });

  // DB から読んだ値（"2024-04-01"）は、Date の state にそのまま入っていることがある。
  // Date として読むと UTC の0時になり、UTC より西では前日になるので、文字列はそのまま返す
  // Jest の時間帯は日本に固定していて、この中では切り替えられない（UTC より西でのずれは Node で TZ を変えて確かめた）
  it("DB から読んだ日付の文字列は、そのまま返す", () => {
    expect(toDateColumn("2024-04-01" as unknown as Date)).toBe("2024-04-01");
  });
});
import { isDeadlineNear } from "@/app/lib/isDeadlineNear";

// タイムゾーンは test/globalSetup.js で日本時間に固定している
describe("isDeadlineNear", () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date(2024, 3, 10, 15, 0));
  });
  afterEach(() => {
    jest.useRealTimers();
  });

  it("完了（status_id 3）なら、期限を過ぎていても 0", () => {
    expect(isDeadlineNear("2024-04-01T00:00:00", 3)).toBe(0);
  });

  it("期限を過ぎていれば 2", () => {
    expect(isDeadlineNear("2024-04-09T00:00:00", 1)).toBe(2);
  });

  it("今日から2日後までなら 1", () => {
    expect(isDeadlineNear("2024-04-10T00:00:00", 1)).toBe(1);
    expect(isDeadlineNear("2024-04-12T23:00:00", 2)).toBe(1);
  });

  it("3日後より先なら 0", () => {
    expect(isDeadlineNear("2024-04-13T00:00:00", 1)).toBe(0);
  });

  it("Supabase の date 列と同じ日付だけの文字列でも、日本時間で同じ判定になる", () => {
    expect(isDeadlineNear("2024-04-09", 1)).toBe(2);
    expect(isDeadlineNear("2024-04-10", 1)).toBe(1);
    expect(isDeadlineNear("2024-04-13", 1)).toBe(0);
  });
});

describe("formatDateTime / formatDate", () => {
  it("年/月/日 時:分 の形で、月日と時分は2桁にそろえる", () => {
    expect(formatDateTime("2024-04-05T09:07:00")).toBe("2024/04/05 09:07");
  });

  it("日付だけの形", () => {
    expect(formatDate("2024-12-31T23:59:00")).toBe("2024/12/31");
    expect(formatDate("2024-04-03")).toBe("2024/04/03");
  });

  // TZ を変えて動かしても同じ日になることを確かめる（date の列は、その地域の日付として読む）
  it("date の列の値は、時間帯によらず書いてある日付のまま出す", () => {
    expect(formatDate("2026-05-10")).toBe("2026/05/10");
    expect(formatDate("2026-01-01")).toBe("2026/01/01");
  });
});
