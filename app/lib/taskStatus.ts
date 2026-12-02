// タスクのステータス。DB（task_status 表）の名前は英語のまま変えず、画面に出すときに日本語にする（UI 台帳 決定2・23）
export const TASK_STATUS_LABELS: Record<number, string> = {
  1: "未着手",
  2: "進行中",
  3: "完了",
};

// 状態ごとの色（app/globals.css の変数）を使う Tailwind のクラス
export const TASK_STATUS_DOT_CLASSES: Record<number, string> = {
  1: "bg-status-todo",
  2: "bg-status-doing",
  3: "bg-status-done",
};

// 状態ごとの淡い面だけ（状態の件数の札に使う）
export const TASK_STATUS_SOFT_CLASSES: Record<number, string> = {
  1: "bg-status-todo-soft",
  2: "bg-status-doing-soft",
  3: "bg-status-done-soft",
};

// ステータスの札（淡い面＋状態の色の文字）。ステータスを変えるボタンの見た目に使う（台帳 決定16）
export const TASK_STATUS_PILL_CLASSES: Record<number, string> = {
  1: "border-transparent bg-status-todo-soft text-muted-foreground hover:bg-status-todo-soft/70 hover:text-foreground",
  2: "border-transparent bg-status-doing-soft text-status-doing-fg hover:bg-status-doing-soft/70 hover:text-status-doing-fg",
  3: "border-transparent bg-status-done-soft text-status-done hover:bg-status-done-soft/70 hover:text-status-done",
};

// 期限の札。isDeadlineNear の値（0：まだ先・1：期限が近い・2：期限切れ）ごとの淡い面
export const DEADLINE_PILL_CLASSES: Record<number, string> = {
  0: "",
  1: "-my-0.5 rounded-full bg-deadline-near-soft px-2 py-0.5",
  2: "-my-0.5 rounded-full bg-overdue-soft px-2 py-0.5",
};

// id に対応する日本語名。知らない id のときは DB の名前をそのまま出す
export const taskStatusLabel = (statusId: number, dbName?: string) =>
  TASK_STATUS_LABELS[statusId] ?? dbName ?? "";

// 「完了」の status_id。未完了かどうかは、表示名（"Completed"）ではなくこの id で決める
export const COMPLETED_STATUS_ID = 3;

export const isUnfinished = (task: { status_id: number }) =>
  task.status_id !== COMPLETED_STATUS_ID;
