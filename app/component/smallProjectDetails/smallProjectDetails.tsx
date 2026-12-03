import { FileText, Paperclip, Tag, UsersRound } from "lucide-react";
import { DetailSection, EmptyValue } from "@/components/detail-section";
import { UserAvatar } from "@/components/user-avatar";
import AttachedFileList from "@/app/component/taskDetails/attachedFileList";
import TaskGenreSummary from "@/app/component/taskDetails/taskGenreSummary";
import { AttachedFileData } from "@/app/component/taskDetails/types";

// 名前の無い小プロジェクトを、見出し・ボタンの名前・読み上げで指すときの言い方
export const UNNAMED = "（名前なし）";

export interface SmallProjectGenre {
  taskGenreId: number;
  taskGenreName: string;
  numberOfPersons: number;
  startDate: string;
  deadlineDate: string;
  numberOfDays: number;
}

interface SmallProjectDetailsProps {
  members: { id: number; name: string }[];
  genres: SmallProjectGenre[];
  details: string | null;
  attachedFiles: AttachedFileData[] | undefined;
}

// 小プロジェクトの詳細。メンバー・ジャンル・詳細・添付。
// タスク画面のプロジェクトの表と、プロジェクト画面の小プロジェクトの帯で使う
const SmallProjectDetails: React.FC<SmallProjectDetailsProps> = ({
  members,
  genres,
  details,
  attachedFiles,
}) => (
  <div className="grid max-w-5xl gap-x-12 gap-y-9 px-8 py-7 md:grid-cols-2">
    <DetailSection title="メンバー" icon={UsersRound} tone="teal">
      {members.length > 0 ? (
        <ul className="m-0 flex list-none flex-wrap gap-1.5 p-0">
          {members.map((member) => (
            <li
              key={member.id}
              className="inline-flex items-center gap-1.5 rounded-full bg-tag-teal-soft py-0.5 pr-2.5 pl-0.5 text-xs font-medium text-tag-teal"
            >
              <UserAvatar name={member.name} size="sm" />
              {member.name}
            </li>
          ))}
        </ul>
      ) : (
        <EmptyValue>メンバーはいません</EmptyValue>
      )}
    </DetailSection>
    <DetailSection title="ジャンル" icon={Tag} tone="indigo">
      {genres.length > 0 ? (
        <div className="space-y-4">
          {genres.map((genre) => (
            <TaskGenreSummary key={genre.taskGenreId} taskGenre={genre} />
          ))}
        </div>
      ) : (
        <EmptyValue>ジャンルはありません</EmptyValue>
      )}
    </DetailSection>
    <DetailSection title="詳細" icon={FileText} tone="pink">
      {details ? (
        <p className="m-0 whitespace-pre-wrap">{details}</p>
      ) : (
        <EmptyValue>詳細はありません</EmptyValue>
      )}
    </DetailSection>
    <DetailSection title="添付ファイル" icon={Paperclip} tone="pink">
      <AttachedFileList fileDataArray={attachedFiles} />
    </DetailSection>
  </div>
);

export default SmallProjectDetails;
