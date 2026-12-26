"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";

import { cn } from "@/lib/utils";

type ListPaginationProps = {
  page: number;
  pageSize: number;
  total: number;
  noun: string;
  note?: string;
  onPageChange: (page: number) => void;
};

const MAX_VISIBLE_PAGES = 3;

export function ListPagination({
  page,
  pageSize,
  total,
  noun,
  note,
  onPageChange,
}: ListPaginationProps) {
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const first = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const last = Math.min(page * pageSize, total);

  const start = Math.max(
    1,
    Math.min(page - 1, pageCount - MAX_VISIBLE_PAGES + 1),
  );
  const pages = Array.from(
    { length: Math.min(MAX_VISIBLE_PAGES, pageCount) },
    (_, i) => start + i,
  );

  return (
    <div data-tour="paginacao" className="flex min-h-[52px] flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t px-4 py-2 sm:px-6">
      <p className="text-xs text-muted-foreground" aria-live="polite">
        {first}–{last} de {total.toLocaleString("pt-PT")} {noun}
        {note && ` · ${note}`}
      </p>
      <nav aria-label="Paginação" className="flex items-center gap-1 sm:gap-2">
        <button
          type="button"
          aria-label="Página anterior"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          className="flex size-9 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted disabled:opacity-40 disabled:hover:bg-transparent sm:size-8"
        >
          <ChevronLeft className="size-4" aria-hidden />
        </button>
        {pages.map((n) => (
          <button
            key={n}
            type="button"
            aria-current={n === page ? "page" : undefined}
            aria-label={`Página ${n}`}
            onClick={() => onPageChange(n)}
            className={cn(
              "flex size-9 items-center justify-center rounded-md text-xs transition-colors sm:size-8",
              n === page
                ? "bg-accent font-semibold text-primary"
                : "text-neutral hover:bg-muted",
            )}
          >
            {n}
          </button>
        ))}
        <button
          type="button"
          aria-label="Página seguinte"
          disabled={page >= pageCount}
          onClick={() => onPageChange(page + 1)}
          className="flex size-9 items-center justify-center rounded-md text-foreground transition-colors hover:bg-muted disabled:opacity-40 disabled:hover:bg-transparent sm:size-8"
        >
          <ChevronRight className="size-4" aria-hidden />
        </button>
      </nav>
    </div>
  );
}
