"use client";

import { cn } from "@/lib/utils";

import { moveTabFocus } from "./page-tabs";
import { TONES, type Tone } from "./tone";

export type ListTab<T extends string> = {
  key: T;
  label: string;
  count: number;
  tone: Tone;
};

type ListTabsProps<T extends string> = {
  tabs: ListTab<T>[];
  value: T;
  onChange: (value: T) => void;
  children?: React.ReactNode;
};

export function ListTabs<T extends string>({
  tabs,
  value,
  onChange,
  children,
}: ListTabsProps<T>) {
  return (
    <div className="flex min-h-[60px] flex-wrap items-center gap-x-6 gap-y-2 border-b px-4 sm:flex-nowrap sm:px-6">
      <div
        data-tour="estados"
        role="tablist"
        onKeyDown={(event) => moveTabFocus(event, tabs.map((t) => t.key), value, onChange)}
        className="flex h-[60px] max-w-full snap-x gap-6 overflow-x-auto scrollbar-none"
      >
        {tabs.map(({ key, label, count, tone }) => {
          const active = value === key;
          return (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={active}
              tabIndex={active ? 0 : -1}
              onClick={() => onChange(key)}
              className={cn(
                "flex h-full shrink-0 snap-start items-center gap-1.5 border-b-2 text-[13px] whitespace-nowrap transition-colors",
                active
                  ? "border-primary font-semibold text-primary"
                  : "border-transparent text-neutral hover:text-foreground",
              )}
            >
              {label}
              <span
                className={cn(
                  "rounded-lg px-1.5 py-px text-[11px] font-semibold",
                  TONES[tone],
                )}
              >
                {count.toLocaleString("pt-PT").replace(/\s/g, "")}
              </span>
            </button>
          );
        })}
      </div>
      {children}
    </div>
  );
}
