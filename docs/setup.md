# セットアップ

[README](../README.md) から分けた、手元で動かす手順です。

必要なもの：Node.js 22、Supabase のプロジェクト（無料プランで動く）、Gemini の API キー（AI に質問する機能を使うときだけ）

1. Supabase の SQL Editor で `supabase/schema.sql` を1回実行する。空のプロジェクトに、表・RLS・関数・ストレージがそろう。2026-11-26 より前の `schema.sql` で作った DB では、権限の節の users の3行（`revoke update` から `revoke insert, delete` まで）を追加で実行する。2026-12-02 より前なら、メールをそろえるトリガー（`sync_user_email`）と2つの一意の索引（`workspace_name_unique`・`mail_notifications_deadline_unique`）も追加で実行する。その前に、同じ名前のワークスペースや同じ締切の通知が無いかを確かめ（あると索引を作れない）、users のメールを認証のメールに1回そろえる（`update public.users u set email = a.email from auth.users a where a.id = u.auth_user_id and u.email is distinct from a.email;`。トリガーはこれから先の変更しかそろえない）。2026-12-09 より前なら、`private.new_space_id`・`public.remove_workspace_member` の2つの関数と、それを呼ぶ形にした `create_workspace`（`create or replace` で）、関数の権限の行、権限の節の workspace と workspace_users の3行を追加で実行し、`drop policy "members remove members" on public.workspace_users;` でポリシーを1つ消す。画面のメンバーを外す操作がこの関数を呼ぶので、画面を新しくするのと同時に流す。users のメールの列を絞る前（2026-12-09 の2つめの直しより前）の DB なら、権限の節の users の select の2行（`revoke select` と `grant select (id, name, auth_user_id)`）も追加で実行する。アカウントの画面が users を名前だけで読む版になってから流す（前の版は `select("*")` で読むので、流すと読めなくなる）。2026-12-10 より前なら、タスクの担当者を確かめる関数 `private.check_task_assignee` を `create or replace` で流し直す（メンバーでない人が、断る文の違いからほかのワークスペースの所属を探れないようにした。画面は変わらないので、いつ流してもよい）
2. `.env.example` を `.env.local` に写し、値を入れる

   | 変数 | 値 |
   |------|----|
   | `NEXT_PUBLIC_SUPABASE_URL` | Supabase の Project URL |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase の anon の鍵 |
   | `GEMINI_API_KEY` | Gemini の API キー |
   | `NEXT_PUBLIC_ALLOWED_EMAIL_DOMAIN` | 登録できるメールのドメイン（例：`example.com`）。空なら絞らない |
   | `CRON_SECRET` | Vercel Cron が `/api/keepAlive` を呼ぶときの合言葉（16文字以上の英数字）。Vercel の環境変数にも同じ値を入れる。無いと Cron の呼び出しが 401 になり、DB が7日ほどで止まる |

3. Supabase のダッシュボードの Authentication > Providers > Email で、パスワードの最短の長さを 8、必要な文字を「Letters and digits」にする（画面の規則と同じ条件を、API を直接呼ばれたときにもかける）
4. 登録できるメールのドメインを絞るときは、次の2つを行う（絞らないなら不要）。すでに動いている DB に足すときは、`schema.sql` のうち「登録できるメールのドメイン」の節（表・関数・revoke と grant）だけを SQL Editor で実行してから行う
   - Supabase のダッシュボードの Authentication > Hooks で、Before User Created に `public.hook_restrict_signup_by_email_domain` を選んで有効にする
   - SQL Editor で、許すドメインを小文字で入れる：`insert into private.signup_allowed_domains (domain) values ('example.com');`。環境変数 `NEXT_PUBLIC_ALLOWED_EMAIL_DOMAIN` にも同じドメインを入れる（画面は送る前に知らせ、DB は送られたあとに止める）
5. 起動する

   ```bash
   npm install
   npm run dev
   ```

テストは `npm test` で動きます。RLS と登録前フックを確かめるときは、`supabase/tests/rls.sql` と `supabase/tests/signup_hook.sql` を SQL Editor で実行します（最後に取り消すので、データは残りません）。
