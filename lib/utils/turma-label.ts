import type { Turma } from "@/services/turmas";

type TurmaLike = Pick<Turma, "nome"> &
  Partial<Pick<Turma, "school_class_nome" | "course_nome" | "school_year_label">>;

export function turmaClassNumber(t: TurmaLike, fallback?: number | null) {
  const value = Number(t.school_class_nome ?? fallback);
  return Number.isFinite(value) && value > 0 ? value : null;
}

export function turmaLabel(t: TurmaLike, { classNumber, course = true, year = true }: {
  classNumber?: number | null;
  course?: boolean;
  year?: boolean;
} = {}) {
  const numero = turmaClassNumber(t, classNumber);
  return [
    numero ? `${numero}.ª classe` : null,
    `Turma ${t.nome}`,
    course ? t.course_nome : null,
    year ? t.school_year_label : null,
  ]
    .filter(Boolean)
    .join(" · ");
}

export function compareTurmas(a: TurmaLike, b: TurmaLike) {
  return (
    (b.school_year_label ?? "").localeCompare(a.school_year_label ?? "") ||
    (turmaClassNumber(a) ?? 99) - (turmaClassNumber(b) ?? 99) ||
    a.nome.localeCompare(b.nome, "pt", { numeric: true }) ||
    (a.course_nome ?? "").localeCompare(b.course_nome ?? "", "pt")
  );
}
