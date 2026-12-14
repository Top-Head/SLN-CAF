"use client";

import { useSearchParams } from "next/navigation";

import { ExamsManager } from "@/components/shared/assessments/exams-manager";
import { GradesManager } from "@/components/shared/assessments/grades-manager";
import { PageTabs } from "@/components/shared/page-tabs";

import { TeacherGradeSheet } from "./teacher-grade-sheet";

/** Folha por turma, notas e exames lançados. A mini-pauta tem página própria (menu Mini-pautas). */
export function TeacherGradesTabs() {
  const turmaDisciplina = useSearchParams().get("turmaDisciplina") ?? undefined;

  return (
    <PageTabs
      label="Lançamento de notas"
      tabs={[
        {
          key: "folha",
          label: "Lançar por turma",
          render: () => <TeacherGradeSheet initialTurmaDisciplina={turmaDisciplina} />,
        },
        { key: "notas", label: "Notas lançadas", render: () => <GradesManager /> },
        { key: "exames", label: "Exames", render: () => <ExamsManager /> },
      ]}
    />
  );
}
