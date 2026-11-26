// 読み直しの途中に、次の読み直しを求めたとき（保存が続いたとき）の競合。
// 本物の PageUpdateProvider・プロジェクト画面・ボードを組み合わせ、最後の読み込みの結果が画面に残るかを確かめる。
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import SuspenseProject from "@/app/project/suspenseProject/suspenseProject";
import { PageUpdateProvider, usePageUpdateContext } from "@/app/provider/pageUpdateProvider";
import { resetSupabaseMock } from "../helpers/mockSupabase";
import { task } from "./taskFixtures";

const fetchProjectDetailsData = jest.fn();

jest.mock("../../app/lib/supabase/client", () => ({
  clientSupabase: require("../helpers/mockSupabase").mockClient,
}));
jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: jest.fn() }),
  useSearchParams: () => new URLSearchParams("workspaceId=1&projectId=2"),
}));
jest.mock("@/app/provider/notificationProvider", () => ({
  useNotificationContext: () => ({
    notificationValue: { message: "", color: 0 },
    setNotificationValue: jest.fn(),
  }),
}));
jest.mock("@/app/provider/displayWorkspaceIdProvider", () => ({
  useDisplayWorkspaceIdContext: () => ({ displayWorkspaceId: 1, setDisplayWorkspaceId: jest.fn() }),
}));
jest.mock("@/app/provider/formProvider", () => ({
  useFormContext: () => ({ setBackForm: jest.fn() }),
}));
jest.mock("@/app/hooks/sessionTimeout", () => ({ useSessionTimeout: jest.fn() }));
jest.mock("@/app/hooks/getDataUpdate", () => ({ getDataUpdate: jest.fn() }));
jest.mock("@/app/hooks/getSession", () => ({
  getSession: async () => ({ user: { id: "auth-user" } }),
}));
jest.mock("@/app/lib/api/getUserId", () => ({ getUserId: async () => 5 }));
jest.mock("@/app/lib/api/fetchProjectDetailsData", () => ({
  fetchProjectDetailsData: (...args: unknown[]) => fetchProjectDetailsData(...args),
}));
jest.mock("@/app/lib/api/getTaskGenreData", () => ({ getTaskGenreData: async () => [] }));
jest.mock("@/app/lib/api/getStatus", () => ({
  getStatus: async () => [
    { id: 1, status: "Not Started" },
    { id: 2, status: "Processing" },
    { id: 3, status: "Completed" },
  ],
}));
jest.mock("@/app/lib/postMailNotifications", () => ({ postMailNotifications: async () => undefined }));
// ボード以外のタブの中身と、画面のまわりの部品は、この確認に関係しないので外す
jest.mock("@/app/component/appShell/appShell", () => ({ children }: { children: React.ReactNode }) => (
  <>{children}</>
));
jest.mock("@/app/component/notificationBanner/notificationBanner", () => () => null);
jest.mock("@/app/component/robotButton/robotButton", () => () => null);
jest.mock("@/app/component/projectPopup/projectPopup", () => () => null);
jest.mock("@/app/component/editButton/editButton", () => () => null);
jest.mock("@/app/component/deleteButton/deleteButton", () => () => null);
jest.mock("@/app/project/taskList/taskList", () => () => null);
jest.mock("@/app/project/taskCalender/taskCalender", () => () => null);
jest.mock("@/app/project/wiki/wiki", () => () => null);

// 保存のあとに読み直しを求める部品の代わり
const RefreshRequester = () => {
  const { requestRefresh } = usePageUpdateContext();
  return <button onClick={requestRefresh}>読み直しを求める</button>;
};

// 読み込むたびに返すプロジェクトのデータ。タスク「画面」のステータスだけを変える
const projectDetails = (statusId: number) => ({
  projectData: { id: 2, project_name: "検索画面" },
  smallProjectIdList: [11],
  smallProjectData: [{ id: 11, small_project_name: "一覧", isFinished: false, details: null }],
  smallProjectMembersData: [{ smallProjectId: 11, membersDataArray: [] }],
  smallProjectStatusData: [{ smallProjectId: 11, projectId: 2, notStarted: 1, processing: 0, completed: 0 }],
  smallProjectTaskGenreData: [{ smallProjectId: 11, taskGenreDataArray: [] }],
  tasksDividedBySmallProjectId: [
    { smallProjectId: 11, taskDataArray: [{ ...task, id: 1, status_id: statusId, small_project_id: 11 }] },
  ],
  smallProjectAttachedFileData: [{ id: 11, fileDataArray: [] }],
  taskAttachedFileData: [{ smallProjectId: 11, fileDataList: [] }],
  smallProjectWikiData: [],
});

beforeEach(() => {
  jest.clearAllMocks();
  resetSupabaseMock();
});

const column = (name: RegExp) => screen.getByRole("region", { name });

test("読み直しの途中に次の読み直しを求めても、最後の読み込みの結果がボードに残る", async () => {
  // 最初の表示は、表示する小プロジェクトが決まるともう1回読むので、回数ではなく段階で返事を変える
  let phase: "initial" | "afterFirstSave" | "afterSecondSave" = "initial";
  let resolveFirstReload: (value: unknown) => void = () => {};
  fetchProjectDetailsData.mockImplementation(() => {
    // 最初の表示：未着手
    if (phase === "initial") return Promise.resolve(projectDetails(1));
    // 1つ目の保存のあとの読み直し：返事が来る前に、2つ目の保存が終わる
    if (phase === "afterFirstSave") return new Promise((resolve) => (resolveFirstReload = resolve));
    // 2つ目の保存より後の読み直し：完了になっている
    return Promise.resolve(projectDetails(3));
  });

  render(
    <PageUpdateProvider>
      <RefreshRequester />
      <SuspenseProject />
    </PageUpdateProvider>
  );
  await screen.findByRole("heading", { level: 2, name: "一覧" });
  fireEvent.mouseDown(screen.getByRole("tab", { name: "ボード" }));
  expect(within(column(/^未着手/)).getByRole("button", { name: "画面" })).toBeInTheDocument();

  // 1つ目の保存：読み直しが返事待ちになる
  phase = "afterFirstSave";
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "読み直しを求める" }));
  });
  // 2つ目の保存：1つ目の読み直しの返事が来る前に終わる
  phase = "afterSecondSave";
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "読み直しを求める" }));
  });
  // 1つ目の読み直しの返事（2つ目の保存より前の、未着手のまま）が遅れて届く
  await act(async () => {
    resolveFirstReload(projectDetails(1));
  });

  // 最後には、2つ目の保存のあとの状態（完了）がボードに出ている
  await waitFor(() =>
    expect(within(column(/^完了/)).getByRole("button", { name: "画面" })).toBeInTheDocument()
  );
});
