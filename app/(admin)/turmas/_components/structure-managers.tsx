"use client";

import { CalendarRange, GraduationCap, Layers } from "lucide-react";

import {
  ResourceManager,
  type ResourceFilter,
} from "@/components/shared/resource/resource-manager";
import { useAllTrimesters } from "@/hooks/assessments/use-trimesters";
import { useAllCurriculumSubjects } from "@/hooks/academic/use-curriculum-subjects";
import { useAllTurmas } from "@/hooks/academic/use-turmas";
import {
  getCourseById,
  type Course,
} from "@/services/courses";
import {
  getSchoolClassById,
  type SchoolClass,
} from "@/services/school-classes";
import {
  getSchoolYearById,
  type SchoolYear,
} from "@/services/school-years";
import { coursesStore } from "@/stores/use-courses.store";
import { schoolClassesStore } from "@/stores/use-school-classes.store";
import { schoolYearsStore } from "@/stores/use-school-years.store";
import { compareText } from "@/lib/utils/compare-text";

export const schoolClassLabel = (c: Pick<SchoolClass, "numero">) =>
  `${c.numero}.ª classe`;

export const schoolYearLabel = (y: Pick<SchoolYear, "ano_inicio" | "ano_fim">) =>
  `${y.ano_inicio}/${y.ano_fim}`;

export function CoursesManager() {
  const curriculum = useAllCurriculumSubjects();
  const turmas = useAllTurmas();
  const filters: ResourceFilter<Course>[] = [
    {
      key: "plano",
      label: "Plano curricular",
      allLabel: "Com e sem plano curricular",
      options: [
        { value: "with", label: "Com plano curricular" },
        { value: "without", label: "Sem plano curricular" },
      ],
      match: (item, value) => curriculum.items.some((c) => c.course === item.id) === (value === "with"),
    },
    {
      key: "turmas",
      label: "Turmas",
      allLabel: "Com e sem turmas",
      options: [
        { value: "with", label: "Com turmas" },
        { value: "without", label: "Sem turmas" },
      ],
      match: (item, value) => turmas.items.some((t) => t.course === item.id) === (value === "with"),
    },
  ];
  return (
    <ResourceManager<Course>
      filters={filters}
      title="Lista de cursos"
      noun="cursos"
      addLabel="Novo curso"
      icon={GraduationCap}
      searchPlaceholder="Pesquise por curso aqui!"
      emptyMessage="Ainda não existem cursos cadastrados."
      store={coursesStore}
      columns={[
        {
          label: "Curso",
          render: (course) => <span className="font-medium">{course.nome}</span>,
        },
      ]}
      getLabel={(course) => course.nome}
      searchText={(course) => [course.nome]}
      compare={(a, b) => compareText(a.nome, b.nome, "pt")}
      dialog={{
        titles: {
          create: "Novo curso",
          edit: "Editar curso",
          view: "Dados do curso",
        },
        descriptions: {
          create: "Indique o nome do novo curso.",
          edit: "Atualize o nome do curso.",
          view: "Consulte o curso registado.",
        },
        submitLabel: "Cadastrar curso",
        fields: [
          {
            name: "nome",
            label: "Nome do curso",
            icon: GraduationCap,
            maxLength: 100,
            required: true,
            wide: true,
            placeholder: "Ex.: Informática",
          },
        ],
        emptyValues: { nome: "" },
        toValues: (course) => ({ nome: course.nome }),
      }}
      messages={{
        created: (values) => `Curso "${values.nome}" criado com sucesso.`,
        updated: (_, values) => `Curso "${values.nome}" atualizado.`,
        deleted: (course) => `Curso "${course.nome}" eliminado.`,
      }}
      fetchOne={getCourseById}
      onCreate={(values) => coursesStore.create({ nome: values.nome })}
      onUpdate={(course, values) =>
        coursesStore.update(course.id, { nome: values.nome })
      }
      onDelete={(course) => coursesStore.remove(course.id)}
    />
  );
}

