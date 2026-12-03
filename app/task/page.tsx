"use client";

import { useEffect, useMemo, useState } from "react";
import AppShell from "@/app/component/appShell/appShell";
import React from "react";
import { usePageUpdateContext } from "../provider/pageUpdateProvider";
import { getUserId } from "../lib/api/getUserId";
import { useFormContext } from "../provider/formProvider";
import { useRouter } from "next/navigation";
import { useNotificationContext } from "../provider/notificationProvider";
import NotificationBanner from "../component/notificationBanner/notificationBanner";
import { fetchTasksData } from "../lib/api/fetchTasksData";
import { getStatus } from "../lib/api/getStatus";
import Loading from "../component/loading/loading";
import TaskTable from "./taskTable/taskTable";
import TeamAlerts from "./teamAlerts/teamAlerts";
import ProjectList, {
  type AttachedFiles,
  type Project,
  type SmallProject,
  type SmallProjectMembers,
  type SmallProjectStatus,
  type SmallProjectTaskGenres,
} from "./projectList/projectList";
import RobotButton from "../component/robotButton/robotButton";
import { useSessionTimeout } from "../hooks/sessionTimeout";
import { postMailNotifications } from "../lib/postMailNotifications";
import { getSmallProjectTaskGenre } from "../lib/api/getSmallProjectTaskGenre";
import { fetchAttachedFiles } from "../lib/api/fetchAttachedFiles";
import { getProjectData } from "../lib/api/getProjectData";
import { fetchSmallProjectData } from "../lib/api/fetchSmallProjectData";
import { getSession } from "../hooks/getSession";
import { Logout } from "../hooks/logout";
import { getWorkspace } from "../lib/api/getWorkspace";
import { useDisplayWorkspaceIdContext } from "../provider/displayWorkspaceIdProvider";
import { getDataUpdate } from "../hooks/getDataUpdate";
import { isUnfinished } from "../lib/taskStatus";

interface StatusProps {
  id: number;
  status: string;
}

