"use client";

import { Calendar, RefreshCw, School } from "lucide-react";
import Link from "next/link";

import { FilterSelect } from "@/components/shared/filter-select";
import { directedTurmaLabel, useDirectedClass } from "@/hooks/auth/use-directed-class";
import { cn } from "@/lib/utils";
import type { Pauta } from "@/services/pautas";

const TRIMESTERS = [
  { value: "", label: "Trimestre em curso" },
  { value: "1", label: "1.º trimestre" },
  { value: "2", label: "2.º trimestre" },
  { value: "3", label: "3.º trimestre" },
];

function Message({ children, tone = "neutral" }: { children: React.ReactNode; tone?: "neutral" | "error" }) {
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={cn(
        "flex flex-col items-center gap-3 rounded-lg border bg-card px-6 py-12 text-center text-sm",
        tone === "error" ? "text-red-600" : "text-muted-foreground",
      )}
    >
      {children}
    </div>
  );
}

export function DirectionScope({
  title,
  children,
}: {
  title: string;
  children: (pauta: Pauta, refresh: () => void) => React.ReactNode;
}) {
  const direction = useDirectedClass();

  if (direction.loading) return <Message>A carregar as suas turmas…</Message>;
  if (!direction.isDirector) {
    return (
      <Message tone={direction.error ? "error" : "neutral"}>
        {direction.error ?? (
          <>
            <span>Não é director de nenhuma turma neste ano letivo.</span>
            <span className="text-xs">
              A direcção pedagógica atribui o director de cada turma em Gestão académica.
            </span>
          </>
        )}
        <Link href="/teacher/dashboard" className="text-[13px] font-semibold text-primary hover:underline">
          Voltar ao dashboard
        </Link>
      </Message>
    );
  }

  const { turmas, turma, pauta, pautaError, pending } = direction;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center gap-3 print:hidden">
        <div className="flex min-w-[min(100%,16rem)] flex-1 flex-col gap-1">
          <h1 className="font-sans text-lg font-semibold">{title}</h1>
          <p className="text-xs text-muted-foreground">
            {pauta
              ? `${pauta.turma.classe}.ª ${pauta.turma.nome} · ${pauta.turma.curso} · ${pauta.trimester.numero}.º trimestre ${pauta.turma.ano_letivo}`
              : "Consulta só de leitura das notas da turma que dirige"}
          </p>
        </div>
        {turmas.length > 1 && (
          <FilterSelect
            label="Turma"
            icon={School}
            value={turma?.id ?? ""}
            options={turmas.map((t) => ({ value: t.id, label: directedTurmaLabel(t) }))}
            onChange={direction.setTurma}
          />
        )}
        <FilterSelect
          label="Trimestre"
          icon={Calendar}
          value={direction.trimestre ? String(direction.trimestre) : ""}
          options={TRIMESTERS}
          onChange={(value) => direction.setTrimestre(value ? Number(value) : undefined)}
        />
        <button
          type="button"
          onClick={direction.refresh}
          disabled={pending}
          className="flex h-10 items-center gap-2 rounded-md border bg-card pr-4 pl-3.5 text-[13px] transition-colors hover:bg-muted disabled:opacity-50"
        >
          <RefreshCw className={cn("size-4 text-muted-foreground", pending && "animate-spin")} />
          Atualizar
        </button>
      </div>

      {pending && !pauta ? (
        <Message>A carregar os dados da turma…</Message>
      ) : pautaError || !pauta ? (
        <Message tone="error">{pautaError ?? "Não foi possível carregar os dados da turma."}</Message>
      ) : (
        children(pauta, direction.refresh)
      )}
    </div>
  );
}
