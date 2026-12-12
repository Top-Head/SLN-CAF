"use client";

import { FileSpreadsheet, X } from "lucide-react";
import { useMemo, useState } from "react";

import { schoolClassLabel, schoolYearLabel } from "@/app/(admin)/turmas/_components/structure-managers";
import { FilterSelect } from "@/components/shared/filter-select";
import { ListHeader } from "@/components/shared/list-header";
import { ListPagination } from "@/components/shared/list-pagination";
import { ListTableHeader } from "@/components/shared/list-table-header";
import { RowActionsMenu } from "@/components/shared/row-actions-menu";
import { SearchCard } from "@/components/shared/search-card";
import { Table, TableBody, TableCell, TableRow } from "@/components/ui/table";
import { useAllSchoolClasses } from "@/hooks/academic/use-school-classes";
import { useAllSchoolYears } from "@/hooks/academic/use-school-years";
import { useAllTurmas } from "@/hooks/academic/use-turmas";
import { useStudents } from "@/hooks/students/use-students";
import type { Student, StudentListParams } from "@/services/students";
import { notify } from "@/lib/notify";
import { studentOptionsStore } from "@/stores/use-student-options.store";
import { enrollmentsStore } from "@/stores/use-enrollments.store";
import { studentsStore } from "@/stores/use-students.store";
import { turmasStore } from "@/stores/use-turmas.store";

import { StudentDialog } from "./student-dialog";
import { StudentImportDialog } from "./student-import-dialog";
import { compareText } from "@/lib/utils/compare-text";

type DialogMode = "create" | "edit" | "view";

type Filters = Pick<
  StudentListParams,
  "genero" | "school_year" | "school_class" | "turma" | "enrollment"
>;

const PAGE_SIZE = 10;
const ALL = "all";

const COLUMNS = [
  { label: "N.º", className: "w-12" },
  { label: "Nome completo" },
  { label: "N.º de processo", className: "w-[190px]" },
  { label: "Género", className: "w-[140px]" },
  { label: "Registo", className: "w-[150px]" },
  { label: "", className: "w-14" },
];

