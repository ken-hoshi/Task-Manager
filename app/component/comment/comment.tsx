import { ChangeEvent, useEffect, useRef, useState } from "react";
import { MoreVertical, Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Textarea } from "@/components/ui/textarea";
import { EmptyValue } from "@/components/detail-section";
import { UserAvatar } from "@/components/user-avatar";
import { cn } from "@/lib/utils";
import { useNotificationContext } from "@/app/provider/notificationProvider";
import { fetchCommentData } from "@/app/lib/api/fetchCommentData";
import { clientSupabase } from "@/app/lib/supabase/client";
import { formatDateTime } from "@/app/lib/formatDateTime";
import { postMailNotifications } from "@/app/lib/postMailNotifications";
import { useDisplayWorkspaceIdContext } from "@/app/provider/displayWorkspaceIdProvider";

interface CommentProps {
  userId: number;
  taskId: number;
}

// comments を users(name) と合わせて読んだ1行
interface CommentRow {
  id: number;
  user_id: number;
  comment_text: string;
  created_at: string;
  isDeleted: boolean;
  // 読み取りの制限で users が読めないと null になる
  users: { name: string } | null;
}

// タスクのコメントの一覧と、書く欄。見出しは呼ぶ側が付ける
const Comment: React.FC<CommentProps> = ({ userId, taskId }) => {
  const { setNotificationValue } = useNotificationContext();
  const { displayWorkspaceId } = useDisplayWorkspaceIdContext();
  const [reRendering, setReRendering] = useState<boolean>(false);
  const [commentData, setCommentData] = useState<CommentRow[]>([]);
  const [sendComment, setSendComment] = useState("");
  const [editComment, setEditComment] = useState<string[]>([]);
  const [openEditFormJudgeArray, setOpenEditFormJudgeArray] = useState<
    boolean[]
  >([]);

  const textareaRefs = useRef<(HTMLTextAreaElement | null)[]>([]);
  const newCommentRef = useRef<HTMLTextAreaElement>(null);
  // メニューで選んだあと、メニューが閉じ終わったときにフォーカスを移す先。
  // 閉じる途中のメニューはフォーカスを中に引き戻すので、選んだ直後に移すと編集の欄から離れた扱いになり、すぐ保存されてしまう
  const focusAfterMenuRef = useRef<HTMLTextAreaElement | null | (() => HTMLTextAreaElement | null)>(null);

  useEffect(() => {
    (async () => {
      const commentData = await fetchCommentData(taskId);
      if (commentData) {
        setCommentData(commentData);
        setEditComment(commentData.map((comment) => comment.comment_text));
      } else {
        throw new Error("Fetch CommentData couldn't get.");
      }
    })();

    setReRendering(false);
  }, [reRendering]);

  // メニューを開いたら、開いている編集の欄を閉じる（以前と同じ）
  const handleMenuOpenChange = (open: boolean) => {
    if (open) setOpenEditFormJudgeArray(new Array(commentData.length).fill(false));
  };

  const handleOpenEditForm = (clickedNumber: number) => {
    // 編集の欄はこのあと描かれるので、閉じ終わった時点で探す
    focusAfterMenuRef.current = () => textareaRefs.current[clickedNumber];
    setOpenEditFormJudgeArray((prevOpenEditFormJudgeArray) =>
      prevOpenEditFormJudgeArray.map((openEditFormJudgeArray, i) =>
        i === clickedNumber ? !openEditFormJudgeArray : openEditFormJudgeArray
      )
    );
  };

  // メニューが閉じ終わったら、選んだ操作に合わせてフォーカスを移す。何も選ばずに閉じたときは、メニューのボタンへ戻す（Radix の既定）
  const handleMenuCloseAutoFocus = (e: Event) => {
    const target = focusAfterMenuRef.current;
    if (!target) return;
    e.preventDefault();
    focusAfterMenuRef.current = null;
    (typeof target === "function" ? target() : target)?.focus();
  };

  const onChangeEditComment = (
    e: ChangeEvent<HTMLTextAreaElement>,
    index: number
  ) => {
    setEditComment((prev) =>
      prev.map((comment, i) => (i === index ? e.target.value : comment))
    );
  };

  const handleDelete = async (commentId: number) => {
    try {
      const { error: commentDeleteError } = await clientSupabase
        .from("comments")
        .update({ comment_text: "コメントは削除されました。", isDeleted: true })
        .eq("id", commentId);

      if (commentDeleteError) {
        throw commentDeleteError;
      }
    } catch (error) {
      console.error("Delete Comment", error);
      setNotificationValue({
        message: "コメントを削除できませんでした。",
        color: 1,
      });
    }
    setReRendering(true);
  };

  const handleUpdate = async (commentId: number, index: number) => {
    try {
      const { error: commentUpdateError } = await clientSupabase
        .from("comments")
        .update({ comment_text: editComment[index] })
        .eq("id", commentId);

      if (commentUpdateError) {
        throw commentUpdateError;
      }
    } catch (error) {
      console.error("Update Comment", error);
      setNotificationValue({
        message: "コメントを更新できませんでした。",
        color: 1,
      });
    }
    setOpenEditFormJudgeArray(Array(commentData.length).fill(false));
    setReRendering(true);
  };

  const handleSubmit = async (e: React.FormEvent, taskId: number) => {
    e.preventDefault();
    try {
      const { error: commentInsertError } = await clientSupabase
        .from("comments")
        .insert({
          task_id: taskId,
          user_id: userId,
          comment_text: sendComment,
          created_at: new Date().toISOString(),
        });

      if (commentInsertError) {
        throw commentInsertError;
      }

      const postEmailNotificationsError = await postMailNotifications(
        displayWorkspaceId,
        userId,
        taskId,
        null,
        null,
        null,
        3,
        []
      );
      if (postEmailNotificationsError) {
        console.error("Post Mail Notifications", postEmailNotificationsError);
      }
    } catch (error) {
      console.error("Add Comment", error);
      setNotificationValue({
        message: "コメントを追加できませんでした。",
        color: 1,
      });
    }
    setSendComment("");
    setReRendering(true);
  };

  return (
    // 広い面でも読みやすいよう、一覧と書く欄の幅に上限を付ける
    <div className="max-w-3xl space-y-5 text-left">
      {commentData.length > 0 ? (
        <ul className="list-none space-y-5 p-0">
          {commentData.map((comment, index) => {
            const mine = comment.user_id === userId;
            const editing = openEditFormJudgeArray[index];
            return (
              // チャットのように自分の分を右へ寄せず、全員を左からの縦の流れにそろえる。
              // 1行目は頭文字の丸・名前・日時、その下に本文。自分のものなら操作のメニューを本文の吹き出しのすぐ右に置く
              <li key={comment.id}>
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <UserAvatar name={comment.users?.name ?? "?"} />
                  <span className="text-sm font-medium text-foreground">{comment.users?.name ?? "（不明）"}</span>
                  <time dateTime={comment.created_at}>{formatDateTime(comment.created_at)}</time>
                </div>
                {/* 本文の面は文の長さに合わせて縮み、長い文だけ欄の幅まで広がる。メニューはその右隣についていく */}
                <div className="mt-2 ml-8 flex items-start gap-1">
                  <div
                    className={cn(
                      "min-w-0 rounded-lg px-3 py-2 text-sm whitespace-pre-wrap text-foreground [overflow-wrap:anywhere]",
                      comment.isDeleted
                        ? "bg-muted/50 text-muted-foreground"
                        : mine
                          ? "bg-tag-teal-soft"
                          : "bg-muted",
                      // 編集中は入力欄が縮まないよう、欄の幅いっぱいにする
                      editing && "flex-1 p-1"
                    )}
                  >
                    {editing ? (
                      <>
                        <Textarea
                          aria-label="コメントを編集"
                          aria-describedby={`comment-edit-hint-${comment.id}`}
                          value={editComment[index]}
                          required
                          onChange={(e) => onChangeEditComment(e, index)}
                          onBlur={() => handleUpdate(comment.id, index)}
                          ref={(el) => {
                            textareaRefs.current[index] = el;
                          }}
                          className="bg-card"
                        />
                        <p id={`comment-edit-hint-${comment.id}`} className="m-0 px-1 pt-1 text-xs text-muted-foreground">
                          欄から離れると保存します
                        </p>
                      </>
                    ) : (
                      comment.comment_text
                    )}
                  </div>
                  {mine && !comment.isDeleted && (
                    // 吹き出しの1行目の高さの中央にそろえる（上の余白 8px＋行の高さ 20px の中央に、24px のボタン）。
                    // 編集中は吹き出しの余白が p-1 になり、入力欄の1行目が下がるので、ボタンも下げる
                    <div className={cn("shrink-0", editing ? "mt-2.5" : "mt-1.5")}>
                      <DropdownMenu onOpenChange={handleMenuOpenChange}>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon-xs" aria-label="コメントの操作">
                            <MoreVertical className="size-3.5" aria-hidden />
                          </Button>
                        </DropdownMenuTrigger>
                        {/* ボタンは吹き出しの右隣にあるので、メニューは右の空いた側へ開く */}
                        <DropdownMenuContent
                          align="start"
                          onCloseAutoFocus={handleMenuCloseAutoFocus}
                        >
                          <DropdownMenuItem onSelect={() => handleOpenEditForm(index)}>
                            <Pencil aria-hidden />
                            編集
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            variant="destructive"
                            onSelect={() => {
                              // 削除するとメニューのボタンごと消えるので、書く欄へフォーカスを移す
                              focusAfterMenuRef.current = newCommentRef.current;
                              handleDelete(comment.id);
                            }}
                          >
                            <Trash2 aria-hidden />
                            削除
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <EmptyValue>コメントはありません</EmptyValue>
      )}

      <form onSubmit={(e) => handleSubmit(e, taskId)} className="flex items-end gap-2 border-t pt-5">
        <Textarea
          ref={newCommentRef}
          aria-label="コメント"
          placeholder="コメントを書く"
          value={sendComment}
          onChange={(e) => setSendComment(e.target.value)}
          required
          className="max-h-40"
        />
        <Button type="submit">送る</Button>
      </form>
    </div>
  );
};

export default Comment;
