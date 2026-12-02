// 実績の入力（useTaskResultForm）。送る値を確かめる
import { act, renderHook } from "@testing-library/react";
import { useTaskResultForm } from "@/app/hooks/useTaskResultForm";
import { opsOf, resetSupabaseMock } from "../helpers/mockSupabase";

jest.mock("../../app/lib/supabase/client", () => ({
  clientSupabase: require("../helpers/mockSupabase").mockClient,
}));
jest.mock("@/app/provider/notificationProvider", () => ({
  useNotificationContext: () => ({ setNotificationValue: jest.fn() }),
}));
jest.mock("@/app/provider/pageUpdateProvider", () => ({
  usePageUpdateContext: () => ({ requestRefresh: jest.fn() }),
}));

beforeEach(() => {
  resetSupabaseMock();
});

it("実績の期間は、時刻を付けない日付の文字列で送る（時刻を付けると、UTC との時差で日付がずれる地域がある）", async () => {
  const { result } = renderHook(() => useTaskResultForm());

  act(() => {
    result.current.handleResultDateRangeChange([new Date(2024, 3, 1), new Date(2024, 3, 2)]);
  });
  await act(async () => {
    await result.current.handleSubmit({ preventDefault: () => {} }, 1);
  });

  expect(opsOf("tasks")).toContainEqual([
    "update",
    [{ result_start_date: "2024-04-01", result_deadline_date: "2024-04-02", number_of_result_days: 2 }],
  ]);
});