const Task: React.FC = () => {
  // 見出しに添える今日の日付。サーバーとブラウザの時刻のずれで表示が食い違わないよう、描画のあとに決める
  const [todayLabel, setTodayLabel] = useState("");
  useEffect(() => {
    setTodayLabel(
      new Date().toLocaleDateString("ja-JP", { month: "long", day: "numeric", weekday: "short" })
    );
  }, []);

  const [userId, setUserId] = useState(0);
  const [loading, setLoading] = useState(true);
  const [statuses, setStatuses] = useState<StatusProps[]>([]);

  const [projectDataArray, setProjectDataArray] = useState<Project[]>([]);
  const [smallProjectDataArray, setSmallProjectDataArray] = useState<SmallProject[]>([]);

  const [smallProjectMemberDataArray, setSmallProjectMemberDataArray] =
    useState<SmallProjectMembers[]>([]);
  const [smallProjectStatusDataArray, setSmallProjectStatusDataArray] =
    useState<SmallProjectStatus[]>([]);

  const [smallProjectTaskGenreArray, setSmallProjectTaskGenreArray] = useState<
    SmallProjectTaskGenres[]
  >([]);
  const [attachedFileDataArray, setAttachedFileDataArray] = useState<
    AttachedFiles[]
  >([]);

  const [myTasks, setMyTasks] = useState<any[]>([]);
  const [notYetCompletedTasks, setNotYetCompletedTasks] = useState<any[]>([]);

  const { displayWorkspaceId, setDisplayWorkspaceId } =
    useDisplayWorkspaceIdContext();
  const { refreshKey } = usePageUpdateContext();
  const { notificationValue } = useNotificationContext();
  const { setBackForm } = useFormContext();
  const { useLogout } = Logout();
  const router = useRouter();

  const today = new Date();
  const tomorrow = useMemo(() => {
    const memoTomorrow = new Date(today);
    memoTomorrow.setDate(today.getDate() + 1);
    return memoTomorrow;
  }, [today]);

  const dayAfterTomorrow = useMemo(() => {
    const memoDayAfterTomorrow = new Date(today);
    memoDayAfterTomorrow.setDate(today.getDate() + 2);
    return memoDayAfterTomorrow;
  }, [today]);

  useEffect(() => {
    // 読み込みの途中で次の読み直しが来たら、この読み込みの結果は捨てる（遅れて届いた古い返事で上書きしない）
    let ignore = false;
    (async () => {
      try {
        const session = await getSession();
        if (!session?.user.id) {
          throw new Error("Session Data couldn't get.");
        }

        const userId = await getUserId(session!.user.id);
        if (ignore) return;
        if (!userId) {
          throw new Error("User Id couldn't get.");
        }
        setUserId(userId);

        const workspaceUserBelongsData = await getWorkspace(userId);
        if (ignore) return;

        if (workspaceUserBelongsData.length === 0) {
          router.push("/createWorkspace?atSignUp=false");
        } else {
          // ワークスペースの一覧はサイドバー（AppShell）が読む。ここでは最初に開くものを決めるだけ
          // workspace は、型では配列、実際の応答では1件のオブジェクトのことがある。どちらでも先頭を取る
          const firstWorkspaceId: number = [
            workspaceUserBelongsData[0].workspace,
          ].flat()[0].id;
          if (!displayWorkspaceId) {
            setDisplayWorkspaceId(firstWorkspaceId);
          }

          const projectData = await getProjectData(
            null,
            displayWorkspaceId ? displayWorkspaceId : firstWorkspaceId
          );
          if (!projectData) {
            throw new Error("Fetch Project Data couldn't get.");
          }

          const smallProjectData = await fetchSmallProjectData(
            displayWorkspaceId ? displayWorkspaceId : firstWorkspaceId
          );
          if (ignore) return;
          if (
            !smallProjectData.smallProjectData ||
            !smallProjectData.smallProjectMembersData ||
            !smallProjectData.smallProjectStatusData
          ) {
            throw new Error("Fetch ProjectsData couldn't get.");
          }

          if (projectData.length > 0) {
            setProjectDataArray(projectData);
            setSmallProjectDataArray(smallProjectData.smallProjectData);
            setSmallProjectMemberDataArray(
              smallProjectData.smallProjectMembersData
            );
            setSmallProjectStatusDataArray(
              smallProjectData.smallProjectStatusData
            );

            const smallProjectIdList = smallProjectData.smallProjectData.map(
              (smallProject) => smallProject.id
            );
            const smallProjectTaskGenre = await getSmallProjectTaskGenre(smallProjectIdList);
            if (ignore) return;
            setSmallProjectTaskGenreArray(smallProjectTaskGenre);

            const attachedFileData = await fetchAttachedFiles(
              0,
              smallProjectIdList
            );
            if (ignore) return;
            if (
              attachedFileData.some(
                (attachedFiles) => attachedFiles.fileDataArray.length > 0
              )
            ) {
              setAttachedFileDataArray(attachedFileData);
            }

            const tasksData = await fetchTasksData(
              displayWorkspaceId ? displayWorkspaceId : firstWorkspaceId
            );
            if (ignore) return;
            if (!tasksData) {
              throw new Error("Fetch TasksData couldn't get.");
            }
            const myTasksData = tasksData.filter(
              (taskData) => taskData.assigned_user_id === userId
            );

            if (myTasksData.length > 0) {
              const checkDateMatch = (taskDeadline: Date, targetDate: Date) => {
                return (
                  taskDeadline.getFullYear() === targetDate.getFullYear() &&
                  taskDeadline.getMonth() === targetDate.getMonth() &&
                  taskDeadline.getDate() === targetDate.getDate()
                );
              };

              (async () => {
                const notificationPromises = myTasksData
                  .filter(isUnfinished)
                  .map(async (myTask: any) => {
                    const taskDeadline = new Date(myTask.deadline_date);

                    if (checkDateMatch(taskDeadline, dayAfterTomorrow)) {
                      return postMailNotifications(
                        displayWorkspaceId,
                        null,
                        myTask.id,
                        null,
                        null,
                        null,
                        4,
                        []
                      );
                    } else if (checkDateMatch(taskDeadline, tomorrow)) {
                      return postMailNotifications(
                        displayWorkspaceId,
                        null,
                        myTask.id,
                        null,
                        null,
                        null,
                        5,
                        []
                      );
                    } else if (checkDateMatch(taskDeadline, today)) {
                      return postMailNotifications(
                        displayWorkspaceId,
                        null,
                        myTask.id,
                        null,
                        null,
                        null,
                        6,
                        []
                      );
                    } else {
                      return;
                    }
                  });
                await Promise.all(notificationPromises);
              })();

              setMyTasks(myTasksData);
            } else {
              setMyTasks([]);
            }

            // 未完了は status_id で決める（以前は表示名 "Completed" で決めていて、自分のタスクと判定が分かれていた）
            const notYetCompletedTasksData = tasksData.filter(isUnfinished);
            if (notYetCompletedTasksData.length > 0) {
              const sortedNotYetCompletedTasks = notYetCompletedTasksData.sort(
                (a, b) =>
                  new Date(a.deadline_date).getTime() -
                  new Date(b.deadline_date).getTime()
              );
              setNotYetCompletedTasks(sortedNotYetCompletedTasks);
            } else {
              setNotYetCompletedTasks([]);
            }

            const statusData = await getStatus();
            if (ignore) return;
            if (!statusData) {
              throw new Error("Fetch StatusData couldn't get.");
            }
            setStatuses(statusData);
          } else {
            setProjectDataArray([]);
            setSmallProjectDataArray([]);
            setSmallProjectMemberDataArray([]);
            setSmallProjectStatusDataArray([]);
            setSmallProjectTaskGenreArray([]);
            setAttachedFileDataArray([]);
            setMyTasks([]);
            setNotYetCompletedTasks([]);
          }
          setLoading(false);
        }
        return;
      } catch (error) {
        if (ignore) return;
        console.error("Fetch Data", error);
        setBackForm(true);
        alert("データの取得に失敗しました。");
      }
      await useLogout();
    })();

    return () => {
      ignore = true;
    };
  }, [refreshKey, displayWorkspaceId]);

  useSessionTimeout();
  getDataUpdate();

  return (
    <>
      {notificationValue.message && (
        <NotificationBanner
          message={notificationValue.message}
          color={notificationValue.color}
        />
      )}

      <AppShell userId={userId} current={{ kind: "tasks" }}>
      {loading ? (
        <Loading />
      ) : (
        <div className="relative min-h-full">
          <div className="mx-auto max-w-[96rem] space-y-8 px-8 pt-8 pb-24">
              {/* プロジェクトも含む全体の入口なので「ホーム」と呼ぶ（台帳 決定33） */}
              <div className="flex items-baseline gap-3">
                <h1 className="text-2xl font-semibold tracking-tight">ホーム</h1>
                {todayLabel && <p className="m-0 text-sm text-muted-foreground">{todayLabel}</p>}
              </div>
              {/* 主役は自分のタスク。チームの要注意とプロジェクトの進み具合は、仕事が違うので右の列に分ける（台帳 決定34）。
                  幅 1280px（xl）未満では本体の幅が足りないので、右の列の中身を本体の下に並べる */}
              <div className="grid gap-10 xl:grid-cols-[minmax(0,1fr)_18rem] xl:items-start xl:gap-8">
                <div className="min-w-0 space-y-10">
                  <TaskTable
                    variant="mine"
                    title="自分のタスク"
                    description="自分が担当しているタスクです。"
                    tasks={myTasks}
                    userId={userId}
                    statuses={statuses}
                  />
                  <TaskTable
                    variant="team"
                    title="チームの未完了のタスク"
                    description="締切の近い順に、チーム全員の未完了のタスクを出します。"
                    tasks={notYetCompletedTasks}
                    userId={userId}
                    statuses={statuses}
                    headerExtra={
                      // 幅 1280px 未満では右の列が表の下に回るので、遅れの件数だけをこの表の見出しの行に出す
                      <div className="xl:hidden">
                        <TeamAlerts tasks={notYetCompletedTasks} variant="inline" />
                      </div>
                    }
                  />
                </div>
                {/* 右の列。中の区画がそれぞれ見出しで名前を持つので、列そのものには名前を付けない
                    （狭い幅ではプロジェクトだけになり、「チームとプロジェクト」という名前が合わなくなるため）。
                    2列のときは左に仕切り線を引き、本体と右の列の境目を見せる */}
                <div className="grid content-start items-start gap-6 xl:self-stretch xl:border-l xl:pl-8">
                  <div className="hidden xl:block">
                    <TeamAlerts tasks={notYetCompletedTasks} />
                  </div>
                  <ProjectList
                    projectDataArray={projectDataArray}
                    smallProjectDataArray={smallProjectDataArray}
                    smallProjectStatusDataArray={smallProjectStatusDataArray}
                    userId={userId}
                  />
                </div>
              </div>
          </div>
          {/* プロジェクト画面と同じく、右下に置く */}
          <div className="absolute right-4 bottom-4">
            <RobotButton />
          </div>
        </div>
      )}
      </AppShell>
    </>
  );
};

export default Task;
