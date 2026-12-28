"use client";

import { BookOpen, CalendarDays, ClipboardList, Hash, UserRound } from "lucide-react";
import { useMemo, useState } from "react";

import {
  ResourceManager,
  type ResourceFilter,
} from "@/components/shared/resource/resource-manager";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useAllEnrollments } from "@/hooks/academic/use-enrollments";
import { useResourceAll } from "@/hooks/resources/use-resource";
import { SyncBadge } from "@/components/shared/offline/sync-badge";
import { RowActionsMenu } from "@/components/shared/row-actions-menu";
import {
  ResourceFormDialog,
  type FormValues,
} from "@/components/shared/resource/resource-form-dialog";
import { notify } from "@/lib/notify";
import { cn } from "@/lib/utils";
import { averageOf } from "@/lib/utils/format-grade";
import {
  getGradeById,
  type Grade,
  type GradeComponent,
  type GradePayload,
} from "@/services/grades";
import { gradesStore } from "@/stores/use-grades.store";
import type { ResourceStatus } from "@/stores/create-resource-store";

import { idField, isUuid } from "./id-field";
import {
  COMPONENT_LABELS,
  formatDecimal,
  isDecimal,
  optionsOf,
  toDecimal,
} from "./labels";
import { distinctOptions } from "./distinct-options";
import { useAssessmentOptions } from "./use-assessment-options";
import { useNamedGrades } from "./use-named-grades";
import { compareText } from "@/lib/utils/compare-text";

const label = (g: Grade) => `${g.component ?? "MAC"} de ${g.student_nome}`;

type GradeRow = Grade & {
  componentGrades: Partial<Record<GradeComponent, Grade>>;
};

type StudentGradeRow = Grade & {
  disciplineRows: GradeRow[];
};

const COMPONENTS: GradeComponent[] = ["MAC", "PP", "PT"];

function studentNameOf(student: Pick<Grade, "student_nome" | "enrollment">) {
  const enrollment = student.enrollment?.trim();
  return (
    student.student_nome?.trim() ||
    (enrollment ? `Estudante ${enrollment.slice(-6)}` : "Estudante")
  );
}

function groupedDisciplineRows(items: Grade[]): GradeRow[] {
  const rows = new Map<string, GradeRow>();

  for (const grade of items) {
    const component = grade.component ?? "MAC";
    const key = `${grade.enrollment}|${grade.turma_disciplina}|${grade.trimester}`;
    const row = rows.get(key);

    if (row) {
      row.componentGrades[component] = grade;
    } else {
      rows.set(key, {
        ...grade,
        id: key,
        componentGrades: { [component]: grade },
      });
    }
  }

  return [...rows.values()];
}

function groupedStudents(disciplineRows: GradeRow[]): StudentGradeRow[] {
  const rows = new Map<string, StudentGradeRow>();

  for (const discipline of disciplineRows) {
    const name = discipline.student_nome?.trim();
    const key = name
      ? name.toLocaleLowerCase("pt-PT")
      : `enrollment:${discipline.enrollment?.trim() || discipline.id}`;
    const row = rows.get(key);

    if (row) {
      row.disciplineRows.push(discipline);
    } else {
      rows.set(key, {
        ...discipline,
        id: key,
        disciplineRows: [discipline],
      });
    }
  }

  return [...rows.values()];
}

function componentOf(row: GradeRow, component: GradeComponent) {
  return row.componentGrades[component];
}

function unsentGradeOf(rows: GradeRow[]) {
  const grades = rows.flatMap((row) => Object.values(row.componentGrades)) as (Grade & { _sync?: string })[];
  return grades.find((g) => g._sync === "failed") ?? grades.find((g) => g._sync === "pending");
}

function averageOfRow(row: GradeRow) {
  const components =
    row.school_class_numero === 6 || row.school_class_numero === 9
      ? row.trimester_numero === 3
        ? ["MAC", "PP"] as const
        : ["MAC", "PP", "PT"] as const
      : ["MAC", "PP", "PT"] as const;

  return averageOf(
    components.map((component) => {
      const grade = componentOf(row, component);
      return grade ? Number(grade.value) : null;
    }),
  );
}

