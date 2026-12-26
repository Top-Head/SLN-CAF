"use client";

import { BookOpen, Download } from "lucide-react";
import { useState } from "react";

import { FilterSelect } from "@/components/shared/filter-select";
import { ApprovalDonut } from "@/components/shared/statistics/approval-donut";
import { PerformanceTable } from "@/components/shared/statistics/performance-table";
import { SubjectAverageChart } from "@/components/shared/statistics/subject-average-chart";
import { SummaryCards } from "@/components/shared/summary-cards";
import { formatGrade } from "@/lib/utils/format-grade";

import { classSubjects, toNumber } from "./class-data";
import { DirectionScope } from "./direction-scope";

const ALL = "";

export function ClassStatistics() {
  const [subject, setSubject] = useState(ALL);

  return (
    <DirectionScope title="Estatística da turma">
      {(pauta) => {
        const size = pauta.students.length;
        const passing = Number(pauta.scale.passing);
        const graded = classSubjects(pauta).filter(
          (s): s is typeof s & { average: number } => s.average !== null,
        );
        const subjects = subject === ALL ? graded : graded.filter((s) => s.id === subject);
        const positives = graded.reduce((sum, s) => sum + s.passed, 0);
        const negatives = graded.reduce((sum, s) => sum + s.failed, 0);
        const { aprovados, reprovados, recurso, pendentes } = pauta.summary;

        return (
          <>
            <SummaryCards
              className="gap-[30px]"
              stats={[
                { label: "Estudantes", value: size, icon: "/images/teacher-avatar.png", avatar: true },
                {
                  label: "Média da turma",
                  value: formatGrade(toNumber(pauta.summary.media_turma)),
                  icon: "/icons/evaluations.svg",
                  tone: "positive",
                },
                {
                  label: "Notas positivas",
                  value: positives,
                  icon: "/icons/thumbs-up.svg",
                  tone: "positive",
                  iconSize: 24,
                },
                {
                  label: "Notas negativas",
                  value: negatives,
                  icon: "/icons/thumbs-down.svg",
                  iconSize: 24,
                },
              ]}
            />

            <div className="flex flex-wrap items-center justify-end gap-3 print:hidden">
              <FilterSelect
                label="Disciplina"
                icon={BookOpen}
                value={subjects.length === 0 && subject !== ALL ? ALL : subject}
                options={[
                  { value: ALL, label: "Todas as disciplinas" },
                  ...graded.map((s) => ({ value: s.id, label: s.name })),
                ]}
                onChange={setSubject}
              />
              <button
                data-tour="direcao-relatorio"
                type="button"
                onClick={() => window.print()}
                className="flex h-10 items-center gap-2 rounded-md bg-primary px-4 text-[13px] font-medium text-primary-foreground transition-colors hover:bg-primary/90"
              >
                <Download className="size-4" />
                Exportar relatório
              </button>
            </div>

            {graded.length === 0 ? (
              <p className="rounded-lg border bg-card px-6 py-12 text-center text-sm text-muted-foreground">
                Ainda não há médias lançadas neste trimestre.
              </p>
            ) : (
              <>
                <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1.9fr)_minmax(0,1fr)]">
                  <SubjectAverageChart
                    data={subjects.map(({ name, average }) => ({ subject: name, average }))}
                    passValue={passing}
                  />
                  <ApprovalDonut
                    approval={{ passed: aprovados, failed: reprovados, other: recurso + pendentes }}
                    subtitle={`Situação no trimestre dos ${size} estudantes da turma`}
                    otherLabel="Recurso ou pendentes"
                  />
                </div>

                <PerformanceTable
                  title="Desempenho por disciplina"
                  description={`Média, positivas e negativas de cada disciplina no ${pauta.trimester.numero}.º trimestre`}
                  rows={subjects.map((s) => ({
                    name: s.name,
                    detail: s.teacher ? `Prof. ${s.teacher}` : "Sem professor atribuído",
                    students: s.passed + s.failed,
                    average: s.average,
                    passed: s.passed,
                    failed: s.failed,
                  }))}
                  labels={{
                    name: "Disciplina",
                    average: "Média",
                    passed: "Positivas",
                    failed: "Negativas",
                    rate: "Taxa de positivas",
                  }}
                  link={{ href: "/teacher/pauta-da-turma", label: "Ver pauta da turma" }}
                  thresholds={{ good: 50, warning: 40 }}
                />
              </>
            )}
          </>
        );
      }}
    </DirectionScope>
  );
}
