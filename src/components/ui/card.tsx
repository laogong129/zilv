import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export function Card({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "rounded-2xl border border-line/60 bg-card shadow-[0_1px_2px_rgba(28,25,23,0.03),0_10px_30px_-18px_rgba(28,25,23,0.10)]",
        className,
      )}
      {...props}
    />
  );
}
