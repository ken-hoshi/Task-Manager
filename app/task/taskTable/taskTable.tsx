"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  AlarmClock,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  CalendarDays,
  ChevronDown,
  ChevronRight,
  ListFilter,
  ListTodo,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { EmptyState } from "@/components/empty-state";
import { cn } from "@/lib/utils";
import { UserAvatar } from "@/components/user-avatar";
import AddButton from "@/app/component/addButton/addButton";
import EditButton from "@/app/component/editButton/editButton";
import DeleteButton from "@/app/component/deleteButton/deleteButton";
import TaskDetails, { type DetailTask } from "@/app/component/taskDetails/taskDetails";
import { AttachedFileData, TaskGenreDetail } from "@/app/component/taskDetails/types";
import { clientSupabase } from "@/app/lib/supabase/client";
import { fetchAttachedFiles } from "@/app/lib/api/fetchAttachedFiles";
import { getTaskGenreData } from "@/app/lib/api/getTaskGenreData";
import { formatDate } from "@/app/lib/formatDateTime";
import { daysUntilDeadline, isDeadlineNear } from "@/app/lib/isDeadlineNear";
import { postMailNotifications } from "@/app/lib/postMailNotifications";
import { sortTasks, type TaskSortKey } from "@/app/lib/sortTasks";
import { isUnfinished, TASK_STATUS_DOT_CLASSES, TASK_STATUS_PILL_CLASSES, DEADLINE_PILL_CLASSES, taskStatusLabel } from "@/app/lib/taskStatus";
import { useNotificationContext } from "@/app/provider/notificationProvider";
import { usePageUpdateContext } from "@/app/provider/pageUpdateProvider";
import { useDisplayWorkspaceIdContext } from "@/app/provider/displayWorkspaceIdProvider";
import { useFlashDisplayContext } from "@/app/provider/flashDisplayProvider";

interface StatusProps {
  id: number;
  status: string;
}

interface AttachedFileProps {
  id: number;
  fileDataArray: AttachedFileData[];
}

// 表の1行に使うタスクの項目（fetchTasksData が返す行の一部）
export interface TaskRow extends DetailTask {
  task_name: string;
  status_id: number;
  number_of_days: number;
  task_status?: { status: string } | null;
  users: { name: string };
  small_projects: DetailTask["small_projects"] & { isFinished: boolean };
}

// "mine"：自分のタスク。並べ替え・未完了だけの絞り込み・追加・編集・削除ができる。
// "team"：チームの未完了のタスク。
// どちらの表でも、ステータスを変えると通知の処理を呼ぶ（送る相手は postMailNotifications が決め、変えた人が担当者なら送らない）
type TaskTableVariant = "mine" | "team";

interface TaskTableProps {
  variant: TaskTableVariant;
  title: string;
  description: string;
  tasks: TaskRow[];
  userId: number;
  statuses: StatusProps[];
  // 見出しの行の右に添えるもの（ホームの狭い幅で、チームの表にチームの要注意の札を出す）
  headerExtra?: React.ReactNode;
}

// チームの表は脇役なので、締切の近い順の先頭だけを出し、残りは表の最後の行のボタンで開く
const TEAM_PREVIEW = 6;

// 期限が近い・過ぎた締切に添える短い言葉。色だけでなく「今日」「2日超過」で急ぎの度合いを分ける。
// 日数は isDeadlineNear と同じ daysUntilDeadline で数え、色・要注意の件数と境目をそろえる
const deadlineHint = (deadline: string) => {
  const diff = daysUntilDeadline(deadline);
  if (diff < 0) return `${-diff}日超過`;
  if (diff === 0) return "今日";
  if (diff === 1) return "明日";
  return `${diff}日後`;
};

type SortableKey = Extract<TaskSortKey, "task_name" | "status_id" | "deadline_date">;

// 並べ替えの段階。押すたびに 昇順 → 降順 → 元の順 と回る
interface SortState {
  key: SortableKey;
  step: 0 | 1 | 2;
}

const SORTABLE_COLUMNS: { key: SortableKey; label: string }[] = [
  { key: "task_name", label: "タスク名" },
  { key: "status_id", label: "ステータス" },
  { key: "deadline_date", label: "締切" },
];

