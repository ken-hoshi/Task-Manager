import { Sparkles } from "lucide-react";
import { useState } from "react";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import AiChatArea from "../aiChatArea/aiChatArea";

// AI チャットを開くボタン。チャットは画面の右から出す
const RobotButton = () => {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <Sheet open={isOpen} onOpenChange={setIsOpen}>
      <SheetTrigger asChild>
        <button
          type="button"
          aria-label="AI に質問する"
          className="flex size-12 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-[0_4px_14px_-2px_var(--color-primary)] outline-none transition-transform hover:-translate-y-0.5 focus-visible:ring-3 focus-visible:ring-ring/50 motion-reduce:transition-none"
        >
          <Sparkles className="size-5" aria-hidden />
        </button>
      </SheetTrigger>
      {/* Sheet の既定の幅は data-[side=right]: 付きで書かれているので、同じ書き方で上書きする */}
      <SheetContent className="gap-0 p-0 data-[side=right]:w-full data-[side=right]:sm:max-w-lg">
        {/* Sheet は閉じると中身を描かないので、閉じるとやり取りは消える（以前と同じ） */}
        <AiChatArea />
      </SheetContent>
    </Sheet>
  );
};

export default RobotButton;
