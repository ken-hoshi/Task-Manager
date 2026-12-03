import { useId } from "react";
import DatePicker from "react-datepicker";
import "react-datepicker/dist/react-datepicker.css";
import {
  AlarmClock,
  CalendarDays,
  ChartColumn,
  FileText,
  FolderKanban,
  Loader2,
  MessageSquare,
  Paperclip,
  Tag,
} from "lucide-react";
import Comment from "@/app/component/comment/comment";
import { DetailSection, EmptyValue } from "@/components/detail-section";
import { UserAvatar } from "@/components/user-avatar";
import { cn } from "@/lib/utils";
import { isDeadlineNear } from "@/app/lib/isDeadlineNear";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useTaskResultForm } from "@/app/hooks/useTaskResultForm";
import { formatDate } from "@/app/lib/formatDateTime";
import AttachedFileList from "./attachedFileList";
import TaskGenreSummary from "./taskGenreSummary";
import TaskResultList from "./taskResultList";
import { AttachedFileData, TaskGenreDetail } from "./types";

// 詳細に出すタスクの項目（fetchTasksData・fetchProjectDetailsData が返す行の一部）
export interface DetailTask {
  id: number;
  assigned_user_id: number;
  start_date: string;
  deadline_date: string;
  details: string | null;
  // 要点の札の帯に出す。どちらも呼び出し元の行がすでに持っている
  status_id: number;
  users: { name: string };
  small_projects: {
    small_project_name: string;
    projects: { project_name: string };
  };
}

interface TaskDetailsProps {
  task: DetailTask;
  taskGenre: TaskGenreDetail | undefined;
  attachedFiles: AttachedFileData[] | undefined;
  userId: number;
  // 「プロジェクト」の欄を出すか。プロジェクト画面ではどのプロジェクトかが画面で分かるので出さない
  showProject?: boolean;
  // 欄の見出しの段。タスク画面は表の見出し（h2）の下なので3、プロジェクト画面の一覧はジャンル（h3）の下なので4
  headingLevel?: 3 | 4;
}

