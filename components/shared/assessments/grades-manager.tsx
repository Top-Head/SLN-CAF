"use client";

import { BookOpen, CalendarDays, ClipboardList, Hash, UserRound } from "lucide-react";

import {
  ResourceManager,
  type ResourceFilter,
} from "@/components/shared/resource/resource-manager";
import { useResourceAll } from "@/hooks/resources/use-resource";
import { cn } from "@/lib/utils";
import {
  getGradeById,
  type Grade,
  type GradeComponent,
  type GradePayload,
} from "@/services/grades";
import { gradesStore } from "@/stores/use-grades.store";

import { idField, isUuid } from "./id-field";
import {
  COMPONENT_LABELS,
  formatDecimal,
  isDecimal,
  optionsOf,
  toDecimal,
} from "./labels";
import { useCanModify } from "./use-can-modify";
import { distinctOptions } from "./distinct-options";
import { useAssessmentOptions } from "./use-assessment-options";
import { compareText } from "@/lib/utils/compare-text";

const label = (g: Grade) => `${g.component ?? "MAC"} de ${g.student_nome}`;

export function GradeValue({
  value,
  passing,
}: {
  value?: string | null;
  passing?: number;
}) {
  const number = Number(value);
  const known = value !== null && value !== undefined && value !== "";
  return (
    <span
      className={cn(
        "rounded-sm px-1.5 py-0.5 font-medium",
        !known
          ? "text-muted-foreground"
          : number < (passing ?? 10)
            ? "bg-negative-soft text-negative"
            : "bg-positive-soft text-positive",
      )}
    >
      {formatDecimal(value)}
    </span>
  );
}

function toPayload(values: Record<string, string>): GradePayload {
  return {
    enrollment: values.enrollment.trim(),
    turma_disciplina: values.turma_disciplina.trim(),
    trimester: values.trimester,
    component: values.component as GradeComponent,
    value: toDecimal(values.value) ?? "",
  };
}

