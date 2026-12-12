"use client";

import { PromotionDecisionsManager } from "@/components/shared/assessments/promotion-decisions-manager";
import { StudentResults } from "@/components/shared/assessments/student-results";
import { PageTabs } from "@/components/shared/page-tabs";

import { ClassReport } from "./class-report";

/** Pauta da turma, resultados por aluno e decisões de promoção, tudo da API. */
export function ReportsTabs() {
  return (
    <PageTabs
      label="Pautas"
      tabs={[
        {
          key: "pauta",
          label: "Pauta trimestral",
          render: () => <ClassReport />,
        },
        {
          key: "resultados",
          label: "Resultados por aluno",
          render: () => <StudentResults canDecide />,
        },
        {
          key: "decisoes",
          label: "Decisões de promoção",
          render: () => <PromotionDecisionsManager />,
        },
      ]}
    />
  );
}