// タスク画面の「自分のタスク」「チームの未完了のタスク」の表。
// 以前は myTasksArea と notYetCompletedTasksArea の2つに同じ作りが重複していた
const TaskTable: React.FC<TaskTableProps> = ({
  variant,
  title,
  description,
  tasks,
  userId,
  statuses,
  headerExtra,
}) => {
  const { setNotificationValue } = useNotificationContext();
  const { requestRefresh } = usePageUpdateContext();
  const { displayWorkspaceId } = useDisplayWorkspaceIdContext();
  const { newItem } = useFlashDisplayContext();

  const [onlyNotCompleted, setOnlyNotCompleted] = useState(false);
  const [sort, setSort] = useState<SortState>({ key: "task_name", step: 0 });
  const [openTaskIds, setOpenTaskIds] = useState<Set<number>>(new Set());
  const [taskGenreList, setTaskGenreList] = useState<TaskGenreDetail[]>([]);
  const [attachedFileList, setAttachedFileList] = useState<AttachedFileProps[]>([]);

  const isMine = variant === "mine";
  const [showAllTeam, setShowAllTeam] = useState(false);

  // 終わった小プロジェクトのタスクは出さない。絞り込み中は未完了だけ
  const visibleTasks = useMemo(() => {
    const unfinished = tasks.filter((task) => !task.small_projects.isFinished);
    const filtered = onlyNotCompleted
      ? unfinished.filter(isUnfinished)
      : unfinished;
    if (sort.step === 0) return filtered;
    return sortTasks(filtered, sort.key, sort.step === 1 ? 0 : 1);
  }, [tasks, onlyNotCompleted, sort]);

  // 一覧から消えたタスク（完了にした・削除した）の開閉の状態は捨てる。未完了に戻したとき開いたまま出てこないように
  useEffect(() => {
    const ids = new Set(tasks.map((task) => task.id));
    setOpenTaskIds((prev) => {
      const kept = [...prev].filter((id) => ids.has(id));
      return kept.length === prev.size ? prev : new Set(kept);
    });
  }, [tasks]);

  // ジャンルと添付は、出しうるタスク（終わった小プロジェクトのもの以外）の分をまとめて読む。
  // 画面が読み直すと tasks が新しい配列になるので、それで読み直す
  useEffect(() => {
    const taskIds = tasks
      .filter((task) => !task.small_projects.isFinished)
      .map((task) => task.id);
    if (taskIds.length === 0) {
      setTaskGenreList([]);
      setAttachedFileList([]);
      return;
    }
    let ignore = false;
    (async () => {
      const [genres, files] = await Promise.all([
        getTaskGenreData(taskIds),
        fetchAttachedFiles(1, taskIds),
      ]);
      if (ignore) return;
      setTaskGenreList(genres);
      setAttachedFileList(files);
    })();
    return () => {
      ignore = true;
    };
  }, [tasks]);

  const closeAllDetails = () => setOpenTaskIds(new Set());

  const toggleDetails = (taskId: number) => {
    setOpenTaskIds((prev) => {
      const next = new Set(prev);
      if (next.has(taskId)) next.delete(taskId);
      else next.add(taskId);
      return next;
    });
  };

  const handleSort = (key: SortableKey) => {
    closeAllDetails();
    setSort((prev) =>
      prev.key === key
        ? { key, step: ((prev.step + 1) % 3) as SortState["step"] }
        : { key, step: 1 }
    );
  };

  const handleFilter = () => {
    closeAllDetails();
    // 絞り込みを外すときは、以前と同じく画面全体を読み直す
    if (onlyNotCompleted) requestRefresh();
    setOnlyNotCompleted(!onlyNotCompleted);
  };

  const handleStatusChange = async (taskId: number, statusId: number) => {
    try {
      const { error } = await clientSupabase
        .from("tasks")
        .update({ status_id: statusId })
        .eq("id", taskId);
      if (error) throw error;

      // 通知は待たない（自分の表では送る相手がいないことが多く、待つとステータスの表示が変わるのが遅れる）
      postMailNotifications(displayWorkspaceId, userId, taskId, null, null, null, 1, []).then(
        (postEmailNotificationsError) => {
          if (postEmailNotificationsError) {
            console.error("Error post mail notifications ", postEmailNotificationsError);
          }
        }
      );
    } catch (error) {
      console.error("Update Status", error);
      setNotificationValue({ message: "ステータスを変更できませんでした。", color: 1 });
    }
    requestRefresh();
  };

  const sortIcon = (key: SortableKey) => {
    if (sort.key !== key || sort.step === 0)
      return <ArrowUpDown className="size-3.5 text-muted-foreground" aria-hidden />;
    return sort.step === 1 ? (
      <ArrowDown className="size-3.5" aria-hidden />
    ) : (
      <ArrowUp className="size-3.5" aria-hidden />
    );
  };

  const ariaSort = (key: SortableKey) => {
    if (sort.key !== key || sort.step === 0) return "none" as const;
    return sort.step === 1 ? ("ascending" as const) : ("descending" as const);
  };

  const columnCount = isMine ? 6 : 5;

  return (
    // 見出しはどの区画も面の外に置く。自分のタスクはホームの主役なので、表だけを白い面に載せ、
    // チームの表は地の上のまま脇役にする（台帳 決定34）
    <section aria-labelledby={`task-table-${variant}`} className="text-sm">
      <header className="flex flex-wrap items-end justify-between gap-3 pb-3">
        <div className="min-w-0">
          <h2
            id={`task-table-${variant}`}
            className={cn(
              "m-0 flex items-center gap-2 font-semibold tracking-tight",
              isMine ? "text-lg" : "text-base"
            )}
          >
            {title}
            <span className="rounded-full bg-card px-2 text-xs font-medium text-muted-foreground tabular-nums ring-1 ring-border">
              {visibleTasks.length}
            </span>
          </h2>
          <p className="m-0 mt-0.5 text-xs text-muted-foreground">{description}</p>
        </div>
        {isMine && (
          <div className="flex items-center gap-2">
            <Button
              variant={onlyNotCompleted ? "secondary" : "outline"}
              size="sm"
              aria-pressed={onlyNotCompleted}
              onClick={handleFilter}
            >
              <ListFilter className="size-4" aria-hidden />
              未完了だけ表示
            </Button>
            <AddButton
              target={1}
              userId={userId}
              workspaceId={displayWorkspaceId || undefined}
              label="タスクを追加"
            />
          </div>
        )}
        {headerExtra}
      </header>

      {/* 表は自分の幅（コンテナクエリ）で列を詰める。表が 64rem 未満なら（ホームが2列のときの多くの幅）、
          プロジェクトの列を隠してタスク名の下に添え、自分のタスクの担当者は頭文字の丸だけにする。
          広い形の固定の列は合わせて約 46rem あり、64rem 未満で戻すとタスク名の列が潰れるため（台帳 決定34） */}
      <div className={cn("@container", isMine && "overflow-hidden rounded-xl border bg-card")}>
      {visibleTasks.length === 0 ? (
        <EmptyState
          compact={isMine}
          icon={ListTodo}
          title={onlyNotCompleted ? "未完了のタスクはありません" : "タスクはありません"}
          description={
            onlyNotCompleted
              ? "「未完了だけ表示」を外すと、完了したタスクも出ます。"
              : isMine
                ? "担当のタスクができると、ここに出ます。"
                : "チームの未完了のタスクは、すべて片づいています。"
          }
        />
      ) : (
        <div className={cn("overflow-x-auto", !isMine && "border-y")}>
          <table className="w-full min-w-[36rem] table-fixed border-collapse">
            {/* 自分のタスクとチームのタスクの表を上下に並べたとき、列の頭がそろうよう幅を決めておく。
                チームの表は操作の列が無いので、その分を担当者の列に足して合計をそろえる */}
            <colgroup>
              <col />
              {/* プロジェクトの列は、狭い幅では消さずに幅0にする。消すと見える列が減り、詳細の行と最後の行の colSpan が
                  名前の無い列を作ってタスク名の列を潰す */}
              <col className="w-0 @5xl:w-44" />
              <col className="w-28 @5xl:w-32" />
              <col className="w-48" />
              <col className={isMine ? "w-12 @5xl:w-36" : "w-36 @5xl:w-60"} />
              {isMine && <col className="w-24" />}
            </colgroup>
            <thead className="text-xs text-muted-foreground">
              <tr>
                {SORTABLE_COLUMNS.map((column) => (
                  <React.Fragment key={column.key}>
                  <th
                    scope="col"
                    aria-sort={isMine ? ariaSort(column.key) : undefined}
                    className={cn(
                      "px-3 py-2 text-left font-medium",
                      // タスク名の文字の頭（行の矢印の右）とそろえる
                      column.key === "task_name" && "pl-[2.125rem]"
                    )}
                  >
                    {isMine ? (
                      <button
                        type="button"
                        className="inline-flex items-center gap-1 rounded hover:text-foreground"
                        onClick={() => handleSort(column.key)}
                      >
                        {column.label}
                        {sortIcon(column.key)}
                      </button>
                    ) : (
                      column.label
                    )}
                  </th>
                    {/* どの案件のタスクかが分かるよう、タスク名のすぐ右にプロジェクトを出す */}
                    {column.key === "task_name" && (
                      <th scope="col" className="overflow-hidden px-0 py-2 text-left font-medium @5xl:px-3">
                        <span className="@max-5xl:sr-only">プロジェクト</span>
                      </th>
                    )}
                  </React.Fragment>
                ))}
                {/* 自分のタスクの担当者の列は、狭い幅では頭文字の丸だけの幅になる。見出しは割らず、右の空いた操作の列へはみ出させる */}
                <th scope="col" className="px-3 py-2 text-left font-medium whitespace-nowrap">
                  担当者
                </th>
                {isMine && (
                  <th scope="col" className="px-3 py-2 pr-5 text-right font-medium">
                    <span className="sr-only">操作</span>
                  </th>
                )}
              </tr>
            </thead>
            <tbody>
              {(isMine || showAllTeam ? visibleTasks : visibleTasks.slice(0, TEAM_PREVIEW)).map((task) => {
                const isOpen = openTaskIds.has(task.id);
                const deadlineStatus = isDeadlineNear(task.deadline_date, task.status_id);
                const detailsId = `task-details-${variant}-${task.id}`;
                const statusName = taskStatusLabel(task.status_id, task.task_status?.status);

                return (
                  <React.Fragment key={task.id}>
                    <tr
                      className={cn(
                        "group border-t transition-colors hover:bg-card",
                        isMine &&
                          newItem.id == task.id &&
                          newItem.target == 1 &&
                          "bg-primary/10 motion-safe:animate-pulse"
                      )}
                    >
                      <td className="py-2 pr-3 pl-3">
                        <button
                          type="button"
                          className="flex w-full items-center gap-1.5 rounded text-left font-medium"
                          aria-expanded={isOpen}
                          aria-controls={detailsId}
                          onClick={() => toggleDetails(task.id)}
                        >
                          <ChevronRight
                            className={cn(
                              "size-4 shrink-0 text-muted-foreground transition-transform",
                              isOpen && "rotate-90"
                            )}
                            aria-hidden
                          />
                          <span className="truncate">{task.task_name}</span>
                        </button>
                        {/* プロジェクトの列が幅0になる幅では、タスク名の下に添える。読み上げは列のセルが受け持つので、ここは外す */}
                        <p aria-hidden className="truncate pl-[1.375rem] text-xs text-muted-foreground @5xl:hidden">
                          {task.small_projects.projects.project_name}
                          {task.small_projects.small_project_name && <> ／ {task.small_projects.small_project_name}</>}
                        </p>
                      </td>
                      <td className="overflow-hidden px-0 py-2 @5xl:px-3">
                        <div className="@max-5xl:sr-only">
                          <span
                            className="block truncate text-xs text-foreground/80"
                            title={task.small_projects.projects.project_name}
                          >
                            {task.small_projects.projects.project_name}
                          </span>
                          {task.small_projects.small_project_name && (
                            <span
                              className="block truncate text-xs text-muted-foreground"
                              title={task.small_projects.small_project_name}
                            >
                              {task.small_projects.small_project_name}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-3 py-2">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button
                              variant="outline"
                              size="sm"
                              className={cn("gap-2 rounded-full", TASK_STATUS_PILL_CLASSES[task.status_id])}
                              aria-label={`「${task.task_name}」のステータス: ${statusName}（変更する）`}
                            >
                              <span
                                className={cn(
                                  "size-2 rounded-full",
                                  TASK_STATUS_DOT_CLASSES[task.status_id] ?? "bg-muted-foreground"
                                )}
                                aria-hidden
                              />
                              {statusName}
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="start" className="w-36">
                            <DropdownMenuLabel>ステータス</DropdownMenuLabel>
                            <DropdownMenuRadioGroup
                              value={String(task.status_id)}
                              onValueChange={(value) => {
                                const statusId = Number(value);
                                if (statusId !== task.status_id) {
                                  handleStatusChange(task.id, statusId);
                                }
                              }}
                            >
                              {statuses.map((status) => (
                                <DropdownMenuRadioItem key={status.id} value={String(status.id)}>
                                  <span
                                    className={cn(
                                      "size-2 rounded-full",
                                      TASK_STATUS_DOT_CLASSES[status.id] ?? "bg-muted-foreground"
                                    )}
                                    aria-hidden
                                  />
                                  {taskStatusLabel(status.id, status.status)}
                                </DropdownMenuRadioItem>
                              ))}
                            </DropdownMenuRadioGroup>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </td>
                      <td
                        className={cn(
                          // 札（日付と「14日超過」）がセルの右の余白に食い込まないよう、右の余白を詰める
                          "py-2 pr-2 pl-3 tabular-nums",
                          deadlineStatus === 1 && "font-medium text-deadline-near",
                          deadlineStatus === 2 && "font-medium text-overdue"
                        )}
                      >
                        {/* 「123日超過」のように列に入りきらないときだけ、言葉を札の中で日付の下へ折り返す */}
                        <span
                          className={cn(
                            "inline-flex max-w-full flex-wrap items-center gap-x-1.5",
                            DEADLINE_PILL_CLASSES[deadlineStatus]
                          )}
                        >
                          <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                            {deadlineStatus === 0 ? (
                              <CalendarDays className="size-4 text-muted-foreground" aria-hidden />
                            ) : (
                              <AlarmClock className="size-4" aria-hidden />
                            )}
                            {formatDate(task.deadline_date)}
                          </span>
                          {deadlineStatus !== 0 && (
                            <span className="text-xs font-semibold whitespace-nowrap">
                              {deadlineHint(task.deadline_date)}
                            </span>
                          )}
                          {deadlineStatus === 1 && <span className="sr-only">（期限が近い）</span>}
                          {deadlineStatus === 2 && <span className="sr-only">（期限切れ）</span>}
                        </span>
                      </td>
                      <td className="px-3 py-2">
                        <span className="flex min-w-0 items-center gap-1.5">
                          <UserAvatar name={task.users.name} />
                          {/* 自分のタスクの担当者はどの行も自分なので、狭い幅では名前を読み上げ用だけにする */}
                          <span className={cn("truncate", isMine && "@max-5xl:sr-only")}>
                            {task.users.name}
                          </span>
                        </span>
                      </td>
                      {isMine && (
                        <td className="px-3 py-2 pr-5">
                          <div className="flex justify-end gap-0.5 opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100 motion-reduce:transition-none [@media(hover:none)]:opacity-100">
                            <EditButton
                              workspaceId={displayWorkspaceId || undefined}
                              taskId={task.id}
                              projectId={null}
                              userId={userId}
                              targetName={task.task_name}
                            />
                            <DeleteButton
                              taskId={task.id}
                              projectId={null}
                              userId={userId}
                              targetName={task.task_name}
                            />
                          </div>
                        </td>
                      )}
                    </tr>
                    {isOpen && (
                      // 詳細の白い面が区切りを兼ねるので、行の上の線は引かない（線が二重に見えるため）
                      <tr id={detailsId}>
                        <td colSpan={columnCount} className="p-0">
                          <TaskDetails
                            task={task}
                            taskGenre={taskGenreList.find((genre) => genre.taskId === task.id)}
                            attachedFiles={
                              attachedFileList.find((file) => file.id === task.id)?.fileDataArray
                            }
                            userId={userId}
                          />
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
            </tbody>
            {!isMine && visibleTasks.length > TEAM_PREVIEW && (
              <tfoot>
                <tr className="border-t">
                  <td colSpan={columnCount} className="py-1.5 pl-1.5">
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-primary hover:text-primary"
                      aria-expanded={showAllTeam}
                      onClick={() => setShowAllTeam(!showAllTeam)}
                    >
                      <ChevronDown
                        className={cn("size-4 transition-transform", showAllTeam && "rotate-180")}
                        aria-hidden
                      />
                      {showAllTeam
                        ? `先頭の${TEAM_PREVIEW}件だけ表示`
                        : `残り${visibleTasks.length - TEAM_PREVIEW}件を表示`}
                    </Button>
                  </td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      )}
      </div>
    </section>
  );
};

export default TaskTable;
