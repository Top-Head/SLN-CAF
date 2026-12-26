"use client";

import { CalendarDays, FileSpreadsheet, Layers, School, Search, UserMinus, UserPlus } from "lucide-react";
import { useState } from "react";

import { StudentImportDialog } from "@/app/(admin)/estudantes/_components/student-import-dialog";
import { FilterSelect } from "@/components/shared/filter-select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useAllEnrollments } from "@/hooks/academic/use-enrollments";
import { useAllSchoolClasses } from "@/hooks/academic/use-school-classes";
import { useAllSchoolYears } from "@/hooks/academic/use-school-years";
import { useStudentOptions } from "@/hooks/academic/use-student-options";
import { useAllTurmas } from "@/hooks/academic/use-turmas";
import { errorMessage, notify } from "@/lib/notify";
import { compareText } from "@/lib/utils/compare-text";
import { matchesSearch } from "@/lib/utils/matches-search";
import { compareTurmas, turmaLabel } from "@/lib/utils/turma-label";
import type { Enrollment } from "@/services/enrollments";
import type { Student, StudentGender } from "@/services/students";
import type { Turma } from "@/services/turmas";
import { enrollmentsStore } from "@/stores/use-enrollments.store";
import { studentOptionsStore } from "@/stores/use-student-options.store";

const isActive = (e: Enrollment) => (e.status ?? "ATIVA") === "ATIVA";

