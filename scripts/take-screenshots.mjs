// README のスクショを撮る（docs/screenshots/*.png）。
// ヘッドレスの Chrome を DevTools Protocol で動かし、デモ用のアカウントでログインして、幅 1440px・倍率2で撮る。
// 依存は足さない（Node 22 の fetch と WebSocket だけ）。
//
// 使い方（リポジトリの直下で。値をコマンドに打つとシェルの履歴に残るので、ファイルから読む）:
//   node --env-file=<DEMO_EMAIL と DEMO_PASSWORD を書いたファイル> scripts/take-screenshots.mjs
// 任意: BASE_URL（既定は本番）、CHROME_PATH（既定は macOS の Google Chrome）、WORKSPACE_ID・PROJECT_ID（撮るプロジェクト）
//
// 画面を開いて撮るだけで、データは書き換えない（ログインのときにアプリが締切の通知を作ることはある）。

import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const BASE_URL = (process.env.BASE_URL ?? "https://task-manager-eta-eosin.vercel.app").replace(/\/$/, "");
const CHROME_PATH =
  process.env.CHROME_PATH ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const WORKSPACE_ID = process.env.WORKSPACE_ID ?? "36";
const PROJECT_ID = process.env.PROJECT_ID ?? "28";
const OUT_DIR = join(dirname(fileURLToPath(import.meta.url)), "..", "docs", "screenshots");
const WIDTH = 1440;
const HEIGHT = 900;

