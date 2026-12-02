import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

// 欄の種類を表す色（app/globals.css の --tag-*。台帳 決定16）
// indigo＝所属（プロジェクト・ジャンル）、violet＝時間（実績）、pink＝中身（詳細・添付）、teal＝人（担当・メンバー・コメント）
export type DetailTone = "indigo" | "violet" | "pink" | "teal";

export const DETAIL_TONE_CLASSES: Record<DetailTone, string> = {
  indigo: "bg-tag-indigo-soft text-tag-indigo",
  violet: "bg-tag-violet-soft text-tag-violet",
  pink: "bg-tag-pink-soft text-tag-pink",
  teal: "bg-tag-teal-soft text-tag-teal",
};

interface DetailSectionProps {
  title: string;
  children: React.ReactNode;
  // 見出しの段。表や帯の見出し（h2）の下なら3、ジャンルの見出し（h3）の下なら4
  level?: 3 | 4;
  // 見出しの左に置く、色の付いた四角のアイコン。どの欄かを色と形で見分けられるようにする
  icon?: LucideIcon;
  tone?: DetailTone;
}

// 詳細の欄の見出しと中身
export function DetailSection({ title, children, level = 3, icon: Icon, tone = "indigo" }: DetailSectionProps) {
  const Heading = level === 4 ? "h4" : "h3";
  return (
    <section className="space-y-2.5">
      <Heading className="m-0 flex items-center gap-2 text-sm font-semibold text-foreground">
        {Icon && (
          <span
            aria-hidden
            className={cn("flex size-6 shrink-0 items-center justify-center rounded-md", DETAIL_TONE_CLASSES[tone])}
          >
            <Icon className="size-3.5" />
          </span>
        )}
        {title}
      </Heading>
      <div className="text-sm">{children}</div>
    </section>
  );
}

// 欄が空のときの表示。文は今のまま、点線の枠の札にして、見出しや中身と見分けがつくようにする
export function EmptyValue({ children }: { children: React.ReactNode }) {
  return (
    <p className="m-0 inline-block rounded-full border border-dashed border-input px-3 py-0.5 text-xs text-muted-foreground">
      {children}
    </p>
  );
}
