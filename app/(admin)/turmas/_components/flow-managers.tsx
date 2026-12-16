"use client";

import { BookOpen, GraduationCap, Layers, ListChecks, School, UserRound } from "lucide-react";
import { useRef } from "react";

import {
  ResourceManager,
  type ResourceFilter,
} from "@/components/shared/resource/resource-manager";
import { useAllCourses } from "@/hooks/academic/use-courses";
import { useAllCurriculumSubjects } from "@/hooks/academic/use-curriculum-subjects";
import { useAllSchoolClasses } from "@/hooks/academic/use-school-classes";
import { useAllSchoolYears } from "@/hooks/academic/use-school-years";
import { useAllSubjects } from "@/hooks/academic/use-subjects";
import { useAllTurmas } from "@/hooks/academic/use-turmas";
import { useTeacherOptions } from "@/hooks/teachers/use-teacher-options";
import {
  getCurriculumSubjectById,
  type CurriculumSubject,
} from "@/services/curriculum-subjects";
import {
  getTurmaDisciplinaById,
  type TurmaDisciplina,
} from "@/services/turma-disciplinas";
import type { Turma } from "@/services/turmas";
import { curriculumSubjectsStore } from "@/stores/use-curriculum-subjects.store";
import { turmaDisciplinasStore } from "@/stores/use-turma-disciplinas.store";

import { splitValues } from "@/components/shared/resource/multi-select-field";
import type { FormValues } from "@/components/shared/resource/resource-form-dialog";

import { compareText } from "@/lib/utils/compare-text";
import { compareTurmas, turmaLabel } from "@/lib/utils/turma-label";

export const turmaOptionLabel = (t: Turma) => turmaLabel(t);

const byLabel = (a: { label: string }, b: { label: string }) =>
  compareText(a.label, b.label, "pt", { numeric: true });

function useTurmaOptions() {
  const turmas = useAllTurmas();
  const classes = useAllSchoolClasses();
  const classNumber = (t: Turma) => classes.items.find((c) => c.id === t.school_class)?.numero;
  return {
    turmas: turmas.items,
    loading: turmas.status === "loading",
    options: [...turmas.items]
      .sort(compareTurmas)
      .map((t) => ({ value: t.id, label: turmaLabel(t, { classNumber: classNumber(t) }) })),
  };
}

function useFilterOptions() {
  const years = useAllSchoolYears();
  const classes = useAllSchoolClasses();
  const courses = useAllCourses();
  const subjects = useAllSubjects();
  const { turmas, options: turmaOptions } = useTurmaOptions();
  return {
    turmas,
    turmaOptions,
    yearOptions: [...years.items]
      .sort((a, b) => b.ano_inicio - a.ano_inicio)
      .map((y) => ({ value: y.id, label: `${y.ano_inicio}/${y.ano_fim}` })),
    classOptions: [...classes.items]
      .sort((a, b) => a.numero - b.numero)
      .map((c) => ({ value: c.id, label: `${c.numero}.ª classe` })),
    courseOptions: courses.items.map((c) => ({ value: c.id, label: c.nome })).sort(byLabel),
    subjectOptions: subjects.items.map((s) => ({ value: s.id, label: s.nome })).sort(byLabel),
  };
}

