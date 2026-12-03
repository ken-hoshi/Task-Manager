// ホームの右の列の「プロジェクト」（ProjectList）。画面に出る文字・ボタンとリンクの名前で確かめる。
// 小プロジェクトの詳細と「完了にする」はプロジェクト画面の帯に任せ、ここでは出さない（台帳 決定34）
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import ProjectList from "@/app/task/projectList/projectList";

const requestRefresh = jest.fn();
// 画面ごとに変えられるよう、context の値は変数で持つ
let newItem = { id: 0, target: 0 };

jest.mock("../../app/lib/supabase/client", () => ({
  clientSupabase: require("../helpers/mockSupabase").mockClient,
}));
jest.mock("@/app/provider/notificationProvider", () => ({
  useNotificationContext: () => ({ setNotificationValue: jest.fn() }),
}));
jest.mock("@/app/provider/pageUpdateProvider", () => ({
  usePageUpdateContext: () => ({ refreshKey: 0, requestRefresh }),
}));
jest.mock("@/app/provider/displayWorkspaceIdProvider", () => ({
  useDisplayWorkspaceIdContext: () => ({ displayWorkspaceId: 9 }),
}));
jest.mock("@/app/provider/flashDisplayProvider", () => ({
  useFlashDisplayContext: () => ({ newItem }),
}));
// ポップアップはカードの確認に関係しないので空にする
jest.mock("@/app/component/taskPopup/taskPopup", () => () => null);
jest.mock("@/app/component/projectPopup/projectPopup", () => () => null);

beforeEach(() => {
  jest.clearAllMocks();
  newItem = { id: 0, target: 0 };
});

const baseProps = {
  projectDataArray: [
    { id: 1, project_name: "検索画面" },
    { id: 2, project_name: "社内ツール" },
    { id: 3, project_name: "終わった案件" },
  ],
  smallProjectDataArray: [
    { id: 11, project_id: 1, small_project_name: "一覧", isFinished: false, details: "一覧の改修" },
    { id: 12, project_id: 1, small_project_name: "詳細", isFinished: true, details: null },
    { id: 21, project_id: 2, small_project_name: null, isFinished: false, details: "ツールの詳細" },
    { id: 31, project_id: 3, small_project_name: "まとめ", isFinished: true, details: null },
  ],
  smallProjectStatusDataArray: [
    { smallProjectId: 11, projectId: 1, notStarted: 2, processing: 1, completed: 0 },
    { smallProjectId: 12, projectId: 1, notStarted: 0, processing: 0, completed: 3 },
    { smallProjectId: 21, projectId: 2, notStarted: 1, processing: 0, completed: 0 },
  ],
  userId: 5,
};

type Props = React.ComponentProps<typeof ProjectList>;

const renderList = async (overrides: Partial<Props> = {}) => {
  await act(async () => {
    render(<ProjectList {...baseProps} {...overrides} />);
  });
};

const projectCard = (name: string) => {
  const card = screen.getByRole("link", { name }).closest("li");
  if (!card) throw new Error(`「${name}」のカードが見つからない`);
  return card as HTMLElement;
};

describe("ProjectList", () => {
  it("完了していないプロジェクトをカードで出し、小プロジェクトを合わせた完了・進行中・未着手の件数と小プロジェクトの数を出す", async () => {
    await renderList();

    expect(screen.getByRole("link", { name: "検索画面" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "社内ツール" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "終わった案件" })).not.toBeInTheDocument();
    const card = projectCard("検索画面");
    expect(card).toHaveTextContent("完了 3 ／ 全 6");
    expect(card).toHaveTextContent("進行中 1");
    expect(card).toHaveTextContent("未着手 2");
    expect(card).toHaveTextContent("小プロジェクト 2");
  });

  it("プロジェクト名は、そのプロジェクトの画面へのリンクになる", async () => {
    await renderList();

    expect(screen.getByRole("link", { name: "検索画面" })).toHaveAttribute(
      "href",
      "/project?workspaceId=9&projectId=1"
    );
  });

  it("カードごとの編集・削除のボタンと、追加のボタンに名前が付く", async () => {
    await renderList();

    expect(within(projectCard("検索画面")).getByRole("button", { name: "「検索画面」を編集" })).toBeInTheDocument();
    expect(within(projectCard("検索画面")).getByRole("button", { name: "「検索画面」を削除" })).toBeInTheDocument();
    // 右の列は狭いので、見える文字は「追加」にし、読み上げの名前で何を追加するかを伝える
    expect(screen.getByRole("button", { name: "プロジェクトを追加" })).toHaveTextContent("追加");
  });

  it("ホームでは小プロジェクトの詳細と「完了にする」を出さない", async () => {
    await renderList();

    expect(screen.queryByRole("button", { name: /の小プロジェクトを開く$/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /を完了にする$/ })).not.toBeInTheDocument();
  });

  it("「完了したプロジェクトを表示」で、小プロジェクトがすべて終わったプロジェクトだけを出す", async () => {
    await renderList();

    const toggle = screen.getByRole("button", { name: "完了したプロジェクトを表示" });
    fireEvent.click(toggle);

    expect(toggle).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("link", { name: "終わった案件" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "検索画面" })).not.toBeInTheDocument();
    expect(requestRefresh).toHaveBeenCalled();
  });

  it("追加した直後のプロジェクトのカードだけを点滅させる", async () => {
    newItem = { id: 2, target: 0 };
    await renderList();

    expect(projectCard("社内ツール")).toHaveClass("motion-safe:animate-pulse");
    expect(projectCard("検索画面")).not.toHaveClass("motion-safe:animate-pulse");
  });

  it("小プロジェクトが0件のプロジェクトでも落ちず、件数は0と出す", async () => {
    await renderList({
      projectDataArray: [{ id: 4, project_name: "空のプロジェクト" }],
      smallProjectDataArray: [],
      smallProjectStatusDataArray: [],
    });

    const card = projectCard("空のプロジェクト");
    expect(card).toHaveTextContent("完了 0 ／ 全 0");
    expect(card).toHaveTextContent("小プロジェクト 0");
  });

  it("表示するプロジェクトが無いときは、空の表示を出す", async () => {
    await renderList({ projectDataArray: [] });

    expect(screen.getByText("プロジェクトはありません")).toBeInTheDocument();
  });
});
