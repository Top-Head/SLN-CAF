"use client";

import { KeyRound, X } from "lucide-react";
import { useMemo, useState } from "react";

import { FilterSelect } from "@/components/shared/filter-select";
import { ListHeader } from "@/components/shared/list-header";
import { ListPagination } from "@/components/shared/list-pagination";
import { ListTableHeader } from "@/components/shared/list-table-header";
import { PasswordDialog } from "@/components/shared/profile/password-dialog";
import { currentAccessToken } from "@/components/shared/resource/resource-manager";
import { RowActionsMenu } from "@/components/shared/row-actions-menu";
import { SearchCard } from "@/components/shared/search-card";
import {
  Table,
  TableBody,
  TableCell,
  TableRow,
} from "@/components/ui/table";
import { getInitials } from "@/lib/utils/get-initials";
import { useTeachers } from "@/hooks/teachers/use-teachers";
import { teacherOptionsStore } from "@/stores/use-teacher-options.store";
import { setTeacherPassword, type Teacher, type TeacherListParams } from "@/services/teachers";
import { notify } from "@/lib/notify";

import { TeacherDialog } from "./teacher-dialog";

type DialogMode = "create" | "edit" | "view";

type Filters = Pick<TeacherListParams, "genero" | "active" | "email" | "bi">;

const PAGE_SIZE = 10;
const ALL = "all";

const COLUMNS = [
  { label: "Nome completo" },
  { label: "Email", className: "w-[220px]" },
  { label: "Telefone", className: "w-[130px]" },
  { label: "BI", className: "w-[150px]" },
  { label: "Género", className: "w-[120px]" },
  { label: "", className: "w-14" },
];

const FILTER_FIELDS: {
  key: keyof Filters;
  label: string;
  options: { label: string; value: string }[];
}[] = [
  {
    key: "genero",
    label: "Género",
    options: [
      { label: "Todos os géneros", value: ALL },
      { label: "Masculino", value: "MASCULINO" },
      { label: "Feminino", value: "FEMENINO" },
    ],
  },
  {
    key: "active",
    label: "Estado da conta",
    options: [
      { label: "Todas as contas", value: ALL },
      { label: "Conta ativa", value: "true" },
      { label: "Conta inativa", value: "false" },
    ],
  },
  {
    key: "email",
    label: "Email",
    options: [
      { label: "Com e sem email", value: ALL },
      { label: "Com email", value: "with" },
      { label: "Sem email", value: "without" },
    ],
  },
  {
    key: "bi",
    label: "BI",
    options: [
      { label: "Com e sem BI", value: ALL },
      { label: "Com BI", value: "with" },
      { label: "Sem BI", value: "without" },
    ],
  },
];

const dash = (value: string | null | undefined) =>
  value?.trim() ? value : <span className="text-muted-foreground">—</span>;

