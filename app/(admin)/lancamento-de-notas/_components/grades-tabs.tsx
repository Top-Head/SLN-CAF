"use client";

import { ExamsManager } from "@/components/shared/assessments/exams-manager";
import { GradesManager } from "@/components/shared/assessments/grades-manager";
import { PageTabs } from "@/components/shared/page-tabs";

import { AdminGradeSheet } from "./admin-grade-sheet";

/** Folha de lançamento por turma-disciplina, notas lançadas e exames, tudo da API. */
export function GradesTabs() {
  return (
    <PageTabs
      label="Lançamento de notas"
      tabs={[
        { key: "folha", label: "Folha de lançamento", render: () => <AdminGradeSheet /> },
        { key: "notas", label: "Notas lançadas", render: () => <GradesManager /> },
        { key: "exames", label: "Exames", render: () => <ExamsManager /> },
      ]}
    />
  );
}
