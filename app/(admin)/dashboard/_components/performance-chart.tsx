"use client";

import Image from "next/image";
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  XAxis,
  YAxis,
} from "recharts";

import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import type { StatisticsTrimester } from "@/services/statistics";

export type PerformancePoint = {
  turma: string;
  course: string;
  average: number | null;
  approvalRate: number;
  students: number;
};

const chartConfig = {
  average: { label: "Média", color: "var(--leaf)" },
  approvalRate: { label: "Aprovação (%)", color: "var(--primary)" },
} satisfies ChartConfig;

/** Rótulo em duas linhas ("10.ª" / "IA") para caber em ecrãs estreitos. */
function TurmaTick({ x, y, payload }: { x?: number | string; y?: number | string; payload?: { value?: string } }) {
  const [classe, ...rest] = String(payload?.value ?? "").split(" ");
  return (
    <text x={x} y={y} textAnchor="middle" fill="var(--muted-foreground)" fontSize={12}>
      <tspan x={x} dy="0.71em">{classe}</tspan>
      <tspan x={x} dy="1.2em">{rest.join(" ")}</tspan>
    </text>
  );
}

type PerformanceChartProps = {
  data: PerformancePoint[];
  passValue: number;
  trimester: StatisticsTrimester | null;
  trimesters: StatisticsTrimester[];
  yearLabel?: string;
  loading?: boolean;
  onTrimesterChange: (id: string) => void;
};

export function PerformanceChart({
  data,
  passValue,
  trimester,
  trimesters,
  yearLabel,
  loading,
  onTrimesterChange,
}: PerformanceChartProps) {
  const index = trimester ? trimesters.findIndex((t) => t.id === trimester.id) : -1;
  const previous = index > 0 ? trimesters[index - 1] : null;
  const next = index >= 0 && index < trimesters.length - 1 ? trimesters[index + 1] : null;
  const hasData = data.some((point) => point.average !== null || point.students > 0);

  const subtitle = trimester
    ? `${trimester.numero}.º trimestre${trimester.status === "FECHADO" ? " (fechado)" : ""}${yearLabel ? ` · ${yearLabel}` : ""}`
    : yearLabel
      ? `Ano lectivo ${yearLabel} · sem trimestres`
      : "";

  return (
    <div className="flex flex-col gap-4">
      <section className="rounded-lg border bg-card px-4 pt-[22px] pb-6 sm:px-8">
        <div className="flex items-center justify-between gap-4">
          <div className="flex min-w-0 flex-col gap-0.5">
            <h2 className="font-sans text-sm font-semibold">
              Estatística de Desempenho por turma
            </h2>
            {subtitle && <p className="text-xs text-muted-foreground">{subtitle}</p>}
          </div>
          <div className="flex items-center gap-[22px]">
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label={previous ? `${previous.numero}.º trimestre` : "Trimestre anterior"}
                disabled={!previous}
                onClick={() => previous && onTrimesterChange(previous.id)}
                className="disabled:opacity-30"
              >
                <Image
                  src="/icons/arrow-right.svg"
                  alt=""
                  width={18}
                  height={18}
                  className="rotate-180"
                />
              </button>
              <button
                type="button"
                aria-label={next ? `${next.numero}.º trimestre` : "Trimestre seguinte"}
                disabled={!next}
                onClick={() => next && onTrimesterChange(next.id)}
                className="disabled:opacity-30"
              >
                <Image src="/icons/arrow-right.svg" alt="" width={18} height={18} />
              </button>
            </div>
            <span
              title={`Barras: média do trimestre por turma (0–20). Linha: percentagem de alunos aprovados (média ≥ ${passValue}). Calculado a partir das notas obrigatórias lançadas.`}
              className="cursor-help"
            >
              <Image src="/icons/info.svg" alt="Mais informação" width={18} height={18} />
            </span>
          </div>
        </div>

        {hasData ? (
          <ChartContainer
            config={chartConfig}
            className="mt-10 h-[293px] w-full"
            aria-busy={loading}
          >
            <ComposedChart data={data} margin={{ top: 0, right: 0, left: 0, bottom: 0 }}>
              <CartesianGrid stroke="var(--border)" vertical={false} />
              <XAxis
                dataKey="turma"
                tickLine={false}
                axisLine={false}
                tickMargin={8}
                interval={0}
                height={40}
                tick={TurmaTick}
              />
              <YAxis
                yAxisId="average"
                domain={[0, 20]}
                ticks={[0, 5, 10, 15, 20]}
                tickLine={false}
                axisLine={false}
                width={32}
                tick={{ fill: "var(--muted-foreground)", fontSize: 12 }}
              />
              <YAxis
                yAxisId="rate"
                orientation="right"
                domain={[0, 100]}
                ticks={[0, 25, 50, 75, 100]}
                tickFormatter={(value: number) => `${value}%`}
                tickLine={false}
                axisLine={false}
                width={44}
                tick={{ fill: "var(--muted-foreground)", fontSize: 12 }}
              />
              <ReferenceLine
                yAxisId="average"
                y={passValue}
                stroke="var(--pending)"
                strokeDasharray="4 4"
              />
              <ChartTooltip
                cursor={false}
                content={
                  <ChartTooltipContent
                    labelFormatter={(label, payload) => {
                      const point = payload?.[0]?.payload as PerformancePoint | undefined;
                      return point
                        ? `${label} · ${point.course} · ${point.students} alunos`
                        : String(label);
                    }}
                  />
                }
              />
              <Bar
                yAxisId="average"
                dataKey="average"
                fill="var(--color-average)"
                maxBarSize={64}
                radius={[4, 4, 0, 0]}
                isAnimationActive={false}
              />
              <Line
                yAxisId="rate"
                dataKey="approvalRate"
                isAnimationActive={false}
                type="linear"
                stroke="var(--color-approvalRate)"
                strokeWidth={1.5}
                dot={{ r: 2, fill: "var(--foreground)", stroke: "none" }}
                activeDot={{ r: 4 }}
              />
            </ComposedChart>
          </ChartContainer>
        ) : (
          <div className="mt-10 flex h-[293px] items-center justify-center rounded-md border border-dashed text-center text-[13px] text-muted-foreground">
            {loading
              ? "A carregar desempenho…"
              : trimester
                ? "Ainda não há notas lançadas neste trimestre."
                : "Crie um trimestre para ver o desempenho por turma."}
          </div>
        )}
      </section>

      <div className="flex flex-wrap items-center gap-4 text-xs font-medium">
        <span className="flex items-center gap-2">
          <span className="size-3 rounded-[3px] bg-leaf" />
          Média (0–20)
        </span>
        <span className="flex items-center gap-2">
          <span className="flex h-3 w-6 items-center px-0.5">
            <span className="h-0.5 flex-1 rounded-[1px] bg-primary" />
          </span>
          Taxa de aprovação
        </span>
        <span className="flex items-center gap-2">
          <span className="w-6 border-t-2 border-dashed border-pending" />
          Nota mínima ({passValue})
        </span>
      </div>
    </div>
  );
}
