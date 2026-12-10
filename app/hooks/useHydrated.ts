import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

// React が画面に結び付いたか（ハイドレーションが済んだか）を返す。
// サーバーで作る HTML と結び付けの途中は false、結び付いたあとは true（getServerSnapshot はその2つの場面だけで使われる）。
// 結び付く前に送信ボタンを押されると、ブラウザが onSubmit を通さずに素の送信をして、欄の値を URL に載せるので、
// それまでボタンを押せない形で出すのに使う
export function useHydrated(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false
  );
}
