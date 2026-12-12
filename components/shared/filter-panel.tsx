"use client";

import { X } from "lucide-react";

import { FilterSelect } from "@/components/shared/filter-select";
import { cn } from "@/lib/utils";

/** Valor da opção "todos" de cada filtro. */
export const FILTER_ALL = "all";

export type FilterField = {
  key: string;
  label: string;
  /** Inclua a opção "todos" com `value: FILTER_ALL`. */
  options: { label: string; value: string }[];
};

type FilterPanelProps = {
  fields: FilterField[];
  values: Record<string, string | undefined>;
  onChange: (key: string, value: string) => void;
  onClear: () => void;
  className?: string;
};

/** Painel de filtros que o botão "Filtrar" do `ListHeader` mostra/esconde. */
export function FilterPanel({ fields, values, onChange, onClear, className }: FilterPanelProps) {
  const active = fields.filter((f) => values[f.key]).length;
  return (
    <div
      className={cn(
        "flex flex-wrap items-center gap-3 rounded-lg border bg-card px-4 py-4 sm:px-6",
        className,
      )}
    >
      <span className="text-xs font-medium text-[#1e1e1e]">Filtrar por</span>
      {fields.map((field) => (
        <FilterSelect
          key={field.key}
          label={field.label}
          value={values[field.key] ?? FILTER_ALL}
          options={field.options}
          onChange={(value) => onChange(field.key, value)}
        />
      ))}
      {active > 0 && (
        <button
          type="button"
          onClick={onClear}
          className="flex h-10 items-center gap-1.5 rounded-md px-3 text-[13px] text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <X className="size-4" aria-hidden />
          Limpar filtros
        </button>
      )}
    </div>
  );
}

/** Atualiza um objeto de filtros: `FILTER_ALL` remove a chave. */
export function nextFilters<F extends Record<string, string | undefined>>(
  current: F,
  key: string,
  value: string,
): F {
  const next: Record<string, string | undefined> = { ...current };
  if (value === FILTER_ALL) delete next[key];
  else next[key] = value;
  return next as F;
}
