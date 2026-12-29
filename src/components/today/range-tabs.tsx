"use client";

import type { RangeKey } from "@/shared/types";
import { cn } from "@/lib/utils";

const OPTIONS: { key: RangeKey; label: string }[] = [
  { key: "all", label: "全部" },
  { key: "today", label: "今天" },
  { key: "week", label: "周" },
  { key: "month", label: "月" },
  { key: "year", label: "年" },
];

interface RangeTabsProps {
  value: RangeKey;
  onChange: (next: RangeKey) => void;
}

/** 时间段筛选：切换后网格展示该区间内的完成汇总 */
export function RangeTabs({ value, onChange }: RangeTabsProps) {
  return (
    <div
      role="tablist"
      aria-label="时间范围"
      className="flex gap-1 rounded-xl bg-subtle p-1"
    >
      {OPTIONS.map((option) => {
        const active = option.key === value;
        return (
          <button
            key={option.key}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(option.key)}
            className={cn(
              "flex-1 rounded-lg py-1.5 text-[13px] font-medium transition-colors",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent",
              active
                ? "bg-card font-semibold text-ink shadow-sm"
                : "text-muted hover:text-ink2",
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
