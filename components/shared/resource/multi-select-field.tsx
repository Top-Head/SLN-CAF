"use client";

import { Search } from "lucide-react";
import { useState } from "react";

import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";

import type { SelectOption } from "./resource-form-dialog";

/** Os valores escolhidos guardam-se como texto separado por vírgulas (ids). */
export const splitValues = (value: string) => value.split(",").filter(Boolean);

/**
 * Lista de escolha múltipla com pesquisa e "Selecionar todas". Opções em
 * `disabled` aparecem indisponíveis com o motivo (ex.: "já no plano").
 */
export function MultiSelectField({
  id,
  options,
  value,
  disabled,
  loading,
  disabledReasons = {},
  onChange,
}: {
  id: string;
  options: SelectOption[];
  value: string;
  disabled: boolean;
  loading?: boolean;
  /** valor → motivo por que não se pode escolher. */
  disabledReasons?: Record<string, string>;
  onChange: (value: string) => void;
}) {
  const [query, setQuery] = useState("");
  // Uma opção que ficou indisponível (ex.: mudou a classe) deixa de contar.
  const selected = new Set(splitValues(value).filter((v) => !disabledReasons[v]));
  const term = query.trim().toLocaleLowerCase("pt");
  const visible = options.filter((o) => !term || o.label.toLocaleLowerCase("pt").includes(term));
  const selectable = visible.filter((o) => !disabledReasons[o.value]);
  const allVisibleSelected = selectable.length > 0 && selectable.every((o) => selected.has(o.value));

  const emit = (next: Set<string>) => onChange([...next].join(","));
  const toggle = (option: string, checked: boolean) => {
    const next = new Set(selected);
    if (checked) next.add(option);
    else next.delete(option);
    emit(next);
  };
  const toggleVisible = () => {
    const next = new Set(selected);
    for (const o of selectable) {
      if (allVisibleSelected) next.delete(o.value);
      else next.add(o.value);
    }
    emit(next);
  };

  return (
    <div id={id} className="overflow-hidden rounded-[8px] border border-[#DEDEE6]">
      <div className="flex items-center gap-2 border-b border-[#DEDEE6] px-3">
        <Search className="size-4 shrink-0 text-[#A098AE]" aria-hidden />
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Pesquisar disciplina"
          aria-label="Pesquisar nas opções"
          disabled={disabled || loading}
          className="h-10 w-full bg-transparent text-sm outline-none placeholder:text-[#999999]"
        />
      </div>

      <div className="flex items-center justify-between gap-2 bg-[#FAFAFB] px-3 py-2 text-xs">
        <span className="font-semibold text-[#373737]">
          {selected.size === 0
            ? "Nenhuma selecionada"
            : `${selected.size} ${selected.size === 1 ? "selecionada" : "selecionadas"}`}
        </span>
        <div className="flex items-center gap-3">
          {selected.size > 0 && (
            <button
              type="button"
              onClick={() => emit(new Set())}
              disabled={disabled}
              className="font-medium text-[#999999] hover:text-[#373737] disabled:opacity-50"
            >
              Limpar
            </button>
          )}
          <button
            type="button"
            onClick={toggleVisible}
            disabled={disabled || selectable.length === 0}
            className="font-semibold text-primary hover:underline disabled:opacity-50 disabled:no-underline"
          >
            {allVisibleSelected ? "Desmarcar todas" : term ? "Selecionar as encontradas" : "Selecionar todas"}
          </button>
        </div>
      </div>

      <ul className="max-h-56 overflow-y-auto py-1" role="group" aria-label="Opções">
        {loading && <li className="px-3 py-2 text-sm text-[#999999]">A carregar...</li>}
        {!loading && visible.length === 0 && (
          <li className="px-3 py-2 text-sm text-[#999999]">
            {options.length === 0 ? "Sem opções." : `Nenhuma opção para "${query}".`}
          </li>
        )}
        {visible.map((option) => {
          const reason = disabledReasons[option.value];
          const checkboxId = `${id}-${option.value}`;
          return (
            <li key={option.value}>
              <label
                htmlFor={checkboxId}
                className={cn(
                  "flex items-center gap-2.5 px-3 py-2 text-sm",
                  reason || disabled ? "cursor-not-allowed text-[#999999]" : "cursor-pointer hover:bg-[#F6F6F6]",
                )}
              >
                <Checkbox
                  id={checkboxId}
                  checked={Boolean(reason) || selected.has(option.value)}
                  disabled={disabled || Boolean(reason)}
                  onCheckedChange={(checked) => toggle(option.value, checked === true)}
                />
                <span className="flex-1">{option.label}</span>
                {reason && <span className="text-xs">{reason}</span>}
              </label>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
