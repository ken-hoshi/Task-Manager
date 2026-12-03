// ホームの右の列の「チームの要注意」（TeamAlerts）。期限切れと2日以内の件数を、画面に出る文字で確かめる。
import { render, screen, within } from "@testing-library/react";
import { format, addDays } from "date-fns";
import TeamAlerts from "@/app/task/teamAlerts/teamAlerts";

const day = (offset: number) => format(addDays(new Date(), offset), "yyyy-MM-dd");

describe("TeamAlerts", () => {
  it("期限切れと、期限が近い（2日以内）タスクの件数を出し、完了したタスクは数えない", () => {
    render(
      <TeamAlerts
        tasks={[
          { small_projects: { isFinished: false }, deadline_date: day(-3), status_id: 1 },
          { small_projects: { isFinished: false }, deadline_date: day(-1), status_id: 2 },
          { small_projects: { isFinished: false }, deadline_date: day(-5), status_id: 3 },
          { small_projects: { isFinished: false }, deadline_date: day(1), status_id: 1 },
          { small_projects: { isFinished: false }, deadline_date: day(10), status_id: 1 },
        ]}
      />
    );

    const region = screen.getByRole("region", { name: "チームの要注意" });
    const items = within(region).getAllByRole("listitem").map((li) => li.textContent);
    expect(items).toEqual(["期限切れ2件", "2日以内1件"]);
  });

  it("終わった小プロジェクトのタスクは、チームの表に出ないので数えない", () => {
    render(
      <TeamAlerts
        tasks={[
          { small_projects: { isFinished: true }, deadline_date: day(-3), status_id: 1 },
          { small_projects: { isFinished: true }, deadline_date: day(1), status_id: 1 },
          { small_projects: { isFinished: false }, deadline_date: day(-1), status_id: 1 },
        ]}
      />
    );

    const region = screen.getByRole("region", { name: "チームの要注意" });
    const items = within(region).getAllByRole("listitem").map((li) => li.textContent);
    expect(items).toEqual(["期限切れ1件", "2日以内0件"]);
  });

  it("期限が迫っているタスクが無ければ、そう伝える", () => {
    render(<TeamAlerts tasks={[{ small_projects: { isFinished: false }, deadline_date: day(10), status_id: 1 }]} />);

    expect(screen.getByText("期限が迫っているタスクはありません")).toBeInTheDocument();
  });

  it("ホームのタブの行に並べる小さな札では、0件の札も件数を出す", () => {
    render(<TeamAlerts variant="inline" tasks={[{ small_projects: { isFinished: false }, deadline_date: day(-2), status_id: 1 }]} />);

    const list = screen.getByRole("list", { name: "チームの要注意" });
    const items = within(list).getAllByRole("listitem").map((li) => li.textContent);
    expect(items).toEqual(["チームの期限切れ1件", "チームの2日以内0件"]);
  });
});
