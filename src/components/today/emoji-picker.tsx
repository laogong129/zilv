"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";

/** 习惯底色色板（与设计稿一致） */
export const ICON_BG_PALETTE = [
  "#FF8A8A",
  "#FFD166",
  "#2ED573",
  "#4DD0FF",
  "#8B7BFF",
  "#FF9F68",
  "#FF7EB3",
  "#C9A87C",
  "#A8D8B9",
  "#F5C77E",
  "#BFD7FF",
  "#D7C4F5",
];

export const EMOJI_GROUPS: { label: string; items: string[] }[] = [
  { label: "常用", items: ["🌅", "🌙", "⏰", "🥛", "💧", "☕️", "🧋", "🍵", "🛏️", "🚿"] },
  { label: "生活", items: ["🧹", "🧴", "🪥", "👕", "🗑️", "🔑", "🧺", "🪴", "🛁", "🧼"] },
  { label: "运动", items: ["🏃", "🚴", "🏋️", "🧘", "🤸", "⚽️", "🏀", "🏊", "🥊", "🚶"] },
  { label: "学习", items: ["📖", "📚", "✍️", "💻", "🎧", "🧠", "📝", "🎯", "🧩", "🔬"] },
  { label: "饮食", items: ["🍅", "🥗", "🍎", "🍊", "🥕", "🥦", "🍳", "🥤", "🍇", "🥑"] },
  { label: "自然", items: ["🌱", "🌸", "🌿", "☀️", "🌈", "🌊", "🍀", "🌻", "🍁", "❄️"] },
  { label: "心情", items: ["😊", "😴", "😌", "💪", "🔥", "⭐️", "💡", "🎉", "❤️", "✨"] },
  { label: "记账", items: ["💰", "💳", "🧾", "🏦", "💎", "🎁", "🛒", "📈", "🏷️", "💵"] },
];

interface EmojiPickerProps {
  emoji: string;
  onChange: (next: string) => void;
  /** 圆底色，用于预览圆 */
  bg: string;
  /** 是否默认展开 */
  defaultOpen?: boolean;
}

/** 图标选择：内置分组表情 + 可直接粘贴任意 emoji；底色由表单单独管理 */
export function EmojiPicker({
  emoji,
  onChange,
  bg,
  defaultOpen = false,
}: EmojiPickerProps) {
  const [open, setOpen] = useState(defaultOpen);
  const [activeGroup, setActiveGroup] = useState(0);
  const [custom, setCustom] = useState("");

  const group = EMOJI_GROUPS[activeGroup];

  function applyCustom(value: string) {
    setCustom(value);
    const trimmed = value.trim();
    if (trimmed) onChange(Array.from(trimmed).slice(0, 2).join(""));
  }

  return (
    <>
      <div className="flex items-center gap-3.5">
        <span
          aria-hidden
          className="grid h-16 w-16 shrink-0 place-items-center rounded-full text-[30px] leading-none"
          style={{ backgroundColor: bg }}
        >
          {emoji || "🌱"}
        </span>
        <button
          type="button"
          onClick={() => setOpen((current) => !current)}
          aria-expanded={open}
          className="rounded-lg bg-accent-soft px-3.5 py-2 text-[13px] font-semibold text-accent"
        >
          {open ? "收起表情" : "更换图标"}
        </button>
      </div>

      {open && (
        <div className="mt-3 rounded-xl bg-subtle p-3">
          <div className="flex gap-1 overflow-x-auto pb-1">
            {EMOJI_GROUPS.map((item, index) => (
              <button
                key={item.label}
                type="button"
                onClick={() => setActiveGroup(index)}
                className={cn(
                  "shrink-0 rounded-lg px-2.5 py-1 text-xs font-medium transition-colors",
                  index === activeGroup
                    ? "bg-accent-soft font-semibold text-accent"
                    : "text-muted hover:text-ink",
                )}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="mt-2 grid grid-cols-10 gap-1">
            {group.items.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => onChange(item)}
                aria-label={`选择 ${item}`}
                className={cn(
                  "grid aspect-square place-items-center rounded-lg text-xl leading-none transition-colors",
                  item === emoji
                    ? "bg-accent-soft ring-1 ring-accent"
                    : "hover:bg-subtle2",
                )}
              >
                {item}
              </button>
            ))}
          </div>

          <div className="mt-3 flex items-center gap-2 border-t border-line pt-2.5">
            <span className="shrink-0 text-[11px] text-muted">自定义</span>
            <input
              type="text"
              value={custom}
              maxLength={8}
              placeholder="粘贴任意 emoji，如 🦦"
              onChange={(event) => applyCustom(event.target.value)}
              className="h-8 min-w-0 flex-1 rounded-lg bg-card px-2.5 text-sm text-ink outline-none placeholder:text-muted2 focus:ring-2 focus:ring-accent/40"
            />
          </div>
        </div>
      )}
    </>
  );
}
