import { format, parseISO } from "date-fns";

// date の列へ送る値。選んだ日をその地域の日付のまま "2026-11-19" にする。
// 時刻を付けた Date を送ると UTC に直されるので、UTC との時差が大きい地域で日付がずれる（以前は9時を足していて、UTC+10 より東で前日になった）
// DB から読んだ値（"2026-11-19"）が Date の state にそのまま入っていることがあるので、文字列はそのまま返す
//（Date として読むと UTC の0時になり、UTC より西では前日になる）
export const toDateColumn = (date: Date | string) =>
  typeof date === "string" ? date.slice(0, 10) : format(date, "yyyy-MM-dd");

export const formatDateTime = (dateString: string) => {
  const date = new Date(dateString);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");

  return `${year}/${month}/${day} ${hours}:${minutes}`;
};

// date の列（"2026-11-19"）は、その地域の日付として読む。new Date だと UTC の0時になり、UTC より西では前日に見える
export const formatDate = (dateString: string) => {
  const date = parseISO(dateString);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}/${month}/${day}`;
};
