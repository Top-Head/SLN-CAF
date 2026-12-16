"use client";

import { useSearchParams } from "next/navigation";

import { PageTabs } from "@/components/shared/page-tabs";

import { CurriculumManager, TurmaDisciplinasManager } from "./flow-managers";
import {
  CoursesManager,
  SchoolClassesManager,
  SchoolYearsManager,
} from "./structure-managers";
import { TurmaStudentsManager } from "./turma-students-manager";
import { TurmasList } from "./turmas-list";

const TABS = [
  { key: "turmas", label: "Turmas", render: () => <TurmasList /> },
  { key: "matriculas", label: "Alunos por turma", render: () => <TurmaStudentsManager /> },
  { key: "disciplinas", label: "Atribuir disciplinas", render: () => <TurmaDisciplinasManager /> },
  { key: "plano", label: "Plano curricular", render: () => <CurriculumManager /> },
  { key: "cursos", label: "Cursos", render: () => <CoursesManager /> },
  { key: "classes", label: "Classes", render: () => <SchoolClassesManager /> },
  { key: "anos", label: "Anos letivos", render: () => <SchoolYearsManager /> },
];

export function AcademicStructure() {
  const tab = useSearchParams().get("tab") ?? undefined;
  return (
    <div className="flex flex-col gap-6">
      <PageTabs
        key={tab}
        label="Áreas de gestão académica"
        tabs={TABS}
        defaultTab={TABS.some((t) => t.key === tab) ? tab : "turmas"}
      />
    </div>
  );
}
