import { cn } from "@/lib/utils";

interface UserAvatarProps {
  name: string;
  size?: "sm" | "md";
}

// 担当者の頭文字の丸。名前は隣に文字で出すので、頭文字は CSS の content で描き、文書の文字に入れない
// （読み上げと文字での検索に、名前が2回出ないようにするため）。
// 色は灰の面1色にする。人ごとに色を変えると状態の色と紛れ、青にすると「進行中」の札と紛れるため
export function UserAvatar({ name, size = "md" }: UserAvatarProps) {
  return (
    <span
      aria-hidden
      data-initial={Array.from(name.trim())[0] ?? "?"}
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full bg-muted font-semibold text-foreground ring-1 ring-border before:content-[attr(data-initial)]",
        size === "sm" ? "size-5 text-[0.625rem]" : "size-6 text-xs"
      )}
    />
  );
}
