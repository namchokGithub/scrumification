import { CoinsIcon } from "lucide-react";
import { formatPoints } from "@/lib/points";
import { cn } from "@/lib/utils";

/** Points shown as in-game currency: a gold coin and the amount. */
export function Points({ value, className }: { value: string | number; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1 tabular-nums", className)}>
      <CoinsIcon aria-hidden className="size-[1.1em] text-reward" />
      {formatPoints(String(value))}
    </span>
  );
}