async function updateDisciplineGrades(row: GradeRow, values: FormValues) {
  const failures: string[] = [];

  for (const component of COMPONENTS) {
    const grade = componentOf(row, component);
    const decimal = toDecimal(values[component.toLowerCase()]);

    try {
      if (grade && decimal === null) {
        await gradesStore.remove(grade.id);
      } else if (grade && decimal !== null) {
        if (Number(grade.value) !== Number(decimal)) {
          await gradesStore.update(grade.id, { value: decimal });
        }
      } else if (decimal !== null) {
        await gradesStore.create({
          enrollment: row.enrollment,
          turma_disciplina: row.turma_disciplina,
          trimester: row.trimester,
          component,
          value: decimal,
        });
      }
    } catch (cause) {
      failures.push(
        `${component}: ${cause instanceof Error ? cause.message : "erro ao guardar"}`,
      );
    }
  }

  if (failures.length > 0) {
    throw new Error(`Não foi possível guardar ${failures.join("; ")}.`);
  }

  await gradesStore.invalidate();
}

async function deleteDisciplineGrades(row: GradeRow) {
  const components = COMPONENTS.flatMap((component) => {
    const grade = componentOf(row, component);
    return grade ? [{ component, grade }] : [];
  });

  if (
    !window.confirm(
      `Tem certeza que deseja eliminar todas as notas de ${row.subject_nome}?`,
    )
  ) {
    return;
  }

  const failures: string[] = [];
  for (const { component, grade } of components) {
    try {
      await gradesStore.remove(grade.id);
    } catch (cause) {
      failures.push(
        `${component}: ${cause instanceof Error ? cause.message : "erro ao eliminar"}`,
      );
    }
  }

  await gradesStore.invalidate();

  if (failures.length > 0) {
    notify.error(`Não foi possível eliminar ${failures.join("; ")}.`);
    return;
  }

  notify.success(`Notas de ${row.subject_nome} eliminadas.`);
}

function DisciplineEditDialog({
  row,
  onClose,
}: {
  row: GradeRow | null;
  onClose: () => void;
}) {
  return (
    <ResourceFormDialog<GradeRow>
      key={row?.id ?? "closed"}
      open={row !== null}
      mode="edit"
      item={row}
      icon={ClipboardList}
      titles={{
        create: "",
        edit: "Editar notas",
        view: "",
      }}
      descriptions={{
        create: "",
        edit: `Atualize MAC, PP e PT de ${row?.subject_nome ?? "disciplina"}.`,
        view: "",
      }}
      submitLabel="Guardar"
      fields={COMPONENTS.map((component) => ({
        name: component.toLowerCase(),
        label: component,
        icon: Hash,
        maxLength: 5,
        placeholder: "Ex.: 14,5",
      }))}
      emptyValues={{ mac: "", pp: "", pt: "" }}
      toValues={(item) => ({
        mac: formatDecimal(componentOf(item, "MAC")?.value).replace("—", ""),
        pp: formatDecimal(componentOf(item, "PP")?.value).replace("—", ""),
        pt: formatDecimal(componentOf(item, "PT")?.value).replace("—", ""),
      })}
      validate={(values) =>
        COMPONENTS.some(
          (component) =>
            values[component.toLowerCase()] !== "" &&
            !isDecimal(values[component.toLowerCase()]),
        )
          ? "A nota deve ser um número com até duas casas decimais (ex.: 14,5)."
          : null
      }
      onSubmit={async (values) => {
        if (!row) return;
        await updateDisciplineGrades(row, values);
        notify.success(`Notas de ${row.subject_nome} atualizadas.`);
      }}
      onOpenChange={(open) => !open && onClose()}
    />
  );
}

