import { AlarmClock, CircleCheck } from "lucide-react";
import { cn } from "@/lib/utils";
import { isDeadlineNear } from "@/app/lib/isDeadlineNear";

interface TeamAlertsProps {
  // チームの未完了のタスク（ホームの表に渡すものと同じ配列）
  tasks: { deadline_date: string; status_id: number; small_projects: { isFinished: boolean } }[];
  // "panel"：右の列のカード。"inline"：幅 1280px 未満で、ホームのタブの行に並べる小さな札
  variant?: "panel" | "inline";
}

// ホームの「チームの要注意」。期限切れと、期限が近い（2日以内）タスクの件数を、状態の色の札で出す。
// 判定は一覧の締切の札と同じ isDeadlineNear。0件の札は色を付けず、注意を引かないようにする（台帳 決定34）
const TeamAlerts: React.FC<TeamAlertsProps> = ({ tasks: allTasks, variant = "panel" }) => {
  // 終わった小プロジェクトのタスクはチームの表に出さないので、ここでも数えない（表と件数をそろえる）
  const tasks = allTasks.filter((task) => !task.small_projects.isFinished);
  const overdue = tasks.filter((task) => isDeadlineNear(task.deadline_date, task.status_id) === 2).length;
  const near = tasks.filter((task) => isDeadlineNear(task.deadline_date, task.status_id) === 1).length;
  const items = [
    { label: "期限切れ", count: overdue, tone: "bg-overdue-soft text-overdue" },
    { label: "2日以内", count: near, tone: "bg-deadline-near-soft text-deadline-near" },
  ];

  if (variant === "inline") {
    return (
      <ul aria-label="チームの要注意" className="flex list-none flex-wrap items-center gap-2 p-0">
        {items.map(({ label, count, tone }) => (
          <li
            key={label}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium",
              count > 0 ? tone : "bg-muted text-muted-foreground"
            )}
          >
            <AlarmClock className="size-3.5" aria-hidden />
            チームの{label}
            <span className="font-semibold tabular-nums">{count}件</span>
          </li>
        ))}
      </ul>
    );
  }

  return (
    <section aria-labelledby="team-alerts-title" className="text-sm">
      <h2 id="team-alerts-title" className="m-0 pb-3 text-base font-semibold tracking-tight">
        チームの要注意
      </h2>
      <div className="rounded-xl border bg-card p-4">
        {overdue + near === 0 ? (
          <p className="inline-flex items-center gap-1.5 text-muted-foreground">
            <CircleCheck className="size-4 text-status-done" aria-hidden />
            期限が迫っているタスクはありません
          </p>
        ) : (
          <ul className="grid list-none grid-cols-2 gap-2 p-0">
            {items.map(({ label, count, tone }) => (
              <li
                key={label}
                className={cn("rounded-lg px-3 py-2.5", count > 0 ? tone : "bg-muted text-muted-foreground")}
              >
                <span className="flex items-center gap-1.5 text-xs font-medium">
                  <AlarmClock className="size-3.5" aria-hidden />
                  {label}
                </span>
                <span className="mt-1 block text-2xl font-semibold tabular-nums">
                  {count}
                  <span className="ml-0.5 text-xs font-medium">件</span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
};

export default TeamAlerts;
