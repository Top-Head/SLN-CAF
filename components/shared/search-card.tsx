"use client";

import { Search } from "lucide-react";
import { useId, useState } from "react";

type SearchCardProps = {
  placeholder: string;
  defaultValue?: string;
  onSearch: (query: string) => void;
};

export function SearchCard({
  placeholder,
  defaultValue = "",
  onSearch,
}: SearchCardProps) {
  const id = useId();
  const [value, setValue] = useState(defaultValue);

  return (
    <form
      data-tour="pesquisa"
      role="search"
      onSubmit={(event) => {
        event.preventDefault();
        onSearch(value.trim());
      }}
      className="flex min-h-[74px] items-end gap-3 rounded-lg border bg-card px-4 py-3.5 focus-within:border-primary/50 sm:items-center sm:gap-4 sm:px-6"
    >
      <div className="flex min-w-0 flex-1 flex-col gap-2.5">
        <label htmlFor={id} className="text-xs font-medium text-[#1e1e1e]">
          Pesquisa
        </label>
        <input
          id={id}
          type="search"
          value={value}
          onChange={(event) => setValue(event.target.value)}
          placeholder={placeholder}
          className="w-full bg-transparent text-sm outline-none placeholder:text-[#9e9e9e]"
        />
      </div>
      <button
        type="submit"
        aria-label="Pesquisar"
        className="flex size-11 shrink-0 items-center justify-center gap-2 rounded-md bg-[#1c1d26] text-sm font-medium text-white transition-colors hover:bg-[#1c1d26]/90 sm:h-[46px] sm:w-[130px]"
      >
        <Search className="size-4 sm:size-3.5" aria-hidden />
        <span className="hidden sm:inline">Pesquisar</span>
      </button>
    </form>
  );
}
