"use client";

import { useState, type ReactNode } from "react";
import type React from "react";

import { cn } from "@/lib/utils";

export type PageTab = {
  key: string;
  label: string;
  render: () => ReactNode;
};

export function PageTabs({
  tabs,
  label,
  defaultTab,
}: {
  tabs: PageTab[];
  label: string;
  defaultTab?: string;
}) {
  const [tab, setTab] = useState(defaultTab ?? tabs[0]?.key);
  const active = tabs.find((t) => t.key === tab) ?? tabs[0];

  return (
    <div className="flex flex-col gap-6">
      <div
        data-tour="separadores"
        role="tablist"
        aria-label={label}
        onKeyDown={(event) => moveTabFocus(event, tabs.map((t) => t.key), active.key, setTab)}
        className="-mx-4 flex h-12 snap-x scroll-px-4 gap-6 overflow-x-auto border-b px-4 scrollbar-none sm:mx-0 sm:scroll-px-0 sm:px-0"
      >
        {tabs.map(({ key, label: text }) => (
          <button
            key={key}
            type="button"
            role="tab"
            id={`tab-${key}`}
            aria-selected={active.key === key}
            tabIndex={active.key === key ? 0 : -1}
            aria-controls={`panel-${key}`}
            onClick={() => setTab(key)}
            className={cn(
              "flex h-full shrink-0 snap-start items-center border-b-2 text-[13px] whitespace-nowrap transition-colors",
              active.key === key
                ? "border-primary font-semibold text-primary"
                : "border-transparent text-neutral hover:text-foreground",
            )}
          >
            {text}
          </button>
        ))}
      </div>

      <div role="tabpanel" id={`panel-${active.key}`} aria-labelledby={`tab-${active.key}`}>
        {active.render()}
      </div>
    </div>
  );
}

export function moveTabFocus<T extends string>(
  event: React.KeyboardEvent<HTMLElement>,
  keys: T[],
  current: T,
  select: (key: T) => void,
) {
  const index = keys.indexOf(current);
  const next =
    event.key === "ArrowRight"
      ? (index + 1) % keys.length
      : event.key === "ArrowLeft"
        ? (index - 1 + keys.length) % keys.length
        : event.key === "Home"
          ? 0
          : event.key === "End"
            ? keys.length - 1
            : -1;
  if (next < 0) return;
  event.preventDefault();
  select(keys[next]);
  const tabs = event.currentTarget.querySelectorAll<HTMLElement>('[role="tab"]');
  tabs[next]?.focus();
  tabs[next]?.scrollIntoView({ block: "nearest", inline: "nearest" });
}