export function StudentsList() {
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState<Filters>({});
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [dialogMode, setDialogMode] = useState<DialogMode>("create");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [selectedStudent, setSelectedStudent] = useState<Student | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const {
    students,
    count,
    listStatus,
    listError,
    refetch,
  } = useStudents({ page, search: query, ...filters });

  const years = useAllSchoolYears({ enabled: filtersOpen });
  const classes = useAllSchoolClasses({ enabled: filtersOpen });
  const turmas = useAllTurmas({ enabled: filtersOpen });
  const activeFilters = Object.values(filters).filter(Boolean).length;

  const filterFields = useMemo(() => {
    const yearOptions = [...years.items]
      .sort((a, b) => b.ano_inicio - a.ano_inicio)
      .map((y) => ({ value: y.id, label: schoolYearLabel(y) }));
    const classOptions = [...classes.items]
      .sort((a, b) => a.numero - b.numero)
      .map((c) => ({ value: c.id, label: schoolClassLabel(c) }));
    // A lista de turmas segue o ano letivo e a classe escolhidos.
    const turmaOptions = turmas.items
      .filter(
        (t) =>
          (!filters.school_year || t.school_year === filters.school_year) &&
          (!filters.school_class || t.school_class === filters.school_class),
      )
      .map((t) => ({
        value: t.id,
        label: [t.school_class_nome, t.nome, t.course_nome].filter(Boolean).join(" · "),
      }))
      .sort((a, b) => compareText(a.label, b.label, "pt", { numeric: true }));

    return [
      {
        key: "genero" as const,
        label: "Género",
        options: [
          { label: "Todos os géneros", value: ALL },
          { label: "Masculino", value: "Masculino" },
          { label: "Feminino", value: "Feminino" },
        ],
      },
      {
        key: "school_year" as const,
        label: "Ano letivo",
        options: [{ label: "Todos os anos", value: ALL }, ...yearOptions],
      },
      {
        key: "school_class" as const,
        label: "Classe",
        options: [{ label: "Todas as classes", value: ALL }, ...classOptions],
      },
      {
        key: "turma" as const,
        label: "Turma",
        options: [{ label: "Todas as turmas", value: ALL }, ...turmaOptions],
      },
      {
        key: "enrollment" as const,
        label: "Matrícula",
        options: [
          { label: "Com e sem matrícula", value: ALL },
          { label: "Com matrícula ativa", value: "with" },
          { label: "Sem matrícula ativa", value: "without" },
        ],
      },
    ];
  }, [years.items, classes.items, turmas.items, filters.school_year, filters.school_class]);

  function setFilter(key: keyof Filters, value: string) {
    setFilters((current) => {
      const next: Record<string, string> = { ...current };
      if (value === ALL) delete next[key];
      else next[key] = value;
      // Mudar o ano ou a classe pode deixar a turma escolhida fora da lista.
      if ((key === "school_year" || key === "school_class") && next.turma) {
        const turma = turmas.items.find((t) => t.id === next.turma);
        if (turma && next[key] && turma[key] !== next[key]) delete next.turma;
      }
      return next as Filters;
    });
    setPage(1);
  }

  function clearFilters() {
    setFilters({});
    setPage(1);
  }

  function handleImported() {
    // A importação corre na API: atualiza as cópias locais de estudantes,
    // matrículas e turmas (podem ter sido criadas turmas novas).
    void studentOptionsStore.fetchAll(true);
    void enrollmentsStore.fetchAll(true);
    void turmasStore.fetchAll(true);
    void refetch();
  }

  function openDialog(mode: DialogMode, student?: Student) {
    setDialogMode(mode);
    setSelectedStudent(student ?? null);
    setDialogOpen(true);
  }

  async function handleDelete(student: Student) {
    if (!window.confirm(`Tem certeza que deseja eliminar ${student.nome}?`)) {
      return;
    }

    setDeletingId(student.id);

    try {
      await studentOptionsStore.remove(student.id);
      studentsStore.clearStudent();
      notify.success(`Estudante ${student.nome} eliminado.`);

      if (students.length === 1 && page > 1) {
        setPage(page - 1);
      } else {
        await refetch();
      }
    } catch (cause) {
      notify.error(cause, "Não foi possível eliminar o estudante.");
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="flex flex-col">
      <ListHeader
        title="Lista de estudantes"
        count={count}
        addLabel="Adicionar estudante"
        onAdd={() => openDialog("create")}
        onFilter={() => setFiltersOpen((open) => !open)}
        filterOpen={filtersOpen}
        filterCount={activeFilters}
        actions={
          <button
            type="button"
            onClick={() => setImportOpen(true)}
            className="flex h-10 items-center gap-2 rounded-md border-2 border-[#e0e0e0] px-4 text-sm font-medium text-[#6b6b6b] transition-colors hover:bg-muted"
          >
            <FileSpreadsheet className="size-4" aria-hidden />
            Importar
          </button>
        }
      />

      {filtersOpen && (
        <div className="mt-6 flex flex-wrap items-center gap-3 rounded-lg border bg-card px-4 py-4 sm:px-6">
          <span className="text-xs font-medium text-[#1e1e1e]">Filtrar por</span>
          {filterFields.map((field) => (
            <FilterSelect
              key={field.key}
              label={field.label}
              value={filters[field.key] ?? ALL}
              options={field.options}
              onChange={(value) => setFilter(field.key, value)}
            />
          ))}
          {activeFilters > 0 && (
            <button
              type="button"
              onClick={clearFilters}
              className="flex h-10 items-center gap-1.5 rounded-md px-3 text-[13px] text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <X className="size-4" aria-hidden />
              Limpar filtros
            </button>
          )}
        </div>
      )}

      <div className={filtersOpen ? "mt-4" : "mt-8"}>
        <SearchCard
          placeholder="Pesquise por nome ou número de processo."
          onSearch={(value) => {
            setQuery(value);
            setPage(1);
          }}
        />
      </div>

      {listStatus === "error" && (
        <p
          role="alert"
          className="mt-4 rounded-md bg-red-50 px-3 py-2 text-sm text-red-600"
        >
          {listError}
        </p>
      )}

      <section className="mt-5 overflow-hidden rounded-lg border bg-card sm:mt-[30px]">
        <div className="px-3 pt-1 sm:px-6 sm:pt-4">
          <Table stack>
            <ListTableHeader columns={COLUMNS} />
            <TableBody>
              {listStatus === "loading" && students.length === 0 && (
                <TableRow className="hover:bg-transparent">
                  <TableCell
                    colSpan={COLUMNS.length}
                    className="h-24 text-center text-muted-foreground"
                  >
                    A carregar estudantes...
                  </TableCell>
                </TableRow>
              )}
              {listStatus !== "loading" &&
                students.map((student, index) => (
                  <TableRow
                    key={student.id}
                    className="h-14 text-[13px] last:border-0"
                  >
                    <TableCell className="pl-4 text-xs text-muted-foreground">
                      {String((page - 1) * PAGE_SIZE + index + 1).padStart(
                        2,
                        "0",
                      )}
                    </TableCell>
                    <TableCell className="font-medium">{student.nome}</TableCell>
                    <TableCell>{student.numero_processo}</TableCell>
                    <TableCell>{formatGender(student.genero)}</TableCell>
                    <TableCell>{formatCreatedAt(student.created_at)}</TableCell>
                    <TableCell className="pr-4">
                      <div className="flex justify-center">
                        <RowActionsMenu
                          label={student.nome}
                          onView={() => openDialog("view", student)}
                          onEdit={() => openDialog("edit", student)}
                          onDelete={() => void handleDelete(student)}
                          triggerClassName={
                            deletingId === student.id
                              ? "pointer-events-none opacity-50"
                              : ""
                          }
                        />
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              {listStatus !== "loading" &&
                students.length === 0 &&
                listStatus !== "error" && (
                  <TableRow className="hover:bg-transparent">
                    <TableCell
                      colSpan={COLUMNS.length}
                      className="h-24 text-center text-muted-foreground"
                    >
                      {query || activeFilters > 0
                        ? "Nenhum estudante corresponde à pesquisa ou aos filtros."
                        : "Ainda não existem estudantes cadastrados."}
                    </TableCell>
                  </TableRow>
                )}
            </TableBody>
          </Table>
        </div>

        <ListPagination
          page={page}
          pageSize={PAGE_SIZE}
          total={count}
          noun="estudantes"
          onPageChange={setPage}
        />
      </section>

      <StudentImportDialog
        open={importOpen}
        onOpenChange={setImportOpen}
        onImported={handleImported}
      />

      <StudentDialog
        key={`${dialogMode}-${selectedStudent?.id ?? "new"}-${dialogOpen ? "open" : "closed"}`}
        open={dialogOpen}
        mode={dialogMode}
        student={selectedStudent}
        onOpenChange={setDialogOpen}
        onSaved={() => {
          void refetch();
        }}
      />
    </div>
  );
}

function formatGender(gender: Student["genero"]) {
  return gender || "—";
}

function formatCreatedAt(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("pt-PT", { dateStyle: "medium" }).format(date);
}
