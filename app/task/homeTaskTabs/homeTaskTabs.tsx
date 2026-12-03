"use client";

import { useCallback, useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import TaskTable, { filterVisibleTasks, type TaskRow } from "../taskTable/taskTable";
import TeamAlerts from "../teamAlerts/teamAlerts";

type TabValue = "mine" | "team";

interface HomeTaskTabsProps {
  myTasks: TaskRow[];
  // チームの未完了のタスク（締切の近い順）
  teamTasks: TaskRow[];
  userId: number;
  statuses: React.ComponentProps<typeof TaskTable>["statuses"];
}

// ホームの「自分のタスク」と「チームの未完了のタスク」を、タブで切り替えて見せる（台帳 決定34）。
// 2つの表は切り替えても描いたまま残し（forceMount）、開いた詳細・並べ替え・絞り込みが消えないようにする
const HomeTaskTabs: React.FC<HomeTaskTabsProps> = ({ myTasks, teamTasks, userId, statuses }) => {
  const [tab, setTab] = useState<TabValue>("mine");
  const [counts, setCounts] = useState<Partial<Record<TabValue, number>>>({});
  // 表の effect が毎回呼び直さないよう、関数は作り直さない
  const setMineCount = useCallback((count: number) => setCounts((prev) => ({ ...prev, mine: count })), []);
  const setTeamCount = useCallback((count: number) => setCounts((prev) => ({ ...prev, team: count })), []);

  const tabs: { value: TabValue; label: string; count: number }[] = [
    // 表が数え終わるまでは、表と同じ決め方（絞り込みは最初は切れている）で数える
    { value: "mine", label: "自分のタスク", count: counts.mine ?? filterVisibleTasks(myTasks, false).length },
    { value: "team", label: "チームの未完了のタスク", count: counts.team ?? filterVisibleTasks(teamTasks, false).length },
  ];

  return (
    <Tabs
      value={tab}
      onValueChange={(value) => {
        if (value === "mine" || value === "team") setTab(value);
      }}
      className="gap-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <TabsList aria-label="ホームのタスク" className="h-9">
          {tabs.map(({ value, label, count }) => (
            <TabsTrigger key={value} value={value} className="gap-1.5 px-3 text-sm">
              {label}
              {/* 数字だけだと読み上げで名前とつながるので、札は読み上げから外し、「（2件）」を別に読ませる */}
              <span
                aria-hidden
                className="rounded-full bg-background px-1.5 text-xs font-medium text-muted-foreground tabular-nums"
              >
                {count}
              </span>
              <span className="sr-only">（{count}件）</span>
            </TabsTrigger>
          ))}
        </TabsList>
        {/* 幅 1280px 未満では右の列が下に回るので、チームの遅れの件数だけをタブの行に出す。
            タブで隠れる表の見出しに置くと、自分のタスクを見ているあいだ見えなくなるため */}
        <div className="xl:hidden">
          <TeamAlerts tasks={teamTasks} variant="inline" />
        </div>
      </div>
      <TabsContent value="mine" forceMount className="data-[state=inactive]:hidden">
        <TaskTable
          variant="mine"
          title="自分のタスク"
          description="自分が担当しているタスクです。"
          tasks={myTasks}
          userId={userId}
          statuses={statuses}
          onCountChange={setMineCount}
        />
      </TabsContent>
      <TabsContent value="team" forceMount className="data-[state=inactive]:hidden">
        <TaskTable
          variant="team"
          title="チームの未完了のタスク"
          description="締切の近い順に、チーム全員の未完了のタスクを出します。"
          tasks={teamTasks}
          userId={userId}
          statuses={statuses}
          onCountChange={setTeamCount}
        />
      </TabsContent>
    </Tabs>
  );
};

export default HomeTaskTabs;
