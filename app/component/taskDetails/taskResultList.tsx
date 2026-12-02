import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { TaskResultForm } from "@/app/hooks/useTaskResultForm";
import { EmptyValue } from "@/components/detail-section";
import { UserAvatar } from "@/components/user-avatar";
import { cn } from "@/lib/utils";
import { TaskGenreDetail } from "./types";

interface TaskResultListProps {
  taskGenre: TaskGenreDetail | undefined;
  userId: number;
  onReset: TaskResultForm["handleResetResult"];
}

// 詳細の「実績」欄のうち、人ごとの実績と、見積もり（日数×人数）との比較
const TaskResultList: React.FC<TaskResultListProps> = ({
  taskGenre,
  userId,
  onReset,
}) => {
  if (!taskGenre || taskGenre.assignedUserTaskResultData.length === 0) {
    return <EmptyValue>まだ記録がありません</EmptyValue>;
  }

  const results = taskGenre.assignedUserTaskResultData;
  const resultTotal = results.reduce(
    (acc, curr) => acc + curr.numberOfResultDays,
    0
  );
  const estimate =
    (taskGenre.numberOfDays ?? 0) * (taskGenre.numberOfPersons ?? 0);
  const withinEstimate = resultTotal <= estimate || estimate === 0;
  // 見積もりに対する進み具合の棒。見積もりを超えたら満タンの赤にする
  const ratio = estimate > 0 ? Math.min(resultTotal / estimate, 1) : 0;

  return (
    <div className="space-y-2">
      <div className="space-y-1.5">
        <p className="m-0 flex items-baseline gap-1 text-sm">
          <span className="text-muted-foreground">実績</span>
          <span
            className={cn(
              "font-semibold tabular-nums",
              withinEstimate ? "text-status-done" : "text-overdue"
            )}
          >
            {resultTotal.toFixed(1)}
          </span>
          <span className="text-muted-foreground">日 ／ 見積もり</span>
          <span className="tabular-nums">{estimate.toFixed(1)}</span>
          <span className="text-muted-foreground">日</span>
        </p>
        {estimate > 0 && (
          <div aria-hidden className="h-1.5 overflow-hidden rounded-full bg-tag-violet-soft">
            <div
              className={cn("h-full rounded-full", withinEstimate ? "bg-tag-violet" : "bg-overdue")}
              style={{ width: `${ratio * 100}%` }}
            />
          </div>
        )}
      </div>
      <ul className="m-0 max-h-40 list-none divide-y overflow-y-auto p-0">
        {results.map((result, index) => (
          <li key={index} className="flex items-center gap-3 py-1.5">
            <span className="flex w-28 shrink-0 items-center gap-1.5">
              <UserAvatar name={result.userName} size="sm" />
              <span className="truncate">{result.userName}</span>
            </span>
            <span className="min-w-0 flex-1 truncate text-muted-foreground">
              {result.taskName}
            </span>
            <span className="tabular-nums">
              {(result.numberOfResultDays || 0).toFixed(1)} 日
            </span>
            {userId === result.userId ? (
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                aria-label={`「${result.taskName}」の実績を取り消す`}
                onClick={(e) => onReset(e, result.taskId)}
              >
                <X className="size-3.5" aria-hidden />
              </Button>
            ) : (
              <span className="size-6 shrink-0" aria-hidden />
            )}
          </li>
        ))}
      </ul>
    </div>
  );
};

export default TaskResultList;
