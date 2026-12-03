"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, CircleCheck, FolderKanban } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/empty-state";
import { cn } from "@/lib/utils";
import AddButton from "@/app/component/addButton/addButton";
import { AttachedFileData } from "@/app/component/taskDetails/types";
import EditButton from "@/app/component/editButton/editButton";
import DeleteButton from "@/app/component/deleteButton/deleteButton";
import { useFlashDisplayContext } from "@/app/provider/flashDisplayProvider";
import { usePageUpdateContext } from "@/app/provider/pageUpdateProvider";
import { useDisplayWorkspaceIdContext } from "@/app/provider/displayWorkspaceIdProvider";

// タスク画面（app/task/page.tsx）が読んで渡すデータの形
export interface Project {
  id: number;
  project_name: string;
}

export interface SmallProject {
  id: number;
  project_id: number;
  small_project_name: string | null;
  isFinished: boolean;
  details: string | null;
}

export interface SmallProjectMembers {
  smallProjectId: number;
  membersDataArray: { id: number; name: string }[];
}

export interface SmallProjectStatus {
  smallProjectId: number;
  projectId: number;
  notStarted: number;
  processing: number;
  completed: number;
}

export interface SmallProjectTaskGenres {
  smallProjectId: number;
  taskGenreDataArray: {
    taskGenreId: number;
    taskGenreName: string;
    numberOfPersons: number;
    startDate: string;
    deadlineDate: string;
    numberOfDays: number;
  }[];
}

export interface AttachedFiles {
  id: number;
  fileDataArray: AttachedFileData[];
}

interface ProjectListProps {
  projectDataArray: Project[];
  smallProjectDataArray: SmallProject[];
  smallProjectStatusDataArray: SmallProjectStatus[];
  userId: number;
}

interface StatusTotal {
  notStarted: number;
  processing: number;
  completed: number;
}

