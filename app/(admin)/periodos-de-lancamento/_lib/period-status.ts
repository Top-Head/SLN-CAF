import type { Tone } from "@/components/shared/tone";
import { day, daysBetween, formatShortDate, plural } from "@/lib/utils/format-date";
import type { LaunchPeriod, LaunchState } from "@/services/launch-periods";

/** Estado mostrado na interface: "A terminar" é um aberto com 2 dias ou menos. */
export type PeriodStatus = "open" | "ending" | "closed" | "scheduled" | "blocked" | "free";

/** Dias de prazo a partir dos quais passa a "A terminar". */
const ENDING_THRESHOLD = 2;

export const STATUS: Record<PeriodStatus, { label: string; tone: Tone }> = {
  open: { label: "Aberto", tone: "positive" },
  ending: { label: "A terminar", tone: "pending" },
  closed: { label: "Encerrado", tone: "neutral" },
  scheduled: { label: "Agendado", tone: "info" },
  blocked: { label: "Bloqueado", tone: "negative" },
  free: { label: "Sem prazo", tone: "primary" },
};

/** "2026-10-06" → data local (sem horas). */
export function parseDay(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  return day(y, m, d);
}

/** Data local → "2026-10-06", o formato da API e dos campos de data. */
export function toIsoDay(value: Date) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}`;
}

export const shortDate = (iso: string | null | undefined) => (iso ? formatShortDate(parseDay(iso)) : "—");

export function uiStatus(state: LaunchState, end: string | null, today: Date): PeriodStatus {
  if (state === "BLOQUEADO") return "blocked";
  if (state === "SEM_PRAZO") return "free";
  if (state === "AGENDADO") return "scheduled";
  if (state === "ENCERRADO") return "closed";
  if (end && daysBetween(today, parseDay(end)) <= ENDING_THRESHOLD) return "ending";
  return "open";
}

/** Estado de um prazo individual (mesmas regras que a API usa para lançar). */
export function periodState(
  period: Pick<LaunchPeriod, "data_inicio" | "data_fim" | "encerrado">,
  blocked: boolean,
  today: Date,
): LaunchState {
  if (blocked) return "BLOQUEADO";
  if (period.encerrado) return "ENCERRADO";
  if (daysBetween(today, parseDay(period.data_inicio)) > 0) return "AGENDADO";
  if (daysBetween(today, parseDay(period.data_fim)) < 0) return "ENCERRADO";
  return "ABERTO";
}

export function remainingLabel(status: PeriodStatus, start: string | null, end: string | null, today: Date) {
  if (status === "blocked") return "Lançamentos bloqueados";
  if (status === "free") return "Sem data limite";
  if (status === "scheduled" && start) {
    return `Abre em ${plural(daysBetween(today, parseDay(start)), "dia", "dias")}`;
  }
  if (!end) return "—";
  const left = daysBetween(today, parseDay(end));
  if (status === "closed") {
    if (left >= 0) return "Encerrado à mão";
    const ago = -left;
    return ago === 1 ? "Terminou ontem" : `Terminou há ${plural(ago, "dia", "dias")}`;
  }
  if (left === 0) return "Termina hoje";
  if (left === 1) return "Termina amanhã";
  return `Faltam ${plural(left, "dia", "dias")}`;
}

/** Descrição do âmbito de um prazo individual: "Matemática · 10.ª classe". */
export function scopeLabel(p: LaunchPeriod) {
  if (p.turma_disciplina_label) return p.turma_disciplina_label;
  return [
    p.subject_nome,
    p.school_class_numero ? `${p.school_class_numero}.ª classe` : null,
    p.teacher_nome ? `Prof. ${p.teacher_nome}` : null,
  ]
    .filter(Boolean)
    .join(" · ");
}

export const percent = (done: number, total: number) => (total > 0 ? Math.round((done / total) * 100) : 0);