const { DEMO_EMAIL, DEMO_PASSWORD } = process.env;
if (!DEMO_EMAIL || !DEMO_PASSWORD) {
  console.error("DEMO_EMAIL と DEMO_PASSWORD を環境変数で渡してください");
  process.exit(1);
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const profileDir = await mkdtemp(join(tmpdir(), "task-manager-shots-"));
const chrome = spawn(
  CHROME_PATH,
  [
    "--headless=new",
    // 空いているポートを Chrome に選ばせ、プロフィールの DevToolsActivePort から読む（ほかのブラウザにつながないように）
    "--remote-debugging-port=0",
    `--user-data-dir=${profileDir}`,
    `--window-size=${WIDTH},${HEIGHT}`,
    "--hide-scrollbars",
    "--no-first-run",
    "--no-default-browser-check",
    "--lang=ja-JP",
    "about:blank",
  ],
  { stdio: "ignore" }
);
let chromeError = null;
chrome.on("error", (error) => {
  chromeError = error;
});

// 一時プロフィールには、ログインしたセッション（refresh token）が入る。どの終わり方でも消す
let cleanedUp = false;
async function cleanup() {
  if (cleanedUp) return;
  cleanedUp = true;
  if (chrome.exitCode === null && chrome.signalCode === null && !chromeError) {
    chrome.kill();
    const exited = await Promise.race([once(chrome, "exit").then(() => true), sleep(5000).then(() => false)]);
    if (!exited) {
      chrome.kill("SIGKILL");
      await Promise.race([once(chrome, "exit"), sleep(2000)]);
    }
  }
  try {
    await rm(profileDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  } catch (error) {
    console.error(`一時プロフィールを消せませんでした。手で消してください: ${profileDir}（${error.message}）`);
  }
}

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.once(signal, async () => {
    await cleanup();
    process.exit(130);
  });
}

try {
  await main();
  console.log("撮り終えました:", OUT_DIR);
} catch (error) {
  console.error("失敗しました:", error.message);
  process.exitCode = 1;
} finally {
  await cleanup();
}

async function main() {
  const wsUrl = await pageWebSocketUrl();
  const cdp = await connect(wsUrl);

  await cdp.send("Page.enable");
  await cdp.send("Runtime.enable");
  await cdp.send("Emulation.setDeviceMetricsOverride", {
    width: WIDTH,
    height: HEIGHT,
    deviceScaleFactor: 2,
    mobile: false,
  });
  await mkdir(OUT_DIR, { recursive: true });

  // ログイン（値は画面に出さない）
  await navigate(cdp, `${BASE_URL}/`);
  await waitFor(cdp, `!!document.querySelector('form[aria-label="ログイン"] input[type="password"]')`, "ログイン画面");
  // React がフォームに結び付く前に押すと、ブラウザが素の GET で送り、メールとパスワードが URL に載る。
  // 結び付いた印（__reactProps）が付くまで待ち、付かなければ押さずに止める
  await waitFor(
    cdp,
    `(() => { const f = document.querySelector('form[aria-label="ログイン"]'); return !!f && Object.keys(f).some((k) => k.startsWith("__reactProps")); })()`,
    "ログイン画面の準備（React の結び付け）"
  );
  await settle(cdp);
  // 念のため、アプリが止めなかった送信（素の送信）はここで止める。アプリの onSubmit は preventDefault を呼ぶので、
  // React が結び付いていれば、window に届いた時点で defaultPrevented が立っている
  await evaluate(
    cdp,
    `window.addEventListener("submit", (event) => {
      if (!event.defaultPrevented) {
        event.preventDefault();
        window.__nativeSubmitBlocked = true;
      }
    })`
  );
  await evaluate(
    cdp,
    `(() => {
      const setValue = (input, value) => {
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(input, value);
        input.dispatchEvent(new Event("input", { bubbles: true }));
      };
      const form = document.querySelector('form[aria-label="ログイン"]');
      setValue(form.querySelector('input[type="email"]'), ${JSON.stringify(DEMO_EMAIL)});
      setValue(form.querySelector('input[type="password"]'), ${JSON.stringify(DEMO_PASSWORD)});
      form.querySelector('button[type="submit"]').click();
    })()`
  );
  if (await evaluate(cdp, "window.__nativeSubmitBlocked === true")) {
    throw new Error("アプリがログインの送信を受け取らなかったので、送らずに止めました");
  }

  // ホーム
  await waitFor(
    cdp,
    `location.pathname === "/task" && document.body.innerText.includes("自分のタスク") && !document.body.innerText.includes("読み込み中")`,
    "ホーム"
  );
  await settle(cdp);
  await shoot(cdp, "task.png");

  // プロジェクト画面（一覧）
  await navigate(cdp, `${BASE_URL}/project?workspaceId=${WORKSPACE_ID}&projectId=${PROJECT_ID}`);
  await waitFor(
    cdp,
    `location.pathname === "/project" && !!document.querySelector('[role="tab"]') && !document.body.innerText.includes("読み込み中")`,
    "プロジェクト画面"
  );
  await settle(cdp);
  await shoot(cdp, "project.png");

  // カレンダー・ボード
  for (const [tab, file] of [
    ["カレンダー", "calendar.png"],
    ["ボード", "board.png"],
  ]) {
    await clickTab(cdp, tab);
    await shoot(cdp, file);
  }

  // 一覧に戻り、コメントのあるタスクの詳細を開いて、行から詳細の下端までを撮る
  await clickTab(cdp, "一覧");
  const detailsId = await evaluate(
    cdp,
    `(() => {
      const buttons = [...document.querySelectorAll('button[aria-controls]')];
      const opener = buttons.find((b) => b.innerText.includes("会員登録フォームの実装"));
      if (!opener) return null;
      opener.click();
      return opener.getAttribute("aria-controls");
    })()`
  );
  if (!detailsId) throw new Error("「会員登録フォームの実装」の行が見つかりません");
  await waitFor(
    cdp,
    `(() => { const d = document.getElementById(${JSON.stringify(detailsId)}); return !!d && d.innerText.includes("コメント"); })()`,
    "タスクの詳細"
  );
  await settle(cdp);
  // 画面は高さを画面に固定した main の中でスクロールするので、画面の外は描かれない。
  // 詳細の下端まで入るように画面の高さを一時的に伸ばしてから、画面の中で切り取る
  const neededHeight = await evaluate(
    cdp,
    `(() => {
      const main = document.querySelector("main");
      main.scrollTop = 0;
      const details = document.getElementById(${JSON.stringify(detailsId)});
      return Math.ceil(details.getBoundingClientRect().bottom + 48);
    })()`
  );
  await cdp.send("Emulation.setDeviceMetricsOverride", {
    width: WIDTH,
    height: Math.max(HEIGHT, neededHeight),
    deviceScaleFactor: 2,
    mobile: false,
  });
  await settle(cdp);
  const clip = await evaluate(
    cdp,
    `(() => {
      const main = document.querySelector("main");
      const details = document.getElementById(${JSON.stringify(detailsId)});
      const row = document.querySelector('button[aria-controls=${JSON.stringify(detailsId)}]').closest("tr");
      const top = row.getBoundingClientRect().top;
      const bottom = details.getBoundingClientRect().bottom;
      const left = main.getBoundingClientRect().left;
      // 上は行の境目の線から、下は詳細の枠の少し下まで（前後の行の文字を入れない）
      return { x: left, y: top + 1, width: ${WIDTH} - left, height: bottom - top + 8, scale: 1 };
    })()`
  );
  await shoot(cdp, "detail.png", { clip });

  cdp.close();
}

async function pageWebSocketUrl() {
  for (let i = 0; i < 100; i++) {
    if (chromeError) throw new Error(`Chrome を起動できません（${CHROME_PATH}）: ${chromeError.message}`);
    try {
      // 1行目が Chrome の選んだポート
      const port = (await readFile(join(profileDir, "DevToolsActivePort"), "utf8")).split("\n")[0].trim();
      const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
      const page = targets.find((t) => t.type === "page");
      if (page) return page.webSocketDebuggerUrl;
    } catch {
      // Chrome がまだ起動していない
    }
    await sleep(200);
  }
  throw new Error(`Chrome に接続できません（${CHROME_PATH}）`);
}

function connect(url) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url);
    const pending = new Map();
    let nextId = 1;
    ws.addEventListener("message", (event) => {
      const message = JSON.parse(event.data);
      const handler = message.id && pending.get(message.id);
      if (!handler) return;
      pending.delete(message.id);
      if (message.error) handler.reject(new Error(message.error.message));
      else handler.resolve(message.result);
    });
    // 接続が切れたら（Chrome が落ちたときなど）、待っている問い合わせを全部断る。決着しないまま Node が終わると、片付けが動かない
    const failAll = (reason) => {
      for (const handler of pending.values()) handler.reject(new Error(reason));
      pending.clear();
    };
    ws.addEventListener("error", () => {
      failAll("DevTools との接続でエラーが起きました");
      reject(new Error("DevTools に接続できません"));
    });
    ws.addEventListener("close", () => failAll("DevTools との接続が切れました"));
    ws.addEventListener("open", () =>
      resolve({
        send(method, params = {}) {
          const id = nextId++;
          ws.send(JSON.stringify({ id, method, params }));
          return new Promise((res, rej) => {
            const timer = setTimeout(() => {
              pending.delete(id);
              rej(new Error(`${method} の返事がありません`));
            }, 60000);
            pending.set(id, {
              resolve: (value) => {
                clearTimeout(timer);
                res(value);
              },
              reject: (error) => {
                clearTimeout(timer);
                rej(error);
              },
            });
          });
        },
        close: () => ws.close(),
      })
    );
  });
}