// タスクを開いたときの詳細。表の行の中に置く。
// タスク画面（自分のタスク・未完了のタスク）と、プロジェクト画面の一覧で使う
const TaskDetails: React.FC<TaskDetailsProps> = ({
  task,
  taskGenre,
  attachedFiles,
  userId,
  showProject = true,
  headingLevel = 3,
}) => {
  // 同じタスクを2つの表で同時に開いても、ラベルの付く先が重ならないようにする
  const fieldId = useId();
  // 実績の入力欄の値は、詳細ごとに持つ（詳細を2つ開いても、それぞれの値になる）
  const resultForm = useTaskResultForm();
  // 締切の札の色。一覧と同じ判定（0：まだ先・1：期限が近い・2：期限切れ）
  const deadlineStatus = isDeadlineNear(task.deadline_date, task.status_id);

  return (
    // 表に外枠のカードが無いので、行の下に引っ込めた白い面にして、詳細の始まりと終わりを地との差で見せる
    <div className="@container mx-3 mt-1 mb-3 space-y-7 rounded-lg border bg-card px-8 py-7">
      {/* 要点の札の帯。プロジェクト・期間と締切の状態・担当を、色の付いた札で並べる */}
      <ul aria-label="タスクの要点" className="flex max-w-5xl list-none flex-wrap gap-2.5 border-b p-0 pb-6">
        {showProject && (
          <li className="inline-flex items-center gap-1.5 rounded-full bg-tag-indigo-soft px-3 py-1 text-xs font-medium text-tag-indigo">
            <FolderKanban className="size-3.5" aria-hidden />
            <span className="sr-only">プロジェクト：</span>
            <span>{task.small_projects.projects.project_name}</span>
            <span aria-hidden>／</span>
            <span>{task.small_projects.small_project_name}</span>
          </li>
        )}
        <li
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium tabular-nums",
            deadlineStatus === 2
              ? "bg-overdue-soft text-overdue"
              : deadlineStatus === 1
                ? "bg-deadline-near-soft text-deadline-near"
                : "bg-muted text-foreground"
          )}
        >
          {deadlineStatus === 0 ? (
            <CalendarDays className="size-3.5" aria-hidden />
          ) : (
            <AlarmClock className="size-3.5" aria-hidden />
          )}
          <span className="sr-only">期間：</span>
          {formatDate(task.start_date)} 〜 {formatDate(task.deadline_date)}
          {deadlineStatus === 2 && <span>・期限切れ</span>}
          {deadlineStatus === 1 && <span>・期限が近い</span>}
        </li>
        <li className="inline-flex items-center gap-1.5 rounded-full bg-tag-teal-soft py-0.5 pr-3 pl-0.5 text-xs font-medium text-tag-teal">
          <UserAvatar name={task.users.name} size="sm" />
          <span className="sr-only">担当：</span>
          {task.users.name}
        </li>
      </ul>

      {/* 広い画面で左右の欄が離れすぎないよう、中身の幅に上限を付ける */}
      {/* 欄を2列に並べるかは、画面ではなくこの面の幅で決める（ホームが2列のとき、表と詳細は細くなる） */}
      <div className="grid max-w-5xl gap-x-12 gap-y-9 @2xl:grid-cols-2">
        <DetailSection level={headingLevel} title="ジャンル" icon={Tag} tone="indigo">
          <TaskGenreSummary taskGenre={taskGenre} />
        </DetailSection>
        <DetailSection level={headingLevel} title="実績" icon={ChartColumn} tone="violet">
          <div className="space-y-3">
            <TaskResultList
              taskGenre={taskGenre}
              userId={userId}
              onReset={resultForm.handleResetResult}
            />
            {userId === task.assigned_user_id && (
              <form
                aria-label="実績を記録"
                onSubmit={(e) => resultForm.handleSubmit(e, task.id)}
                className="flex flex-wrap items-end gap-2"
              >
                <div className="space-y-1">
                  <Label htmlFor={`${fieldId}-period`}>作業した期間</Label>
                  <DatePicker
                    id={`${fieldId}-period`}
                    selected={resultForm.selectedResultStartDate}
                    onChange={resultForm.handleResultDateRangeChange}
                    startDate={resultForm.selectedResultStartDate}
                    endDate={resultForm.selectedResultDeadlineDate}
                    selectsRange
                    dateFormat="yyyy/MM/dd"
                    className="h-8 w-56 rounded-md border border-input bg-transparent px-2.5 text-sm"
                    required
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor={`${fieldId}-days`}>日数</Label>
                  <Input
                    id={`${fieldId}-days`}
                    type="number"
                    name="numberOfResultDays"
                    step="0.1"
                    min="0"
                    className="w-24"
                    value={
                      resultForm.numberOfResultDays !== undefined
                        ? resultForm.numberOfResultDays
                        : ""
                    }
                    onChange={(e) => {
                      const inputValue = e.target.value;
                      resultForm.setNumberOfResultDays(
                        inputValue ? Number(inputValue) : undefined
                      );
                    }}
                    required
                  />
                </div>
                <Button type="submit" disabled={resultForm.postLoading}>
                  {resultForm.postLoading && (
                    <Loader2 className="size-4 animate-spin" aria-hidden />
                  )}
                  記録
                </Button>
              </form>
            )}
          </div>
        </DetailSection>

        <DetailSection level={headingLevel} title="詳細" icon={FileText} tone="pink">
          {task.details ? (
            <p className="m-0 whitespace-pre-wrap">{task.details}</p>
          ) : (
            <EmptyValue>詳細はありません</EmptyValue>
          )}
        </DetailSection>
        <DetailSection level={headingLevel} title="添付ファイル" icon={Paperclip} tone="pink">
          <AttachedFileList fileDataArray={attachedFiles} />
        </DetailSection>
      </div>

      <div className="max-w-5xl border-t pt-7">
        <DetailSection level={headingLevel} title="コメント" icon={MessageSquare} tone="teal">
          <Comment userId={userId} taskId={task.id} />
        </DetailSection>
      </div>
    </div>
  );
};

export default TaskDetails;