export function TeachersList() {
  const [page, setPage] = useState(1);
  const [query, setQuery] = useState("");
  const [filters, setFilters] = useState<Filters>({});
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [dialogMode, setDialogMode] = useState<DialogMode>("create");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [selectedTeacher, setSelectedTeacher] = useState<Teacher | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [passwordTeacher, setPasswordTeacher] = useState<Teacher | null>(null);

  const activeFilters = Object.values(filters).filter(Boolean).length;
  const params = useMemo(
    () => ({ page, ...(query ? { search: query } : {}), ...filters }),
    [page, query, filters],
  );
  const {
    teachers,
    count,
    listStatus,
    listError,
    refetch,
  } = useTeachers(params);

  function setFilter(key: keyof Filters, value: string) {
    setFilters((current) => {
      const next = { ...current };
      if (value === ALL) delete next[key];
      else (next as Record<string, string>)[key] = value;
      return next;
    });
    setPage(1);
  }

  function clearFilters() {
    setFilters({});
    setPage(1);
  }

  function openDialog(mode: DialogMode, teacher?: Teacher) {
    setDialogMode(mode);
    setSelectedTeacher(teacher ?? null);
    setDialogOpen(true);
  }

  async function handleDelete(teacher: Teacher) {
    if (!window.confirm(`Tem certeza que deseja eliminar ${teacher.nome}?`)) {
      return;
    }

    setDeletingId(teacher.id);

    try {
      await teacherOptionsStore.remove(teacher.id);
      notify.success(`Professor ${teacher.nome} eliminado.`);

      if (teachers.length === 1 && page > 1) {
        setPage(page - 1);
      } else {
        await refetch();
      }
    } catch (cause) {
      notify.error(cause, "Não foi possível eliminar o professor.");
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="flex flex-col">
      <ListHeader
        title="Lista de professores"
        count={count}
        addLabel="Adicionar professor"
        onAdd={() => openDialog("create")}
        onFilter={() => setFiltersOpen((open) => !open)}
        filterOpen={filtersOpen}
        filterCount={activeFilters}
      />

      {filtersOpen && (
        <div
          id="teacher-filters"
          className="mt-6 flex flex-wrap items-center gap-3 rounded-lg border bg-card px-4 py-4 sm:px-6"
        >
          <span className="text-xs font-medium text-[#1e1e1e]">Filtrar por</span>
          {FILTER_FIELDS.map((field) => (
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
          placeholder="Pesquise por nome, email, telefone ou BI."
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
              {listStatus === "loading" && teachers.length === 0 && (
                <TableRow className="hover:bg-transparent">
                  <TableCell
                    colSpan={COLUMNS.length}
                    className="h-24 text-center text-muted-foreground"
                  >
                    A carregar professores...
                  </TableCell>
                </TableRow>
              )}
              {teachers.map((teacher) => (
                <TableRow
                  key={teacher.id}
                  className="h-14 text-[13px] last:border-0"
                >
                  <TableCell className="pl-4">
                    <div className="flex items-center gap-2.5">
                      <span className="flex size-[30px] shrink-0 items-center justify-center rounded-full bg-neutral-soft text-[11px] font-semibold text-neutral">
                        {getInitials(teacher.nome)}
                      </span>
                      <span className="font-medium">{teacher.nome}</span>
                      {teacher.active === false && (
                        <span className="rounded-sm bg-neutral-soft px-1.5 py-px text-[11px] font-medium text-neutral">
                          Inativa
                        </span>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>{dash(teacher.email)}</TableCell>
                  <TableCell>{teacher.telefone}</TableCell>
                  <TableCell>{dash(teacher.bi)}</TableCell>
                  <TableCell>
                    {teacher.genero === "MASCULINO"
                      ? "Masculino"
                      : teacher.genero === "FEMENINO"
                        ? "Feminino"
                        : "—"}
                  </TableCell>
                  <TableCell className="pr-4">
                    <div className="flex justify-center">
                      <RowActionsMenu
                        label={teacher.nome}
                        onView={() => openDialog("view", teacher)}
                        onEdit={() => openDialog("edit", teacher)}
                        onDelete={() => void handleDelete(teacher)}
                        extraActions={[
                          { label: "Redefinir palavra-passe", icon: KeyRound, onSelect: () => setPasswordTeacher(teacher) },
                        ]}
                        triggerClassName={
                          deletingId === teacher.id ? "pointer-events-none opacity-50" : ""
                        }
                      />
                    </div>
                  </TableCell>
                </TableRow>
              ))}
              {listStatus !== "loading" &&
                teachers.length === 0 &&
                listStatus !== "error" && (
                  <TableRow className="hover:bg-transparent">
                    <TableCell
                      colSpan={COLUMNS.length}
                      className="h-24 text-center text-muted-foreground"
                    >
                      {query || activeFilters > 0
                        ? "Nenhum professor corresponde à pesquisa ou aos filtros."
                        : "Ainda não existem professores cadastrados."}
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
          noun="professores"
          onPageChange={setPage}
        />
      </section>

      <TeacherDialog
        key={`${dialogMode}-${selectedTeacher?.id ?? "new"}-${dialogOpen ? "open" : "closed"}`}
        open={dialogOpen}
        mode={dialogMode}
        teacher={selectedTeacher}
        onOpenChange={setDialogOpen}
        onSaved={() => {
          void refetch();
        }}
      />

      <PasswordDialog
        open={passwordTeacher !== null}
        onOpenChange={(open) => !open && setPasswordTeacher(null)}
        title="Redefinir palavra-passe"
        description={`Defina uma nova palavra-passe para ${passwordTeacher?.nome ?? "o professor"} e entregue-lha. As sessões abertas dele terminam e, depois de entrar, pode alterá-la no perfil.`}
        submitLabel="Redefinir"
        onSubmit={async (values) => {
          if (!passwordTeacher) return;
          await setTeacherPassword(passwordTeacher.id, values, currentAccessToken());
          notify.success(`Palavra-passe de ${passwordTeacher.nome} redefinida.`);
        }}
      />
    </div>
  );
}
