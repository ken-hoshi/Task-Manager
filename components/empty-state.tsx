import { cn } from "@/lib/utils";
import type { LucideIcon } from "lucide-react";

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description?: string;
  // 主役の表の中など、高さを抑えたいところで使う
  compact?: boolean;
}

// 一覧が0件のときの表示。画面ごとに形をそろえる（UI 台帳 決定7）
export function EmptyState({ icon: Icon, title, description, compact = false }: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-2 px-6 text-center",
        compact ? "py-6" : "py-10"
      )}
    >
      <span
        className={cn(
          "flex items-center justify-center rounded-full bg-muted text-muted-foreground",
          compact ? "size-8" : "size-10"
        )}
      >
        <Icon className={compact ? "size-4" : "size-5"} aria-hidden />
      </span>
      <p className="m-0 text-sm font-medium text-foreground">{title}</p>
      {description && (
        <p className="m-0 max-w-sm text-sm text-muted-foreground">
          {description}
        </p>
      )}
    </div>
  );
}
