"use client";

import { Ellipsis, Eye, Pencil, Trash, type LucideIcon } from "lucide-react";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

type RowActionsMenuProps = {
  label: string;
  onView?: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
  extraActions?: { label: string; icon: LucideIcon; onSelect: () => void }[];
  triggerClassName?: string;
};

const itemClass =
  "gap-2.5 rounded-md px-3 py-2.5 text-[13px] font-medium text-[#1f242e] focus:bg-muted focus:text-[#1f242e] [&_svg:not([class*='size-'])]:size-[18px]";

export function RowActionsMenu({
  label,
  onView,
  onEdit,
  onDelete,
  extraActions = [],
  triggerClassName,
}: RowActionsMenuProps) {
  const placeholder = !onView && !onEdit && !onDelete;
  const show = (handler?: () => void) => placeholder || Boolean(handler);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        data-tour="acoes-linha"
        aria-label={`Acções de ${label}`}
        className={cn(
          "flex size-10 items-center justify-center rounded-md border bg-card text-neutral transition-colors hover:bg-muted data-[state=open]:bg-muted sm:size-8",
          triggerClassName,
        )}
      >
        <Ellipsis className="size-4" aria-hidden />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="flex w-[min(220px,calc(100vw-2rem))] flex-col gap-1 rounded-lg p-2 shadow-[0_6px_8px_rgb(0_0_0/0.08)]"
      >
        {show(onView) && (
          <DropdownMenuItem className={itemClass} onSelect={onView}>
            <Eye className="text-muted-foreground" />
            Ver
          </DropdownMenuItem>
        )}
        {show(onEdit) && (
          <DropdownMenuItem className={itemClass} onSelect={onEdit}>
            <Pencil className="text-muted-foreground" />
            Editar
          </DropdownMenuItem>
        )}
        {extraActions.map(({ label: actionLabel, icon: Icon, onSelect }) => (
          <DropdownMenuItem key={actionLabel} className={itemClass} onSelect={onSelect}>
            <Icon className="text-muted-foreground" />
            {actionLabel}
          </DropdownMenuItem>
        ))}
        {show(onDelete) && (
          <DropdownMenuItem
            className={cn(itemClass, "text-primary focus:text-primary")}
            onSelect={onDelete}
          >
            <Trash className="text-primary" />
            Eliminar
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