async function evaluate(cdp, expression) {
  const { result, exceptionDetails } = await cdp.send("Runtime.evaluate", {
    expression,
    returnByValue: true,
    awaitPromise: true,
  });
  if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
  return result.value;
}

async function navigate(cdp, url) {
  await cdp.send("Page.navigate", { url });
}

async function waitFor(cdp, expression, label, timeoutMs = 30000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      if (await evaluate(cdp, expression)) return;
    } catch {
      // 移動の途中は評価が失敗することがある
    }
    await sleep(250);
  }
  // 止まった場面を残す（入力した値は出さない）
  try {
    const state = await evaluate(
      cdp,
      `JSON.stringify({
        path: location.pathname,
        hasQuery: location.search !== "",
        loginFormLeft: !!document.querySelector('form[aria-label="ログイン"]'),
        alerts: [...document.querySelectorAll('[role="alert"], [aria-live]')].map((e) => e.innerText.trim()).filter(Boolean),
        text: document.body.innerText.replace(/\\s+/g, " ").slice(0, 300),
      })`
    );
    console.error("[debug] 止まった画面:", state);
    // ログインの欄が残っていると、撮った画面にメールが写るので、撮る前に空にする
    await evaluate(cdp, `document.querySelectorAll("input").forEach((input) => { input.value = ""; })`);
    const { data } = await cdp.send("Page.captureScreenshot", { format: "png" });
    const debugFile = join(tmpdir(), "task-manager-shots-debug.png");
    await writeFile(debugFile, Buffer.from(data, "base64"));
    console.error("[debug] 画面を保存しました:", debugFile);
  } catch (error) {
    console.error("[debug] 画面を読めませんでした:", error.message);
  }
  throw new Error(`${label}が出ませんでした`);
}

// 文字と画像を読み終え、動きが止まるのを待つ
async function settle(cdp) {
  await evaluate(cdp, "document.fonts.ready.then(() => true)");
  await sleep(1200);
}

async function clickTab(cdp, name) {
  const found = await evaluate(
    cdp,
    `(() => {
      const tab = [...document.querySelectorAll('[role="tab"]')].find((t) => t.innerText.trim() === ${JSON.stringify(name)});
      if (!tab) return false;
      // Radix のタブは click ではなく mousedown（左ボタン）で切り替わる
      tab.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true, button: 0 }));
      tab.click();
      return true;
    })()`
  );
  if (!found) throw new Error(`タブ「${name}」が見つかりません`);
  await waitFor(
    cdp,
    `[...document.querySelectorAll('[role="tab"]')].some((t) => t.innerText.trim() === ${JSON.stringify(name)} && t.getAttribute("aria-selected") === "true")`,
    `タブ「${name}」`
  );
  await settle(cdp);
}

async function shoot(cdp, file, options = {}) {
  const { data } = await cdp.send("Page.captureScreenshot", { format: "png", ...options });
  await writeFile(join(OUT_DIR, file), Buffer.from(data, "base64"));
  console.log("撮った:", file);
}
