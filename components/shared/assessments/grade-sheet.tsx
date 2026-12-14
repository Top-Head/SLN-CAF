"use client";

import { ChevronDown, Save, Search, Undo2 } from "lucide-react";
import Link from "next/link";
import { useState, type ReactNode } from "react";

import { formatDecimal, isDecimal, toDecimal } from "@/components/shared/assessments/labels";
import { useAllGrades } from "@/hooks/assessments/use-grades";
import { useAllClassRules } from "@/hooks/assessments/use-class-rules";
import { useAllGradingScales } from "@/hooks/assessments/use-grading-scales";
import { useAllTrimesters } from "@/hooks/assessments/use-trimesters";
import { useMiniPauta } from "@/hooks/teacher-dashboard/use-mini-pauta";
import { network } from "@/lib/offline";
import { notify } from "@/lib/notify";
import { cn } from "@/lib/utils";
import { matchesSearch } from "@/lib/utils/matches-search";
import type { Grade, GradeComponent } from "@/services/grades";
import type { MiniPautaStudent } from "@/services/mini-pautas";
import { gradesStore } from "@/stores/use-grades.store";
import { miniPautasStore } from "@/stores/use-mini-pautas.store";
import { compareText } from "@/lib/utils/compare-text";

import { useLaunchWindow } from "./use-launch-window";

const COMPONENTS: { key: GradeComponent; field: "mac" | "pp" | "pt"; label: string; hint: string }[] = [
  { key: "MAC", field: "mac", label: "MAC", hint: "Aval. contínua" },
  { key: "PP", field: "pp", label: "PP", hint: "Prova professor" },
  { key: "PT", field: "pt", label: "PT", hint: "Prova trimestre" },
];

type Edits = Record<string, Partial<Record<GradeComponent, string>>>;

const selectClass =
  "h-10 appearance-none rounded-md border bg-card pr-8 pl-3 text-[13px] text-foreground transition-colors hover:bg-muted focus:outline-none focus:ring-1 focus:ring-ring";

const asText = (value: string | null) => (value === null ? "" : formatDecimal(value));

/** Uma turma-disciplina que a folha pode abrir. */
export type GradeSheetOption = {
  /** ID da turma-disciplina. */
  id: string;
  turma: string;
  disciplina: string;
  classe: number;
  /** "2026/2027" */
  ano_letivo: string;
  professor?: string;
};

type GradeSheetProps = {
  options: GradeSheetOption[];
  status: "idle" | "loading" | "success" | "error";
  error?: string | null;
  initialTurmaDisciplina?: string;
  /** Mostrado quando não há nenhuma turma-disciplina para escolher. */
  noOptionsMessage: string;
  /** Ligação para a mini-pauta (o professor tem uma página própria). */
  miniPautaHref?: (turmaDisciplinaId: string) => string;
  /** Em vez da ligação: abre a mini-pauta noutra aba da mesma página. */
  onOpenMiniPauta?: (turmaDisciplinaId: string) => void;
  /** Avisa o pai da turma-disciplina escolhida (ex.: para a mini-pauta mostrar a mesma). */
  onTurmaDisciplinaChange?: (turmaDisciplinaId: string) => void;
  /** Filtros que estreitam `options` (ex.: na direcção). */
  toolbar?: ReactNode;
  /** Professor: fora do prazo de lançamento a folha fica só de leitura. */
  enforceDeadlines?: boolean;
};

type View = "all" | "pending";

/**
 * Folha de lançamento de uma turma-disciplina: alunos da mini-pauta da API,
 * MAC/PP/PT editáveis e guardadas (também offline) em `/api/avaliacoes/grades/`.
 */