export function GradesManager() {
  const { enrollmentOptions, subjectOptions, trimesterOptions, loading } =
    useAssessmentOptions();
  const { items } = useResourceAll(gradesStore);
  const canModify = useCanModify();
  const filters: ResourceFilter<Grade>[] = [
    {
      key: "classe",
      label: "Classe",
      allLabel: "Todas as classes",
      options: distinctOptions(items, (g) => g.school_class_numero, (g) =>
        g.school_class_numero ? `${g.school_class_numero}.ª classe` : null,
      ),
      match: (g, value) => String(g.school_class_numero) === value,
    },
    {
      key: "turma",
      label: "Turma",
      allLabel: "Todas as turmas",
      options: distinctOptions(items, (g) => g.turma, (g) =>
        g.turma_nome
          ? g.school_class_numero ? `${g.school_class_numero}.ª · ${g.turma_nome}` : g.turma_nome
          : null,
      ),
      match: (g, value) => g.turma === value,
    },
    {
      key: "disciplina",
      label: "Disciplina",
      allLabel: "Todas as disciplinas",
      options: distinctOptions(items, (g) => g.subject_nome, (g) => g.subject_nome),
      match: (g, value) => g.subject_nome === value,
    },
    {
      key: "trimestre",
      label: "Trimestre",
      allLabel: "Todos os trimestres",
      options: distinctOptions(items, (g) => g.trimester_numero, (g) =>
        g.trimester_numero ? `${g.trimester_numero}.º trimestre` : null,
      ),
      match: (g, value) => String(g.trimester_numero) === value,
    },
    {
      key: "componente",
      label: "Componente",
      allLabel: "Todas as componentes",
      options: [
        { value: "MAC", label: "MAC" },
        { value: "PP", label: "PP" },
        { value: "PT", label: "PT" },
      ],
      match: (g, value) => (g.component ?? "MAC") === value,
    },
    {
      key: "resultado",
      label: "Resultado",
      allLabel: "Positivas e negativas",
      options: [
        { value: "positiva", label: "Positivas" },
        { value: "negativa", label: "Negativas" },
      ],
      match: (g, value) => {
        const passing = g.scale?.passing ?? (g.school_class_numero <= 6 ? 5 : 10);
        return (Number(g.value) >= passing) === (value === "positiva");
      },
    },
  ];

  return (
    <ResourceManager<Grade>
      filters={filters}
      title="Notas lançadas"
      noun="notas"
      addLabel="Lançar nota"
      icon={ClipboardList}
      searchPlaceholder="Pesquise por estudante, turma ou disciplina"
      emptyMessage="Ainda não existem notas lançadas."
      store={gradesStore}
      columns={[
        {
          label: "Estudante",
          render: (g) => <span className="font-medium">{g.student_nome}</span>,
        },
        {
          label: "Turma",
          className: "w-[130px]",
          render: (g) =>
            g.school_class_numero ? `${g.school_class_numero}.ª · ${g.turma_nome}` : g.turma_nome,
        },
        { label: "Disciplina", render: (g) => g.subject_nome },
        {
          label: "Trimestre",
          className: "w-[100px]",
          render: (g) => `${g.trimester_numero}.º`,
        },
        {
          label: "Componente",
          className: "w-[110px]",
          render: (g) => g.component ?? "MAC",
        },
        {
          label: "Nota",
          className: "w-[90px]",
          render: (g) => <GradeValue value={g.value} passing={g.scale?.passing} />,
        },
      ]}
      getLabel={label}
      searchText={(g) => [g.student_nome, g.turma_nome, g.subject_nome]}
      compare={(a, b) =>
        compareText(a.turma_nome, b.turma_nome, "pt", { numeric: true }) ||
        compareText(a.student_nome, b.student_nome, "pt") ||
        compareText(a.subject_nome, b.subject_nome, "pt") ||
        a.trimester_numero - b.trimester_numero
      }
      dialog={{
        titles: {
          create: "Lançar nota",
          edit: "Editar nota",
          view: "Dados da nota",
        },
        descriptions: {
          create: "Indique o estudante, a disciplina, o trimestre e a nota.",
          edit: "Corrija a nota lançada.",
          view: "Consulte a nota lançada.",
        },
        submitLabel: "Lançar nota",
        fields: [
          idField("enrollment", "Estudante (matrícula)", UserRound, enrollmentOptions, loading),
          idField("turma_disciplina", "Disciplina da turma", BookOpen, subjectOptions, loading),
          {
            name: "trimester",
            label: "Trimestre",
            type: "select",
            icon: CalendarDays,
            required: true,
            options: trimesterOptions,
            optionsLoading: loading && trimesterOptions.length === 0,
          },
          {
            name: "component",
            label: "Componente",
            type: "select",
            icon: ClipboardList,
            required: true,
            options: optionsOf(COMPONENT_LABELS),
          },
          {
            name: "value",
            label: "Nota",
            icon: Hash,
            required: true,
            maxLength: 5,
            placeholder: "Ex.: 14,5",
          },
        ],
        emptyValues: {
          enrollment: "",
          turma_disciplina: "",
          trimester: "",
          component: "MAC",
          value: "",
        },
        toValues: (g) => ({
          enrollment: g.enrollment,
          turma_disciplina: g.turma_disciplina,
          trimester: g.trimester,
          component: g.component ?? "MAC",
          value: formatDecimal(g.value).replace("—", ""),
        }),
        validate: (values) => {
          if (!isUuid(values.enrollment) || !isUuid(values.turma_disciplina)) {
            return "Indique um estudante e uma disciplina válidos.";
          }
          if (!values.trimester) return "Selecione o trimestre.";
          if (!isDecimal(values.value)) {
            return "A nota deve ser um número com até duas casas decimais (ex.: 14,5).";
          }
          return null;
        },
      }}
      messages={{
        created: (values) => `Nota ${values.component} lançada com sucesso.`,
        updated: (g) => `Nota ${g.component ?? "MAC"} de ${g.student_nome} atualizada.`,
        deleted: (g) => `Nota ${g.component ?? "MAC"} de ${g.student_nome} eliminada.`,
      }}
      fetchOne={getGradeById}
      onCreate={(values) => gradesStore.create(toPayload(values))}
      onUpdate={(g, values) => gradesStore.update(g.id, toPayload(values))}
      onDelete={(g) => gradesStore.remove(g.id)}
      canModify={canModify}
    />
  );
}
