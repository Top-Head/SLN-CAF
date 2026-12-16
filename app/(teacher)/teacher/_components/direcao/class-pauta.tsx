"use client";

import { ClassReport } from "@/app/(admin)/pautas/_components/class-report";
import { directedTurmaLabel, useClassDirection } from "@/hooks/auth/use-directed-class";

export function ClassPauta() {
  const { turmas, loading, error } = useClassDirection();

  if (loading) {
    return (
      <p role="status" className="rounded-lg border bg-card px-6 py-12 text-center text-sm text-muted-foreground">
        A carregar as suas turmas…
      </p>
    );
  }
  if (error) {
    return (
      <p role="alert" className="rounded-lg border bg-card px-6 py-12 text-center text-sm text-red-600">
        {error}
      </p>
    );
  }

  return <ClassReport turmas={turmas.map((t) => ({ id: t.id, label: directedTurmaLabel(t) }))} />;
}
