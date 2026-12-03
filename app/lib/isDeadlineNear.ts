import { differenceInCalendarDays, parseISO } from "date-fns";
import { COMPLETED_STATUS_ID } from "./taskStatus";

// 今日から締切までの日数（過ぎていれば負）。
// date の列（"2026-11-19"）は、その地域の日付として読む（new Date だと UTC より西で前日になる）
export const daysUntilDeadline = (deadline: string) =>
  differenceInCalendarDays(parseISO(deadline), new Date());

export const isDeadlineNear = (deadline: string, taskStatusId: number) => {
  if (taskStatusId === COMPLETED_STATUS_ID) {
    return 0;
  }
  const diffInDays = daysUntilDeadline(deadline);

  if (diffInDays < 0) {
    return 2;
  } else if (diffInDays <= 2) {
    return 1;
  } else {
    return 0;
  }
};