export function TurmaDisciplinasManager() {
  const { turmas, options: turmaOptions, loading: turmasLoading } = useTurmaOptions();
  const subjects = useAllSubjects();
  const teachers = useTeacherOptions();
  const curriculum = useAllCurriculumSubjects();
  const filterOptions = useFilterOptions();

  const subjectOptions = subjects.items.map((s) => ({ value: s.id, label: s.nome })).sort(byLabel);
  const teacherOptions = teachers.items.map((t) => ({ value: t.id, label: t.nome })).sort(byLabel);
  const turmaOf = (id: string) => turmas.find((t) => t.id === id);
  const assignmentFilters: ResourceFilter<TurmaDisciplina>[] = [
    {
      key: "school_year",
      label: "Ano letivo",
      allLabel: "Todos os anos",
      options: filterOptions.yearOptions,
      match: (td, value) => td.school_year === value,
    },
    {
      key: "school_class",
      label: "Classe",
      allLabel: "Todas as classes",
      options: filterOptions.classOptions,
      match: (td, value) => td.school_class === value,
    },
    {
      key: "turma",
      label: "Turma",
      allLabel: "Todas as turmas",
      options: turmaOptions,
      match: (td, value) => td.turma === value,
    },
    {
      key: "subject",
      label: "Disciplina",
      allLabel: "Todas as disciplinas",
      options: subjectOptions,
      match: (td, value) => td.subject === value,
    },
    {
      key: "teacher",
      label: "Professor",
      allLabel: "Todos os professores",
      options: teacherOptions,
      match: (td, value) => td.teacher === value,
    },
  ];

  function payloadOf(values: Record<string, string>) {
    const turma = turmaOf(values.turma);
    if (!turma) throw new Error("Turma não encontrada.");
    return {
      turma: turma.id,
      course: turma.course,
      school_class: turma.school_class,
      school_year: turma.school_year,
      subject: values.subject,
      teacher: values.teacher,
    };
  }

  return (
    <ResourceManager<TurmaDisciplina>
      title="Disciplinas atribuídas às turmas"
      noun="atribuições"
      addLabel="Atribuir disciplina"
      icon={BookOpen}
      searchPlaceholder="Pesquise por turma, disciplina ou professor"
      emptyMessage="Ainda não há disciplinas atribuídas às turmas. Sem isto os professores não podem lançar notas."
      store={turmaDisciplinasStore}
      filters={assignmentFilters}
      columns={[
        { label: "Turma", className: "w-[120px]", render: (td) => <span className="font-medium">{td.turma_nome}</span> },
        { label: "Disciplina", render: (td) => td.subject_nome },
        { label: "Professor", render: (td) => td.teacher_nome || "—" },
        { label: "Classe", className: "w-[90px]", render: (td) => `${td.school_class_numero}.ª` },
        { label: "Ano letivo", className: "w-[110px]", render: (td) => td.school_year_label },
      ]}
      getLabel={(td) => `${td.subject_nome} da turma ${td.turma_nome}`}
      searchText={(td) => [td.turma_nome, td.subject_nome, td.teacher_nome, td.course_nome]}
      compare={(a, b) =>
        compareText(a.turma_nome, b.turma_nome, "pt", { numeric: true }) ||
        compareText(a.subject_nome, b.subject_nome, "pt")
      }
      dialog={{
        titles: {
          create: "Atribuir disciplina à turma",
          edit: "Editar disciplina da turma",
          view: "Disciplina da turma",
        },
        descriptions: {
          create: "Escolha a turma, a disciplina e o professor que a lecciona. A disciplina deve fazer parte do plano curricular do curso e classe da turma.",
          edit: "Mude o professor ou a disciplina.",
          view: "Consulte a atribuição.",
        },
        submitLabel: "Atribuir",
        fields: [
          {
            name: "turma",
            label: "Turma",
            type: "select",
            icon: School,
            required: true,
            wide: true,
            options: turmaOptions,
            optionsLoading: turmasLoading,
          },
          {
            name: "subject",
            label: "Disciplina",
            type: "select",
            icon: BookOpen,
            required: true,
            options: subjectOptions,
            optionsLoading: subjects.status === "loading",
          },
          {
            name: "teacher",
            label: "Professor",
            type: "select",
            icon: UserRound,
            required: true,
            options: teacherOptions,
            optionsLoading: teachers.status === "loading",
          },
        ],
        emptyValues: { turma: "", subject: "", teacher: "" },
        toValues: (td) => ({ turma: td.turma, subject: td.subject, teacher: td.teacher }),
        validate: (values) => {
          if (!values.turma || !values.subject || !values.teacher) {
            return "Selecione a turma, a disciplina e o professor.";
          }
          const turma = turmaOf(values.turma);
          const plan = curriculum.items.filter(
            (c) => turma && c.course === turma.course && c.school_class === turma.school_class,
          );
          if (plan.length > 0 && !plan.some((c) => c.subject === values.subject)) {
            return `Esta disciplina não está no plano curricular de ${turma?.course_nome} · ${turma?.school_class_nome}.ª classe.`;
          }
          return null;
        },
      }}
      messages={{
        created: () => "Disciplina atribuída à turma com sucesso.",
        updated: (td) => `Atribuição de ${td.subject_nome} na turma ${td.turma_nome} atualizada.`,
        deleted: (td) => `${td.subject_nome} retirada da turma ${td.turma_nome}.`,
      }}
      fetchOne={getTurmaDisciplinaById}
      onCreate={(values) => turmaDisciplinasStore.create(payloadOf(values))}
      onUpdate={(td, values) => turmaDisciplinasStore.update(td.id, payloadOf(values))}
      onDelete={(td) => turmaDisciplinasStore.remove(td.id)}
    />
  );
}

