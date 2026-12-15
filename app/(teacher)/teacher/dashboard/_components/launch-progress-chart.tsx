"use client";

import { TrendingUp } from "lucide-react";
import {
  Label,
  PolarAngleAxis,
  PolarRadiusAxis,
  RadialBar,
  RadialBarChart,
} from "recharts";

import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";

const chartConfig = {
  lancadas: { label: "Lançadas", color: "var(--chart-1)" },
  emFalta: {
    label: "Em falta",
    color: "color-mix(in srgb, var(--chart-1) 30%, white)",
  },
} satisfies ChartConfig;

type LaunchProgressChartProps = {
  /** Notas lançadas (MAC, PP e PT) em todas as mini-pautas do professor. */
  launched: number;
  /** Notas esperadas no trimestre. */
  expected: number;
  /** Ex.: "1.º trimestre". */
  trimester: string;
  reports: number;
  loading?: boolean;
};

/** Meio círculo empilhado: notas lançadas e em falta no trimestre aberto. */
export function LaunchProgressChart({
  launched,
  expected,
  trimester,
  reports,
  loading = false,
}: LaunchProgressChartProps) {
  const missing = Math.max(0, expected - launched);
  const percent = expected > 0 ? Math.round((launched / expected) * 100) : 0;
  // Sem notas esperadas, mostra o arco vazio (sem tooltip) em vez de nada.
  const empty = expected === 0;
  const data = [{ lancadas: launched, emFalta: empty ? 1 : missing }];

  return (
    <section className="w-full rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
      <div>
        <h3 className="text-sm font-bold text-gray-900">
          Progresso do lançamento
        </h3>
        <p className="mt-0.5 text-xs text-gray-400">
          {trimester} · {reports} {reports === 1 ? "mini-pauta" : "mini-pautas"}
        </p>
      </div>

      {/* Só a metade de cima do quadrado: a caixa tem metade da altura e corta o resto. */}
      <div className="mx-auto mt-4 aspect-[2/1] w-full max-w-[250px] overflow-hidden">
        <ChartContainer config={chartConfig} className="aspect-square w-full">
          <RadialBarChart
            data={data}
            startAngle={180}
            endAngle={0}
            innerRadius="72%"
            outerRadius="100%"
          >
            {!empty && (
              <ChartTooltip
                cursor={false}
                content={<ChartTooltipContent hideLabel />}
              />
            )}
            {/* Escala = total empilhado (o recharts 3 não a calcula sozinho). */}
            <PolarAngleAxis
              type="number"
              domain={[0, launched + data[0].emFalta]}
              tick={false}
              axisLine={false}
            />
            <PolarRadiusAxis tick={false} tickLine={false} axisLine={false}>
              <Label
                content={({ viewBox }) => {
                  if (!viewBox || !("cx" in viewBox) || !("cy" in viewBox))
                    return null;
                  return (
                    <text x={viewBox.cx} y={viewBox.cy} textAnchor="middle">
                      <tspan
                        x={viewBox.cx}
                        y={(viewBox.cy ?? 0) - 22}
                        className="fill-foreground text-2xl font-bold"
                      >
                        {loading ? "…" : expected.toLocaleString("pt-PT")}
                      </tspan>
                      <tspan
                        x={viewBox.cx}
                        y={(viewBox.cy ?? 0) - 4}
                        className="fill-muted-foreground text-xs"
                      >
                        Notas do trimestre
                      </tspan>
                    </text>
                  );
                }}
              />
            </PolarRadiusAxis>
            <RadialBar
              dataKey="lancadas"
              stackId="a"
              cornerRadius={5}
              fill="var(--color-lancadas)"
              className="stroke-transparent stroke-2"
            />
            <RadialBar
              dataKey="emFalta"
              stackId="a"
              cornerRadius={5}
              fill="var(--color-emFalta)"
              className="stroke-transparent stroke-2"
            />
          </RadialBarChart>
        </ChartContainer>
      </div>

      <div className="mt-3 flex flex-col items-center gap-1 text-center text-xs">
        <p className="flex items-center gap-1.5 font-semibold text-gray-900">
          {empty ? "Sem notas por lançar" : `${percent}% das notas lançadas`}
          {!empty && (
            <TrendingUp className="size-3.5 text-primary" aria-hidden />
          )}
        </p>
        <p className="text-gray-400">
          {empty
            ? "Aparece quando tiver mini-pautas com alunos."
            : `${launched.toLocaleString("pt-PT")} lançadas · ${missing.toLocaleString("pt-PT")} em falta`}
        </p>
      </div>
    </section>
  );
}