function parseClassNumber(value: string) {
  const numero = Number(value);
  return Number.isInteger(numero) && numero >= 1 && numero <= 13
    ? numero
    : null;
}

export function SchoolClassesManager() {
  const filters: ResourceFilter<SchoolClass>[] = [
    {
      key: "notas",
      label: "Notas",
      allLabel: "Todas as classes",
      options: [
        { value: "grades", label: "Com lançamento de notas" },
        { value: "initiation", label: "Iniciação (sem notas)" },
      ],
      match: (c, value) => Boolean(c.is_initiation) === (value === "initiation"),
    },
    {
      key: "escala",
      label: "Escala",
      allLabel: "Todas as escalas",
      options: [
        { value: "10", label: "0 a 10 valores" },
        { value: "20", label: "0 a 20 valores" },
      ],
      match: (c, value) => (c.numero <= 6 ? "10" : "20") === value,
    },
  ];
  return (
    <ResourceManager<SchoolClass>
      filters={filters}
      title="Lista de classes"
      noun="classes"
      addLabel="Nova classe"
      icon={Layers}
      searchPlaceholder="Pesquise por classe, ex.: 10"
      emptyMessage="Ainda não existem classes cadastradas."
      store={schoolClassesStore}
      columns={[
        {
          label: "Classe",
          render: (c) => (
            <span className="font-medium">{schoolClassLabel(c)}</span>
          ),
        },
        {
          label: "Escala",
          className: "w-[140px]",
          render: (c) => (c.numero <= 6 ? "0 a 10 valores" : "0 a 20 valores"),
        },
        {
          label: "Notas",
          className: "w-[160px]",
          render: (c) =>
            c.is_initiation ? (
              <span className="text-xs text-attention">Iniciação · sem notas</span>
            ) : (
              <span className="text-xs text-positive">Com lançamento</span>
            ),
        },
      ]}
      getLabel={schoolClassLabel}
      searchText={(c) => [String(c.numero), schoolClassLabel(c)]}
      compare={(a, b) => a.numero - b.numero}
      dialog={{
        titles: {
          create: "Nova classe",
          edit: "Editar classe",
          view: "Dados da classe",
        },
        descriptions: {
          create: "Indique o número da classe (1 a 13). O número escolhe a escala e a regra de avaliação.",
          edit: "Atualize o número da classe ou se é de iniciação.",
          view: "Consulte a classe registada.",
        },
        submitLabel: "Cadastrar classe",
        fields: [
          {
            name: "numero",
            label: "Número da classe",
            type: "number",
            icon: Layers,
            min: 1,
            max: 13,
            required: true,
            wide: true,
            placeholder: "Ex.: 10",
          },
          {
            name: "is_initiation",
            label: "Classe de iniciação",
            type: "select",
            icon: Layers,
            required: true,
            wide: true,
            options: [
              { value: "false", label: "Não · usa o lançamento de notas" },
              { value: "true", label: "Sim · iniciação, sem notas" },
            ],
          },
        ],
        emptyValues: { numero: "", is_initiation: "false" },
        toValues: (c) => ({
          numero: String(c.numero),
          is_initiation: c.is_initiation ? "true" : "false",
        }),
        validate: (values) =>
          parseClassNumber(values.numero) === null
            ? "O número da classe deve ser um inteiro entre 1 e 13."
            : null,
      }}
      messages={{
        created: (values) => `${values.numero}.ª classe criada com sucesso.`,
        updated: (_, values) => `${values.numero}.ª classe atualizada.`,
        deleted: (c) => `${schoolClassLabel(c)} eliminada.`,
      }}
      fetchOne={getSchoolClassById}
      onCreate={(values) =>
        schoolClassesStore.create(
          {
            numero: parseClassNumber(values.numero)!,
            is_initiation: values.is_initiation === "true",
          },
        )
      }
      onUpdate={(c, values) =>
        schoolClassesStore.update(
          c.id,
          {
            numero: parseClassNumber(values.numero)!,
            is_initiation: values.is_initiation === "true",
          },
        )
      }
      onDelete={(c) => schoolClassesStore.remove(c.id)}
    />
  );
}

