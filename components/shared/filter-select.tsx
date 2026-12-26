"use client";

import { ChevronDown, type LucideIcon } from "lucide-react";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

type FilterSelectOption = { label: string; value: string };

type FilterSelectProps = {
  label: string;
  value: string;
  options: string[] | FilterSelectOption[];
  onChange: (value: string) => void;
  icon?: LucideIcon;
  placeholder?: string;
  disabled?: boolean;
};

function normalize(options: string[] | FilterSelectOption[]): FilterSelectOption[] {
  return options.map((o) => (typeof o === "string" ? { label: o, value: o } : o));
}

export function FilterSelect({
  label,
  value,
  options,
  onChange,
  icon: Icon,
  placeholder,
  disabled,
}: FilterSelectProps) {
  const normalized = normalize(options);
  const selected = normalized.find((o) => o.value === value);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        data-tour={`filtro:${label}`}
        aria-label={label}
        disabled={disabled}
        className="flex h-10 shrink-0 items-center gap-2 rounded-md border bg-card pr-3 pl-3.5 text-[13px] text-foreground transition-colors hover:bg-muted data-[state=open]:bg-muted disabled:opacity-50"
      >
        {Icon && <Icon className="size-4 text-muted-foreground" />}
        {selected?.label ?? placeholder ?? label}
        <ChevronDown className="size-4 text-muted-foreground" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuRadioGroup value={value} onValueChange={onChange}>
          {normalized.map((option) => (
            <DropdownMenuRadioItem key={option.value} value={option.value} className="text-[13px]">
              {option.label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