// ホームの右の列の「プロジェクト」。1件ずつ、進み具合を積み上げの棒で見せるカードにする（台帳 決定34）。
// 小プロジェクトの詳細と「完了にする」はプロジェクト画面の帯にあるので、ここでは出さない
const ProjectList: React.FC<ProjectListProps> = ({
  projectDataArray,
  smallProjectDataArray,
  smallProjectStatusDataArray,
  userId,
}) => {
  const { requestRefresh } = usePageUpdateContext();
  const { newItem } = useFlashDisplayContext();
  const { displayWorkspaceId } = useDisplayWorkspaceIdContext();
  const [showFinished, setShowFinished] = useState(false);

  // 小プロジェクトがすべて終わったプロジェクト。「完了したプロジェクト」でこれだけを出す
  const finishedProjectIds = useMemo(() => {
    const finishedByProject = new Map<number, boolean[]>();
    smallProjectDataArray.forEach(({ project_id, isFinished }) => {
      finishedByProject.set(project_id, [...(finishedByProject.get(project_id) ?? []), isFinished]);
    });
    return new Set(
      [...finishedByProject.entries()]
        .filter(([, flags]) => flags.every(Boolean))
        .map(([projectId]) => projectId)
    );
  }, [smallProjectDataArray]);

  const visibleProjects = projectDataArray.filter((project) =>
    showFinished ? finishedProjectIds.has(project.id) : !finishedProjectIds.has(project.id)
  );

  const smallProjectCountOf = (projectId: number) =>
    smallProjectDataArray.filter((smallProject) => smallProject.project_id === projectId).length;

  const totalStatusOf = (projectId: number): StatusTotal =>
    smallProjectStatusDataArray
      .filter((status) => status.projectId === projectId)
      .reduce(
        (total, status) => ({
          notStarted: total.notStarted + status.notStarted,
          processing: total.processing + status.processing,
          completed: total.completed + status.completed,
        }),
        { notStarted: 0, processing: 0, completed: 0 }
      );

  const projectPageUrl = (projectId: number) =>
    `/project?workspaceId=${displayWorkspaceId}&projectId=${projectId}`;

  const handleToggleShowFinished = () => {
    setShowFinished(!showFinished);
    requestRefresh();
  };

  return (
    <section aria-labelledby="project-list-title" className="text-sm">
      <header className="flex items-center justify-between gap-2 pb-3">
        <h2 id="project-list-title" className="m-0 flex items-center gap-2 text-base font-semibold tracking-tight">
          プロジェクト
          <span
            className="rounded-full bg-card px-2 text-xs font-medium text-muted-foreground tabular-nums ring-1 ring-border"
            aria-hidden
          >
            {visibleProjects.length}
          </span>
          <span className="sr-only">
            （{showFinished ? "完了したもの " : ""}
            {visibleProjects.length}件）
          </span>
        </h2>
        {/* 右の列は幅が狭いので、見える文字は「追加」にし、読み上げの名前で何を追加するかを伝える */}
        <AddButton target={0} userId={userId} label="追加" accessibleName="プロジェクトを追加" />
      </header>
      <Button
        variant={showFinished ? "secondary" : "ghost"}
        size="sm"
        aria-pressed={showFinished}
        onClick={handleToggleShowFinished}
        className="mb-3 -ml-2 text-muted-foreground"
      >
        <CircleCheck className="size-4" aria-hidden />
        完了したプロジェクトを表示
      </Button>

      {visibleProjects.length === 0 ? (
        <div className="rounded-xl border bg-card">
          <EmptyState
            icon={FolderKanban}
            title={showFinished ? "完了したプロジェクトはありません" : "プロジェクトはありません"}
            description={
              showFinished
                ? "小プロジェクトをすべて完了にしたプロジェクトが、ここに出ます。"
                : "「プロジェクトを追加」から作ると、ここに出ます。"
            }
          />
        </div>
      ) : (
        <ul className="grid list-none gap-3 p-0 sm:grid-cols-2 xl:grid-cols-1">
          {visibleProjects.map((project) => {
            const total = totalStatusOf(project.id);
            const all = total.notStarted + total.processing + total.completed;
            const pct = (n: number) => (all > 0 ? `${(n / all) * 100}%` : "0%");
            return (
              <li
                key={project.id}
                className={cn(
                  "group rounded-xl border bg-card p-4 transition-colors hover:border-primary/40",
                  newItem.id == project.id &&
                    newItem.target == 0 &&
                    "bg-primary/10 motion-safe:animate-pulse"
                )}
              >
                <div className="flex items-start gap-2">
                  {/* 右の列は幅が狭いので、名前は2行まで折り返し（3行目からは切って title で全文を出す）、小プロジェクトの数は名前の下に添える */}
                  <div className="min-w-0 flex-1">
                    <Link
                      href={projectPageUrl(project.id)}
                      title={project.project_name}
                      className="group/link inline-flex max-w-full items-start gap-1 rounded font-semibold text-foreground no-underline hover:text-primary"
                    >
                      <span className="line-clamp-2 break-words underline-offset-4 group-hover/link:underline">
                        {project.project_name}
                      </span>
                      <ArrowUpRight className="mt-1 size-3.5 shrink-0 text-muted-foreground group-hover/link:text-primary" aria-hidden />
                    </Link>
                    <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">
                      小プロジェクト {smallProjectCountOf(project.id)}
                    </p>
                  </div>
                  {/* 編集と削除は、カードに触れたときかフォーカスが入ったときだけ見せる（ホームの表と同じ） */}
                  <div className="-mt-1 -mr-2 flex shrink-0 opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100 motion-reduce:transition-none [@media(hover:none)]:opacity-100">
                    <EditButton projectId={project.id} taskId={null} userId={userId} targetName={project.project_name} />
                    <DeleteButton projectId={project.id} taskId={null} userId={userId} targetName={project.project_name} />
                  </div>
                </div>
                {/* 状態の件数を積み上げた棒（完了・進行中・未着手）。数は下の文と読み上げで伝える */}
                <div aria-hidden className="mt-3 flex h-2 overflow-hidden rounded-full bg-muted">
                  <div className="bg-status-done" style={{ width: pct(total.completed) }} />
                  <div className="bg-status-doing" style={{ width: pct(total.processing) }} />
                  <div className="bg-status-todo/60" style={{ width: pct(total.notStarted) }} />
                </div>
                <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                  <span className="tabular-nums">
                    完了 <span className="font-semibold text-status-done">{total.completed}</span> ／ 全 {all}
                  </span>
                  <span className="tabular-nums">
                    進行中 <span className="font-medium text-status-doing-fg">{total.processing}</span>
                  </span>
                  <span className="tabular-nums">未着手 {total.notStarted}</span>
                </p>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
};

export default ProjectList;