function parseYear(value: string) {
  const year = Number(value);
  return Number.isInteger(year) && year >= 2000 && year <= 2100 ? year : null;
}

export function SchoolYearsManager() {
  const trimesters = useAllTrimesters();
  const turmas = useAllTurmas();
  const filters: ResourceFilter<SchoolYear>[] = [
    {
      key: "aberto",
      label: "Trimestre",
      allLabel: "Com e sem trimestre aberto",
      options: [
        { value: "with", label: "Com trimestre aberto" },
        { value: "without", label: "Sem trimestre aberto" },
      ],
      match: (item, value) => trimesters.items.some((t) => t.school_year === item.id && t.status !== "FECHADO") === (value === "with"),
    },
    {
      key: "turmas",
      label: "Turmas",
      allLabel: "Com e sem turmas",
      options: [
        { value: "with", label: "Com turmas" },
        { value: "without", label: "Sem turmas" },
      ],
      match: (item, value) => turmas.items.some((t) => t.school_year === item.id) === (value === "with"),
    },
  ];
  return (
    <ResourceManager<SchoolYear>
      filters={filters}
      title="Lista de anos letivos"
      noun="anos letivos"
      addLabel="Novo ano letivo"
      icon={CalendarRange}
      searchPlaceholder="Pesquise por ano, ex.: 2026"
      emptyMessage="Ainda não existem anos letivos cadastrados."
      store={schoolYearsStore}
      columns={[
        {
          label: "Ano letivo",
          render: (y) => <span className="font-medium">{schoolYearLabel(y)}</span>,
        },
        {
          label: "Início",
          className: "w-[140px]",
          render: (y) => y.ano_inicio,
        },
        {
          label: "Fim",
          className: "w-[140px]",
          render: (y) => y.ano_fim,
        },
      ]}
      getLabel={schoolYearLabel}
      searchText={(y) => [schoolYearLabel(y)]}
      compare={(a, b) => b.ano_inicio - a.ano_inicio}
      dialog={{
        titles: {
          create: "Novo ano letivo",
          edit: "Editar ano letivo",
          view: "Dados do ano letivo",
        },
        descriptions: {
          create: "Indique o ano de início e de fim do ano letivo (ex.: 2026 e 2027). O ano letivo é a raiz das turmas, matrículas e trimestres.",
          edit: "",
          view: "Consulte o ano letivo registado.",
        },
        submitLabel: "Cadastrar ano letivo",
        fields: [
          {
            name: "ano_inicio",
            label: "Ano de início",
            type: "number",
            icon: CalendarRange,
            min: 2000,
            max: 2100,
            required: true,
            placeholder: "Ex.: 2026",
          },
          {
            name: "ano_fim",
            label: "Ano de fim",
            type: "number",
            icon: CalendarRange,
            min: 2000,
            max: 2100,
            required: true,
            placeholder: "Ex.: 2027",
          },
        ],
        emptyValues: { ano_inicio: "", ano_fim: "" },
        toValues: (y) => ({
          ano_inicio: String(y.ano_inicio),
          ano_fim: String(y.ano_fim),
        }),
        validate: (values) => {
          const inicio = parseYear(values.ano_inicio);
          const fim = parseYear(values.ano_fim);
          if (inicio === null || fim === null) {
            return "Indique anos válidos entre 2000 e 2100.";
          }
          if (fim !== inicio + 1) {
            return `O ano de fim deve ser ${inicio + 1} (ano de início + 1).`;
          }
          return null;
        },
      }}
      messages={{
        created: (values) =>
          `Ano letivo ${values.ano_inicio}/${values.ano_fim} criado com sucesso.`,
      }}
      fetchOne={getSchoolYearById}
      onCreate={(values) =>
        schoolYearsStore.create(
          {
            ano_inicio: parseYear(values.ano_inicio)!,
            ano_fim: parseYear(values.ano_fim)!,
          },
        )
      }
    />
  );
}
