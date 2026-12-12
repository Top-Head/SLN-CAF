import { Download, Plus, type LucideIcon } from "lucide-react";
import Image from "next/image";
import type { ReactNode } from "react";

type ListHeaderProps = {
  title: string;
  count: number;
  addLabel: string;
  onAdd?: () => void;
  onFilter?: () => void;
  /** Painel de filtros aberto (para `aria-expanded` e estado visual). */
  filterOpen?: boolean;
  /** Número de filtros ativos, mostrado no botão. */
  filterCount?: number;
  onExport?: () => void;
  addIcon?: LucideIcon;
  /** Botões extra, mostrados antes de "Filtrar" (ex.: Importar). */
  actions?: ReactNode;
};

export function ListHeader({
  title,
  count,
  addLabel,
  onAdd,
  onFilter,
  filterOpen,
  filterCount = 0,
  onExport,
  addIcon: AddIcon = Plus,
  actions,
}: ListHeaderProps) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-4">
      <h2 className="font-sans text-base font-medium tracking-[0.32px] text-[#1c1d26]">
        {title} ({count.toLocaleString("pt-PT")})
      </h2>
      <div className="flex flex-wrap items-center gap-2 sm:gap-4">
        {onExport && (
          <button
            type="button"
            onClick={onExport}
            className="flex h-10 items-center gap-2 rounded-md border border-catalog-border bg-card px-4 text-[13px] text-catalog-text transition-colors hover:bg-muted sm:-mr-2"
          >
            <Download className="size-4 text-catalog-muted" aria-hidden />
            Exportar
          </button>
        )}
        {actions}
        {onFilter && (
        <button
          type="button"
          onClick={onFilter}
          aria-expanded={filterOpen}
          className={`flex h-10 items-center gap-2 rounded-md border-2 px-4 text-sm font-medium transition-colors hover:bg-muted ${
            filterOpen || filterCount > 0
              ? "border-primary/40 text-primary"
              : "border-[#e0e0e0] text-[#6b6b6b]"
          }`}
        >
          <Image src="/icons/filter.svg" alt="" width={16} height={16} />
          Filtrar
          {filterCount > 0 && (
            <span className="rounded-lg bg-accent px-1.5 py-px text-[11px] font-semibold text-primary">
              {filterCount}
            </span>
          )}
        </button>
        )}
        {onAdd && (
        <button
          type="button"
          onClick={onAdd}
          className="flex h-10 flex-1 items-center justify-center gap-1.5 rounded-md bg-primary px-4 text-[13px] font-medium text-primary-foreground transition-colors hover:bg-primary/90 sm:flex-none sm:px-3 sm:text-xs"
        >
          {addLabel}
          <AddIcon className={AddIcon === Plus ? "size-3.5" : "size-4"} aria-hidden />
        </button>
        )}
      </div>
    </div>
  );
}