export function TurmaStudentsManager() {
  const years = useAllSchoolYears();
  const classes = useAllSchoolClasses();
  const turmas = useAllTurmas();
  const enrollments = useAllEnrollments();
  const students = useStudentOptions();

  const [yearId, setYearId] = useState("");
  const [classId, setClassId] = useState("");
  const [turmaId, setTurmaId] = useState("");
  const [query, setQuery] = useState("");
  const [addOpen, setAddOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [removingId, setRemovingId] = useState<string | null>(null);

  const sortedYears = [...years.items].sort((a, b) => b.ano_inicio - a.ano_inicio);
  const year = sortedYears.find((y) => y.id === yearId) ?? sortedYears[0];
  const classNumber = (t: Turma) => classes.items.find((c) => c.id === t.school_class)?.numero;
  const inYear = [...turmas.items].filter((t) => t.school_year === year?.id).sort(compareTurmas);
  const classOptions = [...classes.items]
    .filter((c) => inYear.some((t) => t.school_class === c.id))
    .sort((a, b) => a.numero - b.numero);
  const inClass = inYear.filter((t) => !classId || t.school_class === classId);
  const turma = inClass.find((t) => t.id === turmaId) ?? inClass[0];

  const roster = enrollments.items
    .filter((e) => turma && e.turma === turma.id && isActive(e))
    .sort(
      (a, b) =>
        (a.numero_ordem ?? 9999) - (b.numero_ordem ?? 9999) || compareText(a.student_nome, b.student_nome, "pt"),
    );
  const visible = roster.filter((e) => matchesSearch(query, e.student_nome, e.student_numero_processo));
  const studentById = new Map(students.items.map((s) => [s.id, s]));
  const enrolledThisYear = new Set(
    enrollments.items.filter((e) => e.school_year === year?.id && isActive(e)).map((e) => e.student),
  );
  const loading = [years, classes, turmas, enrollments].some((r) => r.status === "loading");

  async function remove(enrollment: Enrollment) {
    if (
      !window.confirm(
        `Remover ${enrollment.student_nome} da turma? Deixa de aparecer nas mini-pautas e na pauta desta turma.`,
      )
    ) {
      return;
    }
    setRemovingId(enrollment.id);
    try {
      await enrollmentsStore.remove(enrollment.id);
      notify.success(`${enrollment.student_nome} removido da turma.`);
    } catch (cause) {
      notify.error(cause, "Não foi possível remover o estudante.");
    } finally {
      setRemovingId(null);
    }
  }

  const buttonClass =
    "flex h-10 items-center gap-2 rounded-md border bg-card pr-4 pl-3.5 text-[13px] font-medium transition-colors hover:bg-muted disabled:opacity-50";

  return (
    <div className="flex flex-col gap-4">
      <section className="flex flex-col gap-4 rounded-lg border bg-card p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex flex-col gap-1">
            <h2 className="text-[15px] font-semibold">Alunos por turma</h2>
            <p className="max-w-2xl text-xs text-muted-foreground">
              Importe a lista nominal de cada turma: os estudantes ficam logo prontos para o lançamento de notas. Use
              Adicionar ou Remover só para corrigir lapsos. Quem não tiver nenhuma nota num trimestre aparece como
              desistente na pauta.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button data-tour="importar" type="button" onClick={() => setImportOpen(true)} className={buttonClass}>
              <FileSpreadsheet className="size-4 text-primary" />
              Importar lista nominal
            </button>
            <button
              data-tour="adicionar"
              type="button"
              onClick={() => setAddOpen(true)}
              disabled={!turma}
              className="flex h-10 items-center gap-2 rounded-md bg-primary pr-4 pl-3.5 text-[13px] font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-50"
            >
              <UserPlus className="size-4" />
              Adicionar estudante
            </button>
          </div>
        </div>

        <div data-tour="turma-escolha" className="grid gap-3 sm:grid-cols-3">
          <FilterSelect
            label="Ano letivo"
            icon={CalendarDays}
            value={year?.id ?? ""}
            onChange={(value) => {
              setYearId(value);
              setClassId("");
              setTurmaId("");
            }}
            options={sortedYears.map((y) => ({ value: y.id, label: `${y.ano_inicio}/${y.ano_fim}` }))}
            placeholder="Sem anos letivos"
          />
          <FilterSelect
            label="Classe"
            icon={Layers}
            value={classId || "all"}
            onChange={(value) => {
              setClassId(value === "all" ? "" : value);
              setTurmaId("");
            }}
            options={[
              { value: "all", label: "Todas as classes" },
              ...classOptions.map((c) => ({ value: c.id, label: `${c.numero}.ª classe` })),
            ]}
          />
          <FilterSelect
            label="Turma"
            icon={School}
            value={turma?.id ?? ""}
            onChange={setTurmaId}
            options={inClass.map((t) => ({ value: t.id, label: turmaLabel(t, { classNumber: classNumber(t) }) }))}
            placeholder="Sem turmas"
            disabled={inClass.length === 0}
          />
        </div>
      </section>

      <section className="overflow-hidden rounded-lg border bg-card">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-3">
          <p className="text-[13px] font-medium">
            {turma ? turmaLabel(turma, { classNumber: classNumber(turma) }) : "Nenhuma turma"}
            <span className="ml-2 text-xs font-normal text-muted-foreground">
              {roster.length} {roster.length === 1 ? "estudante" : "estudantes"}
            </span>
          </p>
          <label className="flex h-9 w-full items-center gap-2 rounded-md border bg-card px-3 sm:w-64">
            <Search className="size-4 shrink-0 text-muted-foreground" />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Pesquisar nesta turma"
              className="w-full bg-transparent text-xs outline-none placeholder:text-muted-foreground"
            />
          </label>
        </div>

        <div className="overflow-x-auto px-2 sm:px-4">
          <Table className="text-[13px]">
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="w-14 text-[11px]">N.º</TableHead>
                <TableHead className="text-[11px]">ESTUDANTE</TableHead>
                <TableHead className="w-24 text-[11px]">SEXO</TableHead>
                <TableHead className="w-24 text-right text-[11px]" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {visible.map((enrollment, index) => (
                <TableRow key={enrollment.id}>
                  <TableCell className="text-xs text-muted-foreground">
                    {String(enrollment.numero_ordem ?? index + 1).padStart(2, "0")}
                  </TableCell>
                  <TableCell>
                    <span className="flex flex-col">
                      <span className="font-medium">{enrollment.student_nome}</span>
                      <span className="text-[11px] text-muted-foreground">{enrollment.student_numero_processo}</span>
                    </span>
                  </TableCell>
                  <TableCell className="text-xs">{studentById.get(enrollment.student)?.genero || "—"}</TableCell>
                  <TableCell className="text-right">
                    <button
                      type="button"
                      onClick={() => void remove(enrollment)}
                      disabled={removingId === enrollment.id}
                      className="inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium text-negative transition-colors hover:bg-negative-soft disabled:opacity-50"
                    >
                      <UserMinus className="size-4" />
                      Remover
                    </button>
                  </TableCell>
                </TableRow>
              ))}
              {visible.length === 0 && (
                <TableRow className="hover:bg-transparent">
                  <TableCell colSpan={4} className="h-24 text-center text-muted-foreground">
                    {loading
                      ? "A carregar…"
                      : !turma
                        ? "Não há turmas neste ano letivo. Importe a lista nominal para criar a turma."
                        : roster.length === 0
                          ? "Esta turma ainda não tem estudantes. Importe a lista nominal."
                          : "Nenhum estudante corresponde à pesquisa."}
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </section>

      {turma && (
        <AddStudentDialog
          key={addOpen ? `open-${turma.id}` : "closed"}
          open={addOpen}
          onOpenChange={setAddOpen}
          turma={turma}
          turmaName={turmaLabel(turma, { classNumber: classNumber(turma) })}
          nextNumber={Math.max(0, ...roster.map((e) => e.numero_ordem ?? 0)) + 1}
          candidates={students.items.filter((s) => !enrolledThisYear.has(s.id))}
        />
      )}

      <StudentImportDialog open={importOpen} onOpenChange={setImportOpen} onImported={() => undefined} />
    </div>
  );
}

type AddStudentDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  turma: Turma;
  turmaName: string;
  nextNumber: number;
  candidates: Student[];
};

function AddStudentDialog({ open, onOpenChange, turma, turmaName, nextNumber, candidates }: AddStudentDialogProps) {
  const [mode, setMode] = useState<"new" | "existing">("new");
  const [nome, setNome] = useState("");
  const [processo, setProcesso] = useState("");
  const [genero, setGenero] = useState<StudentGender | "">("");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<Student | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const matches = search.trim()
    ? candidates.filter((s) => matchesSearch(search, s.nome, s.numero_processo)).slice(0, 8)
    : [];

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    if (mode === "new" && (!nome.trim() || !processo.trim())) {
      return setError("Indique o nome e o n.º de processo.");
    }
    if (mode === "existing" && !selected) return setError("Escolha o estudante.");

    setPending(true);
    try {
      const student =
        mode === "new"
          ? await studentOptionsStore.create({
              nome: nome.trim(),
              numero_processo: processo.trim(),
              ...(genero ? { genero } : {}),
            })
          : selected!;
      await enrollmentsStore.create({
        student: student.id,
        turma: turma.id,
        school_year: turma.school_year,
        numero_ordem: nextNumber,
        status: "ATIVA",
      });
      notify.success(`${student.nome} adicionado à ${turmaName}.`);
      onOpenChange(false);
    } catch (cause) {
      setError(errorMessage(cause, "Não foi possível adicionar o estudante."));
    } finally {
      setPending(false);
    }
  }

  const input = "h-10 w-full rounded-md border bg-card px-3 text-sm outline-none focus:ring-2 focus:ring-ring";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={submit} className="flex flex-col gap-5">
          <DialogHeader>
            <DialogTitle>Adicionar estudante</DialogTitle>
            <DialogDescription>
              Acrescenta um estudante à {turmaName} com o n.º {nextNumber}. Fica logo disponível para o lançamento de
              notas.
            </DialogDescription>
          </DialogHeader>

          <div className="grid grid-cols-2 gap-1 rounded-md bg-muted p-1 text-[13px]">
            {(
              [
                ["new", "Estudante novo"],
                ["existing", "Já cadastrado"],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                onClick={() => {
                  setMode(value);
                  setError(null);
                }}
                className={`h-8 rounded font-medium ${mode === value ? "bg-card shadow-sm" : "text-muted-foreground"}`}
              >
                {label}
              </button>
            ))}
          </div>

          {mode === "new" ? (
            <div className="flex flex-col gap-3">
              <label className="flex flex-col gap-1.5 text-[13px] font-medium">
                Nome completo
                <input value={nome} onChange={(e) => setNome(e.target.value)} className={input} autoFocus />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="flex flex-col gap-1.5 text-[13px] font-medium">
                  N.º de processo
                  <input value={processo} onChange={(e) => setProcesso(e.target.value)} className={input} />
                </label>
                <label className="flex flex-col gap-1.5 text-[13px] font-medium">
                  Sexo
                  <select
                    value={genero}
                    onChange={(e) => setGenero(e.target.value as StudentGender | "")}
                    className={input}
                  >
                    <option value="">—</option>
                    <option value="Masculino">Masculino</option>
                    <option value="Feminino">Feminino</option>
                  </select>
                </label>
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              <label className="flex flex-col gap-1.5 text-[13px] font-medium">
                Pesquisar por nome ou n.º de processo
                <input
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setSelected(null);
                  }}
                  className={input}
                  autoFocus
                />
              </label>
              <ul className="flex max-h-56 flex-col gap-1 overflow-y-auto">
                {matches.map((s) => (
                  <li key={s.id}>
                    <button
                      type="button"
                      onClick={() => setSelected(s)}
                      className={`flex w-full flex-col rounded-md border px-3 py-2 text-left text-[13px] ${
                        selected?.id === s.id ? "border-primary bg-accent" : "hover:bg-muted"
                      }`}
                    >
                      <span className="font-medium">{s.nome}</span>
                      <span className="text-[11px] text-muted-foreground">{s.numero_processo}</span>
                    </button>
                  </li>
                ))}
                {search.trim() && matches.length === 0 && (
                  <li className="px-1 text-xs text-muted-foreground">
                    Nenhum estudante sem turma neste ano corresponde à pesquisa.
                  </li>
                )}
              </ul>
            </div>
          )}

          {error && (
            <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-xs text-red-600">
              {error}
            </p>
          )}

          <DialogFooter>
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              className="h-10 rounded-md border bg-card px-4 text-[13px] font-medium transition-colors hover:bg-muted"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={pending}
              className="h-10 rounded-md bg-primary px-4 text-[13px] font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-60"
            >
              {pending ? "A adicionar..." : "Adicionar"}
            </button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