export function GradeValue({
  value,
  passing,
}: {
  value?: string | number | null;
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

function StudentGradesDialog({
  student,
  onClose,
}: {
  student: StudentGradeRow | null;
  onClose: () => void;
}) {
  const [editingRow, setEditingRow] = useState<GradeRow | null>(null);
  const trimesters = student
    ? [...new Set(student.disciplineRows.map((row) => row.trimester_numero))].sort(
        (a, b) => a - b,
      )
    : [];

  return (
    <Dialog open={student !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>
            {student ? studentNameOf(student) : ""}
          </DialogTitle>
          <DialogDescription>
            Notas de todas as disciplinas do estudante.
          </DialogDescription>
        </DialogHeader>

        {student && (
          <div className="max-h-[65vh] space-y-5 overflow-y-auto pr-1">
            {trimesters.map((trimester) => (
              <section key={trimester} className="space-y-3">
                <h3 className="text-sm font-semibold text-foreground">
                  {trimester}.º trimestre
                </h3>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {student.disciplineRows
                    .filter((row) => row.trimester_numero === trimester)
                    .map((row) => (
                      <article
                        key={row.id}
                        className="rounded-lg border bg-card p-4 shadow-sm"
                      >
                        <div className="mb-3 flex items-start justify-between gap-2">
                          <div>
                            <p className="font-medium text-foreground">
                              {row.subject_nome}
                              <SyncBadge record={unsentGradeOf([row])} />
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {row.school_class_numero
                                ? `${row.school_class_numero}.ª · ${row.turma_nome}`
                                : row.turma_nome}
                            </p>
                          </div>
                          <RowActionsMenu
                            label={row.subject_nome}
                            onEdit={() => setEditingRow(row)}
                            onDelete={() => void deleteDisciplineGrades(row)}
                          />
                        </div>
                        <div className="grid grid-cols-4 gap-2 text-center">
                          {COMPONENTS.map((component) => (
                            <div key={component}>
                              <span className="block text-[11px] font-medium text-muted-foreground">
                                {component}
                              </span>
                              <GradeValue
                                value={componentOf(row, component)?.value}
                                passing={row.scale?.passing}
                              />
                            </div>
                          ))}
                          <div>
                            <span className="block text-[11px] font-medium text-muted-foreground">
                              MT
                            </span>
                            <GradeValue
                              value={averageOfRow(row)}
                              passing={row.scale?.passing}
                            />
                          </div>
                        </div>
                      </article>
                    ))}
                </div>
              </section>
            ))}
          </div>
        )}
      </DialogContent>
      <DisciplineEditDialog
        row={editingRow}
        onClose={() => setEditingRow(null)}
      />
    </Dialog>
  );
}

function StudentCardGrid({
  rows,
  status,
  emptyMessage,
  query,
  hasActiveFilters,
  onSelect,
  processNumberByEnrollment,
}: {
  rows: StudentGradeRow[];
  status: ResourceStatus;
  emptyMessage: string;
  query: string;
  hasActiveFilters: boolean;
  onSelect: (student: StudentGradeRow) => void;
  processNumberByEnrollment: Map<string, string>;
}) {
  if ((status === "idle" || status === "loading") && rows.length === 0) {
    return (
      <p className="py-10 text-center text-sm text-muted-foreground">
        A carregar estudantes...
      </p>
    );
  }

  if (status === "success" && rows.length === 0) {
    return (
      <p className="py-10 text-center text-sm text-muted-foreground">
        {query
          ? `Nenhum resultado para "${query}".`
          : hasActiveFilters
            ? "Nenhum estudante corresponde aos filtros."
            : emptyMessage}
      </p>
    );
  }

  return (
    <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 sm:gap-3 lg:grid-cols-5 xl:grid-cols-6">
      {rows.map((student) => {
        const trimesterCount = new Set(
          student.disciplineRows.map((row) => row.trimester_numero),
        ).size;

        return (
          <button
            key={student.id}
            type="button"
            onClick={() => onSelect(student)}
            className="group relative flex aspect-square flex-col items-center justify-center rounded-xl border bg-card p-3 text-center shadow-sm transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
          >
            <span className="mb-3 self-start rounded-md bg-muted px-2 py-1 text-left text-[10px] font-medium text-muted-foreground">
              Nº processo:{" "}
              {processNumberByEnrollment.get(student.enrollment) }
            </span>
            <span className="mb-2 flex size-10 items-center justify-center rounded-full bg-primary/10 text-primary">
              <UserRound className="size-4" aria-hidden />
            </span>
            <span className="line-clamp-2 text-sm font-semibold text-foreground">
              {studentNameOf(student)}
            </span>
            <span className="mt-1 text-[11px] text-muted-foreground">
              {student.disciplineRows.length}{" "}
              {student.disciplineRows.length === 1 ? "disciplina" : "disciplinas"} · {trimesterCount}{" "}
              {trimesterCount === 1 ? "trimestre" : "trimestres"}
            </span>
            <span className="-ml-2">
              <SyncBadge record={unsentGradeOf(student.disciplineRows)} />
            </span>
            <span className="mt-3 text-xs font-medium text-primary group-hover:underline">
              Ver notas
            </span>
          </button>
        );
      })}
    </div>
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
  const {
    enrollmentOptions,
    subjectOptions,
    subjectOptionsFor,
    trimesterOptions,
    trimesterOptionsFor,
    loading,
  } = useAssessmentOptions();
  const items = useNamedGrades(useResourceAll(gradesStore).items);
  const enrollments = useAllEnrollments();
  const processNumberByEnrollment = useMemo(
    () =>
      new Map(
        enrollments.items.map((enrollment) => [
          enrollment.id,
          enrollment.student_numero_processo,
        ]),
      ),
    [enrollments.items],
  );
  const launchedItems = useMemo(
    () =>
      items.filter(
        (grade) =>
          grade.value !== null &&
          grade.value !== undefined &&
          String(grade.value).trim() !== "",
      ),
    [items],
  );
  const disciplineRows = useMemo(
    () => groupedDisciplineRows(launchedItems),
    [launchedItems],
  );
  const students = useMemo(() => groupedStudents(disciplineRows), [disciplineRows]);
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);
  const selectedStudent =
    students.find((student) => student.id === selectedStudentId) ?? null;
  const filters: ResourceFilter<Grade>[] = [
    {
      key: "classe",
      label: "Classe",
      allLabel: "Todas as classes",
      options: distinctOptions(launchedItems, (g) => g.school_class_numero, (g) =>
        g.school_class_numero ? `${g.school_class_numero}.ª classe` : null,
      ),
      match: (g, value) => String(g.school_class_numero) === value,
    },
    {
      key: "turma",
      label: "Turma",
      allLabel: "Todas as turmas",
      options: distinctOptions(launchedItems, (g) => g.turma, (g) =>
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
      options: distinctOptions(launchedItems, (g) => g.subject_nome, (g) => g.subject_nome),
      match: (g, value) =>
        (g as StudentGradeRow).disciplineRows.some(
          (discipline) => discipline.subject_nome === value,
        ),
    },
    {
      key: "trimestre",
      label: "Trimestre",
      allLabel: "Todos os trimestres",
      options: distinctOptions(launchedItems, (g) => g.trimester_numero, (g) =>
        g.trimester_numero ? `${g.trimester_numero}.º trimestre` : null,
      ),
      match: (g, value) =>
        (g as StudentGradeRow).disciplineRows.some(
          (discipline) => String(discipline.trimester_numero) === value,
        ),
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
      match: (g, value) =>
        (g as StudentGradeRow).disciplineRows.some(
          (discipline) => value in discipline.componentGrades,
        ),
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
        const grades = (g as StudentGradeRow).disciplineRows.flatMap(
          (discipline) => Object.values(discipline.componentGrades),
        );
        const passing = g.scale?.passing ?? (g.school_class_numero <= 6 ? 5 : 10);
        return grades.some(
          (grade) =>
            (Number(grade.value) >= passing) === (value === "positiva"),
        );
      },
    },
  ];

  return (
    <>
      <ResourceManager<Grade>
      filters={filters}
      title="Notas lançadas"
      noun="notas"
      addLabel="Lançar nota"
      icon={ClipboardList}
      searchPlaceholder="Pesquise por estudante, turma ou disciplina"
      emptyMessage="Ainda não existem notas lançadas."
      store={gradesStore}
      itemsOverride={students}
      columns={[]}
      renderRows={(rows, context) => (
        <StudentCardGrid
          rows={rows as StudentGradeRow[]}
          {...context}
          onSelect={(student) => setSelectedStudentId(student.id)}
          processNumberByEnrollment={processNumberByEnrollment}
        />
      )}
      getLabel={label}
      searchText={(g) => [
        studentNameOf(g as StudentGradeRow),
        ...(g as StudentGradeRow).disciplineRows.flatMap((discipline) => [
          discipline.turma_nome,
          discipline.subject_nome,
        ]),
      ]}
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
          {
            ...idField("turma_disciplina", "Disciplina da turma", BookOpen, subjectOptions, loading),
            optionsFor: ({ enrollment }) => subjectOptionsFor(enrollment),
            emptyLabel: ({ enrollment }) =>
              enrollment ? "A turma não tem disciplinas atribuídas" : "Escolha primeiro o estudante",
          },
          {
            name: "trimester",
            label: "Trimestre",
            type: "select",
            icon: CalendarDays,
            required: true,
            options: trimesterOptions,
            optionsFor: ({ enrollment }) => trimesterOptionsFor(enrollment),
            emptyLabel: ({ enrollment }) =>
              enrollment ? "Sem trimestres neste ano letivo" : "Escolha primeiro o estudante",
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
      hideDefaultActions
      onCreate={(values) => gradesStore.create(toPayload(values))}
      onUpdate={(g, values) => gradesStore.update(g.id, toPayload(values))}
      onDelete={(g) => gradesStore.remove(g.id)}
      />
      <StudentGradesDialog
        student={selectedStudent}
        onClose={() => setSelectedStudentId(null)}
      />
    </>
  );
}