"use client";

import type { LucideIcon } from "lucide-react";
import { useState, type ReactNode } from "react";

import {
  FILTER_ALL,
  FilterPanel,
  nextFilters,
  type FilterField,
} from "@/components/shared/filter-panel";
import { ListHeader } from "@/components/shared/list-header";
import { ListPagination } from "@/components/shared/list-pagination";
import { ListTableHeader } from "@/components/shared/list-table-header";
import { RowActionsMenu } from "@/components/shared/row-actions-menu";
import { SearchCard } from "@/components/shared/search-card";
import { SyncBadge } from "@/components/shared/offline/sync-badge";
import { Table, TableBody, TableCell, TableRow } from "@/components/ui/table";
import { useResourceAll } from "@/hooks/resources/use-resource";
import { notify } from "@/lib/notify";
import { matchesSearch } from "@/lib/utils/matches-search";
import type {
  ResourceListParams,
  ResourceStatus,
  ResourceStore,
} from "@/stores/create-resource-store";
import { authStore } from "@/stores/use-auth.store";

import {
  ResourceFormDialog,
  type DialogMode,
  type FieldDef,
  type FormValues,
} from "./resource-form-dialog";

export type ResourceColumn<T> = {
  label: string;
  className?: string;
  render: (item: T) => ReactNode;
};

/** Filtro local de uma lista do `ResourceManager` (as listas vêm inteiras do IndexedDB/API). */
export type ResourceFilter<T> = {
  key: string;
  label: string;
  /** Texto da opção "todos" (ex.: "Todas as turmas"). */
  allLabel: string;
  options: { label: string; value: string }[];
  match: (item: T, value: string) => boolean;
};

export function currentAccessToken() {
  authStore.hydrate();
  return authStore.getState().accessToken ?? undefined;
}

type ResourceManagerProps<T extends { id: string }> = {
  title: string;
  noun: string;
  addLabel: string;
  icon: LucideIcon;
  searchPlaceholder: string;
  emptyMessage: string;
  store: ResourceStore<T, ResourceListParams>;
  itemsOverride?: T[];
  columns: ResourceColumn<T>[];
  renderRows?: (
    rows: T[],
    context: {
      status: ResourceStatus;
      emptyMessage: string;
      query: string;
      hasActiveFilters: boolean;
    },
  ) => ReactNode;
  getLabel: (item: T) => string;
  searchText: (item: T) => string[];
  compare?: (a: T, b: T) => number;
  pageSize?: number;
  dialog: {
    titles: Record<DialogMode, string>;
    descriptions: Record<DialogMode, string>;
    submitLabel: string;
    fields: FieldDef[];
    emptyValues: FormValues;
    toValues: (item: T) => FormValues;
    validate?: (values: FormValues) => string | null;
    renderView?: (item: T) => ReactNode;
  };
  messages?: {
    created?: (values: FormValues) => string;
    updated?: (item: T, values: FormValues) => string;
    deleted?: (item: T) => string;
  };
  fetchOne?: (id: string, accessToken?: string) => Promise<T>;
  onCreate?: (values: FormValues, accessToken?: string) => Promise<unknown>;
  rowActions?: (
    item: T,
    actions: {
      openDialog: (mode: DialogMode, item?: T) => void;
      handleDelete: (item: T) => Promise<void>;
    },
  ) => ReactNode;
  hideDefaultActions?: boolean;
  toolbar?: ReactNode;
  /** Filtros do painel que o botão "Filtrar" abre. */
  filters?: ResourceFilter<T>[];
  onUpdate?: (
    item: T,
    values: FormValues,
    accessToken?: string,
  ) => Promise<unknown>;
  onDelete?: (item: T, accessToken?: string) => Promise<unknown>;
  /** Linhas só de consulta (sem editar/eliminar) quando devolve false. */
  canModify?: (item: T) => boolean;
};

export function ResourceManager<T extends { id: string }>({
  title,
  noun,
  addLabel,
  icon,
  searchPlaceholder,
  emptyMessage,
  store,
  itemsOverride,
  columns,
  renderRows,
  getLabel,
  searchText,
  compare,
  pageSize = 10,
  dialog,
  messages,
  fetchOne,
  onCreate,
  rowActions,
  hideDefaultActions = false,
  toolbar,
  filters = [],
  onUpdate,
  onDelete,
  canModify,
}: ResourceManagerProps<T>) {
  const { items: storedItems, status, error } = useResourceAll(store);
  const items = itemsOverride ?? storedItems;
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [dialogMode, setDialogMode] = useState<DialogMode>("create");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [selected, setSelected] = useState<T | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [filterValues, setFilterValues] = useState<Record<string, string | undefined>>({});
  const [filtersOpen, setFiltersOpen] = useState(false);

  const activeFilters = filters.filter((f) => filterValues[f.key]);
  const filterFields: FilterField[] = filters.map((f) => ({
    key: f.key,
    label: f.label,
    options: [{ label: f.allLabel, value: FILTER_ALL }, ...f.options],
  }));

  const filtered = items
    .filter((item) => activeFilters.every((f) => f.match(item, filterValues[f.key]!)))
    .filter((item) => matchesSearch(query, ...searchText(item)))
    .sort(compare ?? (() => 0));
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const rows = filtered.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize,
  );
  const allColumns = [
    { label: "N.º", className: "w-12" },
    ...columns.map(({ label, className }) => ({ label, className })),
    { label: "", className: rowActions ? "w-32" : "w-14" },
  ];

  function openDialog(mode: DialogMode, item?: T) {
    setDialogMode(mode);
    setSelected(item ?? null);
    setDialogOpen(true);
  }

  async function handleDelete(item: T) {
    if (!onDelete) return;
    if (!window.confirm(`Tem certeza que deseja eliminar ${getLabel(item)}?`)) {
      return;
    }

    setDeletingId(item.id);

    try {
      await onDelete(item, currentAccessToken());
      notify.success(
        messages?.deleted?.(item) ?? `${getLabel(item)} eliminado com sucesso.`,
      );
      void store.invalidate();
    } catch (cause) {
      notify.error(cause, `Não foi possível eliminar ${getLabel(item)}.`);
    } finally {
      setDeletingId(null);
    }
  }

  const loadItem = store.isOffline
    ? async (id: string) => {
        const local = await store.getLocal(id);
        if (local) return local;
        if (fetchOne) return fetchOne(id, currentAccessToken());
        throw new Error("Registo não encontrado neste dispositivo.");
      }
    : fetchOne
      ? (id: string) => fetchOne(id, currentAccessToken())
      : undefined;

  return (
    <div className="flex flex-col">
      <ListHeader
        title={title}
        count={items.length}
        addLabel={addLabel}
        onAdd={onCreate ? () => openDialog("create") : undefined}
        onFilter={filters.length ? () => setFiltersOpen((open) => !open) : undefined}
        filterOpen={filtersOpen}
        filterCount={activeFilters.length}
      />

      {filtersOpen && filters.length > 0 && (
        <FilterPanel
          className="mt-6"
          fields={filterFields}
          values={filterValues}
          onChange={(key, value) => {
            setFilterValues((current) => nextFilters(current, key, value));
            setPage(1);
          }}
          onClear={() => {
            setFilterValues({});
            setPage(1);
          }}
        />
      )}

      {toolbar && <div className="mt-4">{toolbar}</div>}

      <div className={filtersOpen ? "mt-4" : "mt-8"}>
        <SearchCard
          placeholder={searchPlaceholder}
          onSearch={(value) => {
            setQuery(value);
            setPage(1);
          }}
        />
      </div>

      {status === "error" && (
        <p
          role="alert"
          className="mt-4 rounded-md bg-red-50 px-3 py-2 text-sm text-red-600"
        >
          {error}
        </p>
      )}

      <section className="mt-5 overflow-hidden rounded-lg border bg-card sm:mt-[30px]">
        {renderRows ? (
          <div className="px-3 py-4 sm:px-6 sm:py-5">
            {renderRows(rows, {
              status,
              emptyMessage,
              query,
              hasActiveFilters: activeFilters.length > 0,
            })}
          </div>
        ) : (
          <div className="px-3 pt-1 sm:px-6 sm:pt-4">
            <Table stack>
              <ListTableHeader columns={allColumns} />
              <TableBody>
                {(status === "loading" || status === "idle") &&
                  items.length === 0 && (
                    <MessageRow colSpan={allColumns.length}>
                      A carregar {noun}...
                    </MessageRow>
                  )}
                {rows.map((item, index) => (
                  <TableRow key={item.id} className="h-14 text-[13px] last:border-0">
                    <TableCell className="pl-4 text-xs text-muted-foreground">
                      {String((currentPage - 1) * pageSize + index + 1).padStart(
                        2,
                        "0",
                      )}
                    </TableCell>
                    {columns.map((column, columnIndex) => (
                      <TableCell key={column.label} className={column.className}>
                        {column.render(item)}
                        {columnIndex === 0 && <SyncBadge record={item} />}
                      </TableCell>
                    ))}
                    <TableCell className="pr-4">
                      <div className="flex items-center justify-center gap-2">
                        {rowActions?.(item, { openDialog, handleDelete })}
                        {!hideDefaultActions && (
                          <RowActionsMenu
                            label={getLabel(item)}
                            onView={() => openDialog("view", item)}
                            onEdit={onUpdate ? () => openDialog("edit", item) : undefined}
                            onDelete={onDelete ? () => void handleDelete(item) : undefined}
                            triggerClassName={
                              deletingId === item.id
                                ? "pointer-events-none opacity-50"
                                : ""
                            }
                          />
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
                {status === "success" && rows.length === 0 && (
                  <MessageRow colSpan={allColumns.length}>
                    {query
                      ? `Nenhum resultado para "${query}".`
                      : activeFilters.length > 0
                        ? "Nenhum registo corresponde aos filtros."
                        : emptyMessage}
                  </MessageRow>
                )}
              </TableBody>
            </Table>
          </div>
        )}

        <ListPagination
          page={currentPage}
          pageSize={pageSize}
          total={filtered.length}
          noun={noun}
          onPageChange={setPage}
        />
      </section>

      <ResourceFormDialog<T>
        key={`${dialogMode}-${selected?.id ?? "new"}-${dialogOpen ? "open" : "closed"}`}
        open={dialogOpen}
        mode={dialogMode}
        item={selected}
        icon={icon}
        {...dialog}
        getId={(item) => item.id}
        loadItem={loadItem}
        onOpenChange={setDialogOpen}
        onSubmit={async (values) => {
          const token = currentAccessToken();
          if (dialogMode === "create") {
            if (!onCreate) return;
            await onCreate(values, token);
            notify.success(
              messages?.created?.(values) ?? "Registo criado com sucesso.",
            );
          } else if (selected && onUpdate) {
            await onUpdate(selected, values, token);
            notify.success(
              messages?.updated?.(selected, values) ??
                `${getLabel(selected)} atualizado com sucesso.`,
            );
          }
          void store.invalidate();
        }}
      />
    </div>
  );
}

function MessageRow({
  colSpan,
  children,
}: {
  colSpan: number;
  children: ReactNode;
}) {
  return (
    <TableRow className="hover:bg-transparent">
      <TableCell
        colSpan={colSpan}
        className="h-24 text-center text-muted-foreground"
      >
        {children}
      </TableCell>
    </TableRow>
  );
}
