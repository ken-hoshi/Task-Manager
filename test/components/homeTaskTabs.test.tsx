// ホームの「自分のタスク」と「チームの未完了のタスク」のタブ（HomeTaskTabs）。
// タブの名前・選ばれているタブ・ボタンの状態で確かめる。
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import HomeTaskTabs from "@/app/task/homeTaskTabs/homeTaskTabs";
import { resetSupabaseMock } from "../helpers/mockSupabase";
import { statuses, task } from "./taskFixtures";

jest.mock("../../app/lib/supabase/client", () => ({
  clientSupabase: require("../helpers/mockSupabase").mockClient,
}));
jest.mock("@/app/provider/notificationProvider", () => ({
  useNotificationContext: () => ({ setNotificationValue: jest.fn() }),
}));
jest.mock("@/app/provider/pageUpdateProvider", () => ({
  usePageUpdateContext: () => ({ refreshKey: 0, requestRefresh: jest.fn() }),
}));
jest.mock("@/app/provider/displayWorkspaceIdProvider", () => ({
  useDisplayWorkspaceIdContext: () => ({ displayWorkspaceId: 1 }),
}));
jest.mock("@/app/provider/flashDisplayProvider", () => ({
  useFlashDisplayContext: () => ({ newItem: { id: 0, target: 0 } }),
}));
jest.mock("@/app/lib/postMailNotifications", () => ({
  postMailNotifications: jest.fn(async () => undefined),
}));
// Supabase を呼ぶ子の部品・ポップアップは、タブの確認に関係しないので空にする
jest.mock("@/app/component/comment/comment", () => () => null);
jest.mock("@/app/component/taskPopup/taskPopup", () => () => null);
jest.mock("@/app/component/projectPopup/projectPopup", () => () => null);
jest.mock("@/app/lib/api/getTaskGenreData", () => ({
  getTaskGenreData: jest.fn(async () => [require("./taskFixtures").genre]),
}));
jest.mock("@/app/lib/api/fetchAttachedFiles", () => ({
  fetchAttachedFiles: jest.fn(async () => require("./taskFixtures").attachedFiles()),
}));

beforeEach(() => {
  jest.clearAllMocks();
  resetSupabaseMock();
});

const myTasks = [
  { ...task, id: 1, task_name: "自分の作業", status_id: 2, task_status: { status: "Processing" } },
  { ...task, id: 2, task_name: "終えた作業", status_id: 3, task_status: { status: "Completed" } },
];
const teamTasks = [
  { ...task, id: 3, task_name: "チームの作業A" },
  { ...task, id: 4, task_name: "チームの作業B" },
  { ...task, id: 5, task_name: "チームの作業C" },
];

const renderTabs = async () => {
  await act(async () => {
    render(<HomeTaskTabs myTasks={myTasks} teamTasks={teamTasks} userId={5} statuses={statuses} />);
  });
};

// Radix の Tabs は mousedown で切り替わる（ブラウザの click は mousedown を含む）
const selectTab = (name: RegExp) => fireEvent.mouseDown(screen.getByRole("tab", { name }));

describe("HomeTaskTabs", () => {
  it("2つのタブに件数を添え、最初は自分のタスクを選ぶ", async () => {
    await renderTabs();

    const tabs = within(screen.getByRole("tablist", { name: "ホームのタスク" })).getAllByRole("tab");
    expect(tabs.map((tab) => tab.textContent)).toEqual(["自分のタスク2（2件）", "チームの未完了のタスク3（3件）"]);
    expect(screen.getByRole("tab", { name: /^自分のタスク/ })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tab", { name: /^チームの未完了のタスク/ })).toHaveAttribute("aria-selected", "false");
  });

  it("タブを押すと、選ばれているタブと出ているパネルが替わる", async () => {
    await renderTabs();
    // 2つのパネルは切り替えても描いたまま残し、選んでいないほうを隠す（隠すのは data-state が inactive のとき）
    const panelOf = (name: RegExp) =>
      document.getElementById(screen.getByRole("tab", { name }).getAttribute("aria-controls")!)!;

    selectTab(/^チームの未完了のタスク/);

    expect(screen.getByRole("tab", { name: /^チームの未完了のタスク/ })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tab", { name: /^自分のタスク/ })).toHaveAttribute("aria-selected", "false");
    expect(panelOf(/^チームの未完了のタスク/)).toHaveAttribute("data-state", "active");
    expect(panelOf(/^自分のタスク/)).toHaveAttribute("data-state", "inactive");
  });

  it("タブを切り替えて戻っても、開いた詳細は開いたまま残る", async () => {
    await renderTabs();
    fireEvent.click(screen.getByRole("button", { name: "自分の作業" }));

    selectTab(/^チームの未完了のタスク/);
    selectTab(/^自分のタスク/);

    expect(screen.getByRole("button", { name: "自分の作業" })).toHaveAttribute("aria-expanded", "true");
  });

  it("「未完了だけ表示」で表の件数が減ると、タブの件数も減る", async () => {
    await renderTabs();

    fireEvent.click(screen.getByRole("button", { name: "未完了だけ表示" }));

    await waitFor(() => expect(screen.getByRole("tab", { name: /^自分のタスク/ })).toHaveTextContent("自分のタスク1（1件）"));
  });

  it("タブの行に、チームの要注意の件数の札を出す", async () => {
    await renderTabs();

    // task の締切は 2024 年なので、チームの3件はすべて期限切れ
    const alerts = screen.getByRole("list", { name: "チームの要注意" });
    expect(within(alerts).getAllByRole("listitem").map((li) => li.textContent)).toEqual([
      "チームの期限切れ3件",
      "チームの2日以内0件",
    ]);
  });
});