export function CurriculumManager() {
  const courses = useAllCourses();
  const classes = useAllSchoolClasses();
  const subjects = useAllSubjects();
  const plan = useAllCurriculumSubjects();
  const inPlan = (course: string, schoolClass: string) =>
    new Set(
      plan.items
        .filter((c) => c.course === course && c.school_class === schoolClass)
        .map((c) => c.subject),
    );
  const addedCount = useRef(0);
  const newSubjects = (values: FormValues) => {
    const existing = inPlan(values.course, values.school_class);
    return splitValues(values.subjects ?? "").filter((id) => !existing.has(id));
  };

  const courseOptions = courses.items.map((c) => ({ value: c.id, label: c.nome })).sort(byLabel);
  const classOptions = [...classes.items]
    .sort((a, b) => a.numero - b.numero)
    .map((c) => ({ value: c.id, label: `${c.numero}.ª classe` }));
  const subjectOptions = subjects.items.map((s) => ({ value: s.id, label: s.nome })).sort(byLabel);
  const curriculumFilters: ResourceFilter<CurriculumSubject>[] = [
    {
      key: "course",
      label: "Curso",
      allLabel: "Todos os cursos",
      options: courseOptions,
      match: (c, value) => c.course === value,
    },
    {
      key: "school_class",
      label: "Classe",
      allLabel: "Todas as classes",
      options: classOptions,
      match: (c, value) => c.school_class === value,
    },
    {
      key: "subject",
      label: "Disciplina",
      allLabel: "Todas as disciplinas",
      options: subjectOptions,
      match: (c, value) => c.subject === value,
    },
  ];

  return (
    <ResourceManager<CurriculumSubject>
      title="Plano curricular"
      noun="disciplinas no plano"
      addLabel="Adicionar ao plano"
      icon={ListChecks}
      searchPlaceholder="Pesquise por curso, classe ou disciplina"
      emptyMessage="Ainda não há plano curricular. Defina que disciplinas pertencem a cada curso e classe."
      store={curriculumSubjectsStore}
      filters={curriculumFilters}
      columns={[
        { label: "Curso", render: (c) => <span className="font-medium">{c.course_nome}</span> },
        { label: "Classe", className: "w-[100px]", render: (c) => `${c.school_class_numero}.ª` },
        { label: "Disciplina", render: (c) => c.subject_nome },
      ]}
      getLabel={(c) => `${c.subject_nome} (${c.course_nome}, ${c.school_class_numero}.ª)`}
      searchText={(c) => [c.course_nome, `${c.school_class_numero}.ª`, c.subject_nome]}
      compare={(a, b) =>
        compareText(a.course_nome, b.course_nome, "pt") ||
        a.school_class_numero - b.school_class_numero ||
        compareText(a.subject_nome, b.subject_nome, "pt")
      }
      dialog={{
        titles: {
          create: "Adicionar disciplinas ao plano",
          edit: "Editar plano curricular",
          view: "Plano curricular",
        },
        descriptions: {
          create: "Escolha o curso e a classe e marque as disciplinas — pode marcar várias de uma vez.",
          edit: "Altere o curso, a classe ou a disciplina.",
          view: "Consulte o registo do plano.",
        },
        submitLabel: "Adicionar",
        fields: [
          {
            name: "course",
            label: "Curso",
            type: "select",
            icon: GraduationCap,
            required: true,
            wide: true,
            options: courseOptions,
            optionsLoading: courses.status === "loading",
          },
          {
            name: "school_class",
            label: "Classe",
            type: "select",
            icon: Layers,
            required: true,
            options: classOptions,
            optionsLoading: classes.status === "loading",
          },
          {
            name: "subject",
            label: "Disciplina",
            type: "select",
            icon: BookOpen,
            modes: ["edit", "view"],
            options: subjectOptions,
            optionsLoading: subjects.status === "loading",
          },
          {
            name: "subjects",
            label: "Disciplinas",
            type: "multiselect",
            modes: ["create"],
            options: subjectOptions,
            optionsLoading: subjects.status === "loading",
            disabledOptions: (values) =>
              values.course && values.school_class
                ? Object.fromEntries(
                    [...inPlan(values.course, values.school_class)].map((id) => [id, "já no plano"]),
                  )
                : {},
          },
        ],
        emptyValues: { course: "", school_class: "", subject: "", subjects: "" },
        toValues: (c) => ({ course: c.course, school_class: c.school_class, subject: c.subject, subjects: "" }),
        validate: (values) => {
          if (!values.course || !values.school_class) return "Selecione o curso e a classe.";
          if (!values.subjects && !values.subject) return "Selecione pelo menos uma disciplina.";
          return null;
        },
      }}
      messages={{
        created: () => {
          const count = addedCount.current;
          return count === 1
            ? "Disciplina adicionada ao plano curricular."
            : `${count} disciplinas adicionadas ao plano curricular.`;
        },
        updated: (c) => `Plano de ${c.subject_nome} atualizado.`,
        deleted: (c) => `${c.subject_nome} retirada do plano de ${c.course_nome} (${c.school_class_numero}.ª).`,
      }}
      fetchOne={getCurriculumSubjectById}
      onCreate={async (values) => {
        const ids = newSubjects(values);
        addedCount.current = ids.length;
        if (ids.length === 0) throw new Error("As disciplinas escolhidas já estão no plano desta classe.");
        const failed: string[] = [];
        for (const subject of ids) {
          try {
            await curriculumSubjectsStore.create({
              course: values.course,
              school_class: values.school_class,
              subject,
            });
          } catch (cause) {
            const name = subjects.items.find((s) => s.id === subject)?.nome ?? subject;
            failed.push(`${name} (${cause instanceof Error ? cause.message : "erro"})`);
          }
        }
        if (failed.length > 0) {
          const added = ids.length - failed.length;
          throw new Error(
            `${added > 0 ? `${added} adicionadas. ` : ""}Não foi possível adicionar: ${failed.join("; ")}.`,
          );
        }
      }}
      onUpdate={(c, values) =>
        curriculumSubjectsStore.update(
          c.id,
          { course: values.course, school_class: values.school_class, subject: values.subject },
        )
      }
      onDelete={(c) => curriculumSubjectsStore.remove(c.id)}
    />
  );
}
