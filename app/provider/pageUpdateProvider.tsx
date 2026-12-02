"use client";

import React, { createContext, useCallback, useContext, useState } from "react";

// 画面の読み直しの合図。保存した部品は requestRefresh() を呼び、画面は refreshKey を effect の依存に入れて読み直す。
// 真偽値の旗だと、読み直しの途中に次の保存が終わっても値が変わらず、その保存のあとの読み直しが消える。
// 回数にすれば、求めた回数だけ必ず変わる（途中の古い読み込みの結果は、読む側の effect で捨てる）。
// 親から受け取ったデータを写す子の部品は、refreshKey ではなくそのデータを effect の依存にする。
// 合図を見ると、読み直しが重なったときに、最後の読み込みの結果が届いても写し損ねる
//（test/components/refreshRace.test.tsx）
const PageUpdateContext = createContext({
  refreshKey: 0,
  requestRefresh: () => {},
});

export const PageUpdateProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [refreshKey, setRefreshKey] = useState(0);
  const requestRefresh = useCallback(() => setRefreshKey((key) => key + 1), []);

  return (
    <PageUpdateContext.Provider value={{ refreshKey, requestRefresh }}>
      {children}
    </PageUpdateContext.Provider>
  );
};

export const usePageUpdateContext = () => useContext(PageUpdateContext);
