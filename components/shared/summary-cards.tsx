import type { LucideIcon } from "lucide-react";
import Image from "next/image";

import { cn } from "@/lib/utils";

import { TONES, type Tone } from "./tone";

export type SummaryStat = {
  label: string;
  value: number | string;
  icon: string | LucideIcon;
  avatar?: boolean;
  tone?: Tone;
  iconSize?: number;
  hint?: string;
};

type SummaryCardsProps = {
  stats: SummaryStat[];
  className?: string;
};

export function SummaryCards({ stats, className }: SummaryCardsProps) {
  return <StatsCards stats={stats} className={className} />;
}

export function StatsCards({ stats, className }: SummaryCardsProps) {
  return (
    <div data-tour="resumo" className={cn("grid grid-cols-2 gap-2 sm:gap-1.5 xl:grid-cols-4", className)}>
      {stats.map(({ label, value, icon: Icon, avatar, tone = "primary", iconSize = 18, hint }) => (
        <div
          key={label}
          className="flex min-h-[83px] min-w-0 flex-col items-start gap-3 rounded-lg border bg-card px-3.5 py-3 sm:flex-row sm:items-center sm:gap-[22px] sm:px-[18px]"
        >
          <div
            className={cn(
              "flex size-9 shrink-0 items-center justify-center overflow-hidden sm:size-[42px]",
              avatar ? "rounded-full" : cn("rounded-lg", TONES[tone]),
            )}
          >
            {typeof Icon === "string" ? (
              <Image
                src={Icon}
                alt=""
                width={avatar ? 42 : iconSize}
                height={avatar ? 42 : iconSize}
              />
            ) : (
              <Icon aria-hidden style={{ width: iconSize, height: iconSize }} />
            )}
          </div>
          <div className="flex min-w-0 flex-col gap-1">
            <span className="line-clamp-2 text-xs text-muted-foreground sm:truncate">{label}</span>
            <span className="text-xl font-black leading-none">
              {typeof value === "number" ? value.toLocaleString("pt-PT") : value}
            </span>
            {hint && (
              <span className="truncate text-[10px] leading-tight text-muted-foreground">
                {hint}
              </span>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