export function GradeSheet({
  options: rawOptions,
  status: optionsStatus,
  error: optionsError,
  initialTurmaDisciplina,
  noOptionsMessage,
  miniPautaHref,
  onOpenMiniPauta,
  onTurmaDisciplinaChange,
  toolbar,
  enforceDeadlines = false,
}: GradeSheetProps) {
  const trimesters = useAllTrimesters();
  const grades = useAllGrades();
  const classRules = useAllClassRules();
  const scales = useAllGradingScales();
  const [selectedId, setSelectedId] = useState(initialTurmaDisciplina ?? "");
  const [selectedTrimester, setSelectedTrimester] = useState<number | null>(null);
  const [edits, setEdits] = useState<Edits>({});
  const [saving, setSaving] = useState(false);
  const [query, setQuery] = useState("");
  const [view, setView] = useState<View>("all");

  const options = [...rawOptions].sort(
    (a, b) =>
      a.classe - b.classe ||
      compareText(a.turma, b.turma, "pt", { numeric: true }) ||
      compareText(a.disciplina, b.disciplina, "pt"),
  );
  const current = options.find((o) => o.id === selectedId) ?? options[0] ?? null;
  const turmaDisciplinaId = current?.id ?? "";

  const yearTrimesters = trimesters.items
    .filter((t) => {
      const d = t.school_year_detail;
      return !current?.ano_letivo || !d || `${d.ano_inicio}/${d.ano_fim}` === current.ano_letivo;
    })
    .sort((a, b) => a.numero - b.numero);
  const openTrimester = yearTrimesters.find((t) => t.status !== "FECHADO");
  const numero = selectedTrimester ?? openTrimester?.numero ?? null;
  const trimester = yearTrimesters.find((t) => t.numero === numero) ?? null;
  const closed = trimester?.status === "FECHADO";
  const launch = useLaunchWindow(trimester?.id, turmaDisciplinaId);
  // Fora do prazo só os professores ficam bloqueados; a direcção pode corrigir.
  const locked = closed || (enforceDeadlines && launch.locked);

  const { miniPauta, status, error, fallback } = useMiniPauta(
    turmaDisciplinaId
      ? { turma_disciplina_id: turmaDisciplinaId, trimestre: numero ?? undefined }
      : null,
  );
  const allStudents: MiniPautaStudent[] = miniPauta?.alunos ?? [];
  // Ano de início da turma, para escolher a regra em vigor. Sem ano conhecido
  // vale a regra mais recente. (Não usar `new Date()` aqui: a página é
  // pré-renderizada e o Next recusa ler a hora durante o render.)
  const startYear = Number(current?.ano_letivo?.split("/")[0]) || Number.POSITIVE_INFINITY;
  const inForce = <R extends { effective_from?: number }>(rules: R[]) =>
    rules
      .filter((r) => (r.effective_from ?? 0) <= startYear)
      .sort((a, b) => (b.effective_from ?? 0) - (a.effective_from ?? 0))[0];
  const classRule = current
    ? inForce(classRules.items.filter((r) => r.school_class_numero === current.classe))
    : undefined;
  const scale = current
    ? inForce(scales.items.filter((s) => s.class_min <= current.classe && current.classe <= s.class_max))
    : undefined;
  const max = scale ? Number(scale.max_value) : (current?.classe ?? 7) <= 6 ? 10 : 20;
  const passing = scale ? Number(scale.passing_value) : max / 2;
  const ptDisabled = classRule
    ? classRule.pt_disabled_trimester != null && classRule.pt_disabled_trimester === numero
    : (current?.classe === 6 || current?.classe === 9) && numero === 3;
  const isDisabled = (component: GradeComponent) => component === "PT" && ptDisabled;

  const deletedLocally = (enrollment: string, component: GradeComponent) =>
    grades.deleted.some(
      (g) =>
        g.enrollment === enrollment &&
        g.turma_disciplina === turmaDisciplinaId &&
        g.trimester === trimester?.id &&
        (g.component ?? "MAC") === component,
    );

  const existing = (enrollment: string, component: GradeComponent): Grade | undefined =>
    grades.items.find(
      (g) =>
        g.enrollment === enrollment &&
        g.turma_disciplina === turmaDisciplinaId &&
        g.trimester === trimester?.id &&
        (g.component ?? "MAC") === component,
    );

  const valueOf = (student: MiniPautaStudent, component: (typeof COMPONENTS)[number]) => {
    const edited = edits[student.enrollment_id]?.[component.key];
    if (edited !== undefined) return edited;
    const local = existing(student.enrollment_id, component.key);
    if (local) return asText(local.value);
    if (deletedLocally(student.enrollment_id, component.key)) return "";
    return asText(student[component.field]);
  };

  const changes = Object.entries(edits).flatMap(([enrollment, byComponent]) =>
    Object.entries(byComponent).map(([component, value]) => ({
      enrollment,
      component: component as GradeComponent,
      value: value.trim(),
    })),
  );
  const missingOf = (student: MiniPautaStudent) =>
    COMPONENTS.filter((c) => !isDisabled(c.key) && valueOf(student, c).trim() === "").length;
  const pendingCount = allStudents.filter((s) => missingOf(s) > 0).length;
  const students = allStudents.filter(
    (s) =>
      matchesSearch(query, s.aluno, s.numero_processo) && (view === "all" || missingOf(s) > 0),
  );
  const invalid = changes.filter(
    (c) => c.value !== "" && (!isDecimal(c.value) || Number(toDecimal(c.value)) > max),
  );

  function setValue(enrollment: string, component: GradeComponent, value: string) {
    setEdits((all) => ({ ...all, [enrollment]: { ...all[enrollment], [component]: value } }));
  }

  function select(next: { id?: string; trimester?: number | null }) {
    if (changes.length > 0 && !window.confirm("Há notas por guardar. Descartar as alterações?")) {
      return;
    }
    if (next.id !== undefined) {
      setSelectedId(next.id);
      onTurmaDisciplinaChange?.(next.id);
    }
    if (next.trimester !== undefined) setSelectedTrimester(next.trimester);
    setEdits({});
  }

  async function save() {
    if (!trimester) {
      notify.warning("Não há trimestre criado para este ano letivo. Peça à direcção para o abrir.");
      return;
    }
    if (invalid.length > 0) {
      notify.error(`Há ${invalid.length} nota(s) inválida(s): use valores de 0 a ${max}, com até duas casas decimais.`);
      return;
    }

    setSaving(true);
    let saved = 0;
    const failures: string[] = [];

    for (const change of changes) {
      const grade = existing(change.enrollment, change.component);
      const decimal = toDecimal(change.value);
      try {
        if (grade && decimal === null) {
          await gradesStore.remove(grade.id);
        } else if (grade && decimal !== null) {
          if (Number(grade.value) === Number(decimal)) continue;
          await gradesStore.update(grade.id, { value: decimal });
        } else if (decimal !== null) {
          await gradesStore.create({
            enrollment: change.enrollment,
            turma_disciplina: turmaDisciplinaId,
            trimester: trimester.id,
            component: change.component,
            value: decimal,
          });
        } else {
          continue;
        }
        saved += 1;
      } catch (cause) {
        const name = allStudents.find((s) => s.enrollment_id === change.enrollment)?.aluno ?? "aluno";
        failures.push(
          `${change.component} de ${name}: ${cause instanceof Error ? cause.message : "erro"}`,
        );
      }
    }

    void Promise.all([gradesStore.invalidate(), miniPautasStore.invalidate()]);
    setSaving(false);

    if (failures.length === 0) {
      setEdits({});
      const what = saved === 1 ? "1 nota guardada" : `${saved} notas guardadas`;
      if (network.isOnline()) notify.success(`${what}.`);
      else notify.info(`${what} neste dispositivo. Serão enviadas quando a ligação voltar.`);
    } else {
      notify.error(
        `${failures.length} nota(s) não foram guardadas. ${failures[0]}${failures.length > 1 ? " …" : ""}`,
      );
      if (saved > 0) notify.success(`${saved} nota(s) guardadas.`);
    }
  }

  const loading = optionsStatus === "loading" || optionsStatus === "idle" || status === "loading";

  const emptyMessage = loading
    ? "A carregar os estudantes..."
    : options.length === 0
      ? noOptionsMessage
      : allStudents.length > 0
        ? query
          ? `Nenhum estudante corresponde a "${query}".`
          : "Todos os estudantes têm as notas preenchidas."
        : "Esta turma ainda não tem estudantes com matrícula ativa. A direcção tem de matricular os alunos na turma.";

  const gradeInput = (student: (typeof students)[number], c: (typeof COMPONENTS)[number], size: string) => {
    const value = valueOf(student, c);
    const edited = edits[student.enrollment_id]?.[c.key] !== undefined;
    const bad = value.trim() !== "" && (!isDecimal(value) || Number(toDecimal(value)) > max);
    return (
      <input
        value={value}
        onChange={(event) => setValue(student.enrollment_id, c.key, event.target.value)}
        disabled={locked || saving || isDisabled(c.key)}
        title={isDisabled(c.key) ? "PT não se aplica neste trimestre" : undefined}
        inputMode="decimal"
        maxLength={5}
        aria-label={`${c.label} de ${student.aluno}`}
        aria-invalid={bad || undefined}
        placeholder="—"
        className={cn(
          size,
          "rounded-md border bg-card text-center text-[13px] outline-none focus:border-primary disabled:bg-muted",
          edited && "border-info bg-info-soft",
          bad && "border-negative bg-negative-soft text-negative",
        )}
      />
    );
  };

  return (
    <div className="flex flex-col gap-6 max-sm:pb-20">
      {toolbar}
      <section className="flex flex-col gap-3 rounded-lg border bg-card px-4 py-4 sm:flex-row sm:flex-wrap sm:items-end sm:px-6">
        <label className="relative flex min-w-0 flex-1 flex-col gap-2 sm:min-w-[240px]">
          <span className="text-xs font-medium text-[#1e1e1e]">Turma e disciplina</span>
          <select
            value={turmaDisciplinaId}
            onChange={(event) => select({ id: event.target.value, trimester: null })}
            disabled={options.length === 0}
            className={selectClass}
          >
            {options.length === 0 && <option value="">Sem turmas para mostrar</option>}
            {options.map((o) => (
              <option key={o.id} value={o.id}>
                {o.classe}.ª {o.turma} · {o.disciplina} ({o.ano_letivo})
                {o.professor ? ` · ${o.professor}` : ""}
              </option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute right-2.5 bottom-3 size-4 text-muted-foreground" />
        </label>

        <label className="relative flex min-w-0 flex-col gap-2 sm:min-w-[200px]">
          <span className="text-xs font-medium text-[#1e1e1e]">Trimestre</span>
          <select
            value={numero ?? ""}
            onChange={(event) => select({ trimester: Number(event.target.value) })}
            disabled={yearTrimesters.length === 0}
            className={selectClass}
          >
            {yearTrimesters.length === 0 && <option value="">Sem trimestres criados</option>}
            {yearTrimesters.map((t) => (
              <option key={t.id} value={t.numero}>
                {t.numero}.º Trimestre{t.status === "FECHADO" ? " (fechado)" : ""}
              </option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute right-2.5 bottom-3 size-4 text-muted-foreground" />
        </label>

        <div className="fixed inset-x-0 bottom-0 z-20 flex gap-2 border-t bg-card/95 px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[0_-4px_12px_rgb(0_0_0/0.06)] backdrop-blur sm:static sm:border-0 sm:bg-transparent sm:p-0 sm:shadow-none">
          <button
            type="button"
            onClick={() => setEdits({})}
            disabled={changes.length === 0 || saving}
            className="flex h-11 flex-1 items-center justify-center gap-2 rounded-md border bg-card px-3.5 text-[13px] transition-colors hover:bg-muted disabled:opacity-50 sm:h-10 sm:flex-none"
          >
            <Undo2 className="size-4 text-muted-foreground" />
            Descartar
          </button>
          <button
            type="button"
            onClick={() => void save()}
            disabled={changes.length === 0 || saving || locked}
            className="flex h-11 flex-[2] items-center justify-center gap-2 rounded-md bg-primary px-4 text-[13px] font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-50 sm:h-10 sm:flex-none"
          >
            <Save className="size-4" />
            {saving ? "A guardar..." : `Guardar${changes.length ? ` (${changes.length})` : ""}`}
          </button>
        </div>
      </section>

{fallback && (
        <p role="status" className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-700">
          A mini-pauta da API está indisponível (erro no servidor). A lista abaixo vem das
          matrículas e das notas lançadas; a MT e o resultado aparecem quando a API voltar.
        </p>
      )}
      {(error || optionsError) && (
        <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-600">
          {error ?? optionsError}
        </p>
      )}
      {closed && (
        <p className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-700">
          Este trimestre está fechado: as notas só podem ser consultadas.
        </p>
      )}
      {!closed && launch.message && (
        <p
          className={cn(
            "rounded-md px-3 py-2 text-sm",
            launch.locked ? "bg-amber-50 text-amber-700" : "bg-sky-50 text-sky-700",
          )}
        >
          {launch.message}
          {launch.locked && !enforceDeadlines && " Como direcção, pode corrigir as notas na mesma."}
        </p>
      )}
      {!trimester && trimesters.status === "success" && current && (
        <p className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-700">
          Ainda não existe nenhum trimestre para {current.ano_letivo}. A direcção tem de o criar em
          Períodos de lançamento antes de lançar notas.
        </p>
      )}

      <section className="overflow-hidden rounded-lg border bg-card">
        <header className="flex flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <div>
            <h2 className="font-sans text-[15px] font-semibold">
              {miniPauta?.titulo || (current ? `${current.disciplina} · ${current.turma}` : "Folha de lançamento")}
            </h2>
            <p className="text-xs text-muted-foreground">
              Notas de 0 a {max} · a API arredonda o valor (ex.: 14,4 → 14) · deixe vazio
              para apagar uma nota · MT calculada pela API
              {ptDisabled && ` · PT não se aplica no ${numero}.º trimestre desta classe`}
            </p>
          </div>
          {current && onOpenMiniPauta ? (
            <button
              type="button"
              onClick={() => {
                if (changes.length > 0 && !window.confirm("Há notas por guardar. Descartar as alterações?")) return;
                onOpenMiniPauta(current.id);
              }}
              className="text-[13px] font-medium text-primary hover:underline"
            >
              Ver mini-pauta
            </button>
          ) : (
            current && miniPautaHref && (
              <Link href={miniPautaHref(current.id)} className="text-[13px] font-medium text-primary hover:underline">
                Ver mini-pauta
              </Link>
            )
          )}
        </header>
        <div className="flex flex-col gap-3 border-t px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="flex gap-1 rounded-md bg-muted p-1 text-[13px]" role="tablist" aria-label="Estudantes a mostrar">
            {([
              ["all", `Todos (${allStudents.length})`],
              ["pending", `Com notas em falta (${pendingCount})`],
            ] as const).map(([key, label]) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={view === key}
                onClick={() => setView(key)}
                className={cn(
                  "rounded px-3 py-1.5 transition-colors",
                  view === key ? "bg-card font-medium shadow-sm" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {label}
              </button>
            ))}
          </div>
          <label className="relative sm:w-72">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Pesquisar estudante ou n.º de processo"
              aria-label="Pesquisar estudante"
              className="h-9 w-full rounded-md border bg-card pr-3 pl-9 text-[13px] outline-none focus:border-primary"
            />
          </label>
        </div>
        <ul className="flex flex-col gap-3 border-t p-3 md:hidden">
          {students.map((student) => (
            <li key={student.enrollment_id} className="rounded-lg border p-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[14px] font-semibold">
                    <span className="mr-1.5 text-xs font-normal text-muted-foreground">
                      {String(student.numero).padStart(2, "0")}
                    </span>
                    {student.aluno}
                  </p>
                  <p className="text-[11px] text-muted-foreground">{student.numero_processo}</p>
                </div>
                <p className="shrink-0 text-right text-[11px] text-muted-foreground">
                  MT
                  <span
                    className={cn(
                      "block text-base font-semibold text-foreground",
                      student.mt !== null && Number(student.mt) < passing && "text-negative",
                    )}
                  >
                    {student.mt === null ? "—" : formatDecimal(student.mt)}
                  </span>
                </p>
              </div>
              <div className="mt-3 grid grid-cols-3 gap-2">
                {COMPONENTS.map((c) => (
                  <label key={c.key} className="flex flex-col gap-1 text-center">
                    <span className="text-[11px] font-medium text-muted-foreground">{c.label}</span>
                    {gradeInput(student, c, "h-11 w-full")}
                  </label>
                ))}
              </div>
            </li>
          ))}
          {students.length === 0 && (
            <li className="rounded-lg border border-dashed px-4 py-8 text-center text-sm text-muted-foreground">
              {emptyMessage}
            </li>
          )}
        </ul>

        <div className="hidden overflow-x-auto border-t md:block">
          <table className="w-full min-w-[640px] text-left text-[13px]">
            <thead className="bg-table-head text-[11px] text-muted-foreground uppercase">
              <tr>
                <th className="w-12 px-4 py-2.5 font-medium">N.º</th>
                <th className="px-4 py-2.5 font-medium">Estudante</th>
                {COMPONENTS.map((c) => (
                  <th key={c.key} className="w-28 px-2 py-2.5 text-center font-medium">
                    {c.label}
                    <span className="block text-[9px] font-normal normal-case">{c.hint}</span>
                  </th>
                ))}
                <th className="w-20 px-4 py-2.5 text-center font-medium">MT</th>
              </tr>
            </thead>
            <tbody>
              {students.map((student) => (
                <tr key={student.enrollment_id} className="border-t">
                  <td className="px-4 py-2 text-xs text-muted-foreground">
                    {String(student.numero).padStart(2, "0")}
                  </td>
                  <td className="px-4 py-2">
                    <span className="font-medium">{student.aluno}</span>
                    <span className="block text-[11px] text-muted-foreground">{student.numero_processo}</span>
                  </td>
                  {COMPONENTS.map((c) => (
                    <td key={c.key} className="px-2 py-2 text-center">
                      {gradeInput(student, c, "h-9 w-20")}
                    </td>
                  ))}
                  <td className="px-4 py-2 text-center font-semibold">
                    {student.mt === null ? (
                      <span className="text-muted-foreground">—</span>
                    ) : (
                      <span className={Number(student.mt) < passing ? "text-negative" : ""}>
                        {formatDecimal(student.mt)}
                      </span>
                    )}
                  </td>
                </tr>
              ))}
              {students.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-muted-foreground">
                    {emptyMessage}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
