"use client";

import {
  CircleAlert,
  CircleCheck,
  Download,
  FileSpreadsheet,
  TriangleAlert,
  Upload,
  X,
} from "lucide-react";
import { useState, type DragEvent, type ReactNode } from "react";

import { schoolYearLabel } from "@/app/(admin)/turmas/_components/structure-managers";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { currentAccessToken } from "@/components/shared/resource/resource-manager";
import { useAllCourses } from "@/hooks/academic/use-courses";
import { useAllSchoolYears } from "@/hooks/academic/use-school-years";
import { notify } from "@/lib/notify";
import { cn } from "@/lib/utils";
import { ApiError } from "@/services/data";
import {
  downloadStudentImportTemplate,
  importStudents,
  type StudentImportIssue,
  type StudentImportResult,
} from "@/services/students";
import { compareText } from "@/lib/utils/compare-text";

const MAX_SIZE = 5 * 1024 * 1024;
const AUTO = "auto";

type StudentImportDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Chamado depois de uma importação real (não na pré-visualização). */
  onImported: (result: StudentImportResult) => void;
};

type Options = {
  school_year: string;
  course: string;
  school_class: string;
  turma: string;
  replace_active_enrollment: boolean;
};

const EMPTY_OPTIONS: Options = {
  school_year: AUTO,
  course: AUTO,
  school_class: "",
  turma: "",
  replace_active_enrollment: false,
};

function validateFile(file: File) {
  if (!/\.(xlsx|xlsm)$/i.test(file.name)) return "O ficheiro deve ser um Excel .xlsx.";
  if (file.size > MAX_SIZE) return "O ficheiro não pode ter mais de 5 MB.";
  return null;
}

function formatSize(bytes: number) {
  return bytes < 1024 * 1024
    ? `${Math.max(1, Math.round(bytes / 1024))} KB`
    : `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

function saveBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export function StudentImportDialog({ open, onOpenChange, onImported }: StudentImportDialogProps) {
  const [file, setFile] = useState<File | null>(null);
  const [options, setOptions] = useState<Options>(EMPTY_OPTIONS);
  const [preview, setPreview] = useState<StudentImportResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [fileErrors, setFileErrors] = useState<StudentImportIssue[]>([]);
  const [pending, setPending] = useState<"preview" | "import" | "template" | null>(null);
  const [dragging, setDragging] = useState(false);

  const years = useAllSchoolYears({ enabled: open });
  const courses = useAllCourses({ enabled: open });
  const yearOptions = [...years.items].sort((a, b) => b.ano_inicio - a.ano_inicio);
  const courseOptions = [...courses.items].sort((a, b) => compareText(a.nome, b.nome, "pt"));

  function reset() {
    setFile(null);
    setOptions(EMPTY_OPTIONS);
    setPreview(null);
    setError(null);
    setFileErrors([]);
    setPending(null);
  }

  function close(next: boolean) {
    if (pending === "import") return;
    if (!next) reset();
    onOpenChange(next);
  }

  function chooseFile(next: File | undefined) {
    if (!next) return;
    const problem = validateFile(next);
    setPreview(null);
    setFileErrors([]);
    setError(problem);
    setFile(problem ? null : next);
  }

  function updateOption<K extends keyof Options>(key: K, value: Options[K]) {
    setOptions((current) => ({ ...current, [key]: value }));
    // As opções mudam o resultado: a pré-visualização deixa de valer.
    setPreview(null);
  }

  function handleDrop(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault();
    setDragging(false);
    chooseFile(event.dataTransfer.files?.[0]);
  }

  async function run(dryRun: boolean) {
    if (!file) return;
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      setError("A importação precisa de ligação à internet.");
      return;
    }
    const schoolClass = options.school_class.trim();
    if (schoolClass && !/^\d{1,2}$/.test(schoolClass)) {
      setError("A classe deve ser um número (ex.: 10).");
      return;
    }

    setPending(dryRun ? "preview" : "import");
    setError(null);
    setFileErrors([]);
    try {
      const result = await importStudents(
        {
          file,
          school_year: options.school_year === AUTO ? undefined : options.school_year,
          course: options.course === AUTO ? undefined : options.course,
          school_class: schoolClass ? Number(schoolClass) : undefined,
          turma: options.turma.trim() || undefined,
          dry_run: dryRun,
          replace_active_enrollment: options.replace_active_enrollment,
        },
        currentAccessToken(),
      );
      if (dryRun) {
        setPreview(result);
      } else {
        const { students_created, students_updated, enrollments_created } = result.summary;
        notify.success(
          `Importação concluída: ${students_created} novos, ${students_updated} atualizados, ` +
            `${enrollments_created} matrículas em ${result.metadata.turma}.`,
        );
        onImported(result);
        reset();
        onOpenChange(false);
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Não foi possível importar os estudantes.");
      const details = cause instanceof ApiError ? (cause.details as { errors?: unknown } | null)?.errors : undefined;
      if (Array.isArray(details)) setFileErrors(details as StudentImportIssue[]);
    } finally {
      setPending(null);
    }
  }

  async function handleTemplate() {
    setPending("template");
    try {
      saveBlob(
        await downloadStudentImportTemplate(currentAccessToken()),
        "modelo-importacao-alunos.xlsx",
      );
    } catch (cause) {
      notify.error(cause, "Não foi possível descarregar o modelo.");
    } finally {
      setPending(null);
    }
  }

  const busy = pending !== null;
  const canImport = preview !== null && importableCount(preview) > 0 && !busy;

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader className="gap-3 text-left">
          <div className="flex items-start gap-3">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-accent text-primary">
              <FileSpreadsheet className="size-5" />
            </span>
            <div className="space-y-1">
              <DialogTitle className="text-lg font-bold text-[#1C1C1C]">
                Importar estudantes
              </DialogTitle>
              <DialogDescription className="text-sm text-[#999999]">
                Carregue a lista de uma turma em Excel. Os estudantes são criados (ou
                atualizados pelo n.º de processo) e matriculados na turma.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="space-y-5">
          <div className="flex flex-col gap-2 rounded-xl border border-[#F0F0F4] bg-[#FAFAFB] px-4 py-3 text-[13px] text-[#555] sm:flex-row sm:items-center sm:justify-between">
            <p>
              Colunas reconhecidas: <strong>Nº Processo</strong> e <strong>Nome completo</strong>{" "}
              (obrigatórias), N/O, Sexo e Telemóvel. A classe e a turma vêm do cabeçalho
              (ex.: <em>10ª Classe/A</em>) ou do nome do ficheiro.
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={busy}
              onClick={() => void handleTemplate()}
              className="shrink-0 rounded-lg"
            >
              <Download className="size-4" aria-hidden />
              {pending === "template" ? "A descarregar..." : "Modelo .xlsx"}
            </Button>
          </div>

          {file ? (
            <div className="flex items-center gap-3 rounded-xl border border-primary/30 bg-accent/40 px-4 py-3">
              <FileSpreadsheet className="size-8 shrink-0 text-primary" aria-hidden />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-[#1C1C1C]">{file.name}</p>
                <p className="text-xs text-muted-foreground">{formatSize(file.size)}</p>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setFile(null);
                  setPreview(null);
                  setFileErrors([]);
                  setError(null);
                }}
                className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                aria-label="Remover ficheiro"
              >
                <X className="size-4" />
              </button>
            </div>
          ) : (
            <label
              htmlFor="student-import-file"
              onDragOver={(event) => {
                event.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={handleDrop}
              className={cn(
                "flex cursor-pointer flex-col items-center gap-2 rounded-xl border-2 border-dashed px-4 py-8 text-center transition-colors",
                dragging ? "border-primary bg-accent/50" : "border-[#DEDEE6] hover:bg-muted/50",
              )}
            >
              <Upload className="size-7 text-primary" aria-hidden />
              <span className="text-sm font-medium text-[#1C1C1C]">
                Arraste o ficheiro ou clique para escolher
              </span>
              <span className="text-xs text-muted-foreground">Excel .xlsx, até 5 MB</span>
            </label>
          )}
          <input
            id="student-import-file"
            type="file"
            accept=".xlsx,.xlsm,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            className="sr-only"
            onChange={(event) => {
              chooseFile(event.target.files?.[0]);
              event.target.value = "";
            }}
          />

          <section className="space-y-3">
            <h3 className="text-sm font-semibold text-[#1C1C1C]">
              Destino <span className="font-normal text-muted-foreground">(opcional)</span>
            </h3>
            <p className="-mt-2 text-xs text-muted-foreground">
              Deixe em branco para usar o que o ficheiro indica e o ano letivo atual.
            </p>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Ano letivo" id="import-year">
                <Select
                  value={options.school_year}
                  onValueChange={(value) => updateOption("school_year", value)}
                  disabled={busy}
                >
                  <SelectTrigger id="import-year" className="h-11 w-full rounded-[8px]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={AUTO}>Ano letivo atual</SelectItem>
                    {yearOptions.map((year) => (
                      <SelectItem key={year.id} value={year.id}>
                        {schoolYearLabel(year)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field label="Curso" id="import-course">
                <Select
                  value={options.course}
                  onValueChange={(value) => updateOption("course", value)}
                  disabled={busy}
                >
                  <SelectTrigger id="import-course" className="h-11 w-full rounded-[8px]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={AUTO}>Detetar pela turma</SelectItem>
                    {courseOptions.map((course) => (
                      <SelectItem key={course.id} value={course.id}>
                        {course.nome}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field label="Classe" id="import-class">
                <Input
                  id="import-class"
                  inputMode="numeric"
                  placeholder="Do ficheiro (ex.: 10)"
                  value={options.school_class}
                  disabled={busy}
                  onChange={(event) => updateOption("school_class", event.target.value)}
                  className="h-11 rounded-[8px]"
                />
              </Field>
              <Field label="Turma" id="import-turma">
                <Input
                  id="import-turma"
                  maxLength={20}
                  placeholder="Do ficheiro (ex.: A)"
                  value={options.turma}
                  disabled={busy}
                  onChange={(event) => updateOption("turma", event.target.value)}
                  className="h-11 rounded-[8px]"
                />
              </Field>
            </div>
            <label className="flex items-start gap-2.5 text-[13px] text-[#373737]">
              <input
                type="checkbox"
                className="mt-0.5 size-4 accent-[var(--primary)]"
                checked={options.replace_active_enrollment}
                disabled={busy}
                onChange={(event) =>
                  updateOption("replace_active_enrollment", event.target.checked)
                }
              />
              <span>
                Transferir estudantes que já têm matrícula ativa noutra turma
                <span className="block text-xs text-muted-foreground">
                  Sem esta opção, esses estudantes ficam de fora e aparecem como erro.
                </span>
              </span>
            </label>
          </section>

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-red-100 bg-red-50 px-3 py-2.5 text-sm text-red-600"
            >
              <CircleAlert className="mt-0.5 size-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}
          {fileErrors.length > 0 && <IssueList tone="error" title="Linhas com erro" issues={fileErrors} />}

          {preview && <PreviewSummary result={preview} />}
        </div>

        <DialogFooter className="gap-2 sm:gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={pending === "import"}
            onClick={() => close(false)}
            className="rounded-lg"
          >
            Cancelar
          </Button>
          {!preview ? (
            <Button
              type="button"
              disabled={!file || busy}
              onClick={() => void run(true)}
              className="rounded-lg bg-primary px-5 text-white hover:bg-primary/90"
            >
              {pending === "preview" ? "A analisar..." : "Pré-visualizar"}
            </Button>
          ) : (
            <Button
              type="button"
              disabled={!canImport}
              onClick={() => void run(false)}
              className="rounded-lg bg-primary px-5 text-white hover:bg-primary/90"
            >
              {pending === "import"
                ? "A importar..."
                : `Importar ${importableCount(preview)} estudantes`}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Linhas válidas que a importação vai mesmo gravar (descontando, p. ex., matrícula noutra turma). */
function importableCount(result: StudentImportResult) {
  const s = result.summary;
  return s.students_created + s.students_updated + s.students_unchanged;
}

function PreviewSummary({ result }: { result: StudentImportResult }) {
  const { metadata: m, summary: s } = result;
  const created = (flag: boolean) =>
    flag ? <span className="ml-1 text-[11px] font-medium text-amber-700">(nova)</span> : null;

  return (
    <section className="space-y-3 rounded-xl border border-[#F0F0F4] p-4">
      <div className="flex items-center gap-2 text-sm font-semibold text-[#1C1C1C]">
        <CircleCheck className="size-4 text-primary" aria-hidden />
        Pré-visualização — nada foi guardado ainda
      </div>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-[13px] sm:grid-cols-4">
        <Fact label="Turma">
          {m.turma}
          {created(m.turma_created)}
        </Fact>
        <Fact label="Classe">
          {m.school_class}ª{created(m.school_class_created)}
        </Fact>
        <Fact label="Ano letivo">
          {m.school_year}
          {created(m.school_year_created)}
        </Fact>
        <Fact label="Curso">
          {m.course}
          {created(m.course_created)}
        </Fact>
      </dl>
      <div className="grid grid-cols-3 gap-2 text-center">
        <Stat value={s.students_created} label="novos estudantes" />
        <Stat value={s.students_updated} label="atualizados" />
        <Stat value={s.enrollments_created} label="novas matrículas" />
      </div>
      {result.errors.length > 0 && (
        <IssueList tone="error" title="Linhas que não serão importadas" issues={result.errors} />
      )}
      {result.warnings.length > 0 && (
        <IssueList tone="warning" title="Avisos" issues={result.warnings} />
      )}
    </section>
  );
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="font-medium text-[#1C1C1C]">{children}</dd>
    </div>
  );
}

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <div className="rounded-lg bg-[#FAFAFB] px-2 py-2">
      <p className="text-lg font-semibold text-[#1C1C1C]">{value}</p>
      <p className="text-[11px] text-muted-foreground">{label}</p>
    </div>
  );
}

function IssueList({
  tone,
  title,
  issues,
}: {
  tone: "error" | "warning";
  title: string;
  issues: StudentImportIssue[];
}) {
  const Icon = tone === "error" ? CircleAlert : TriangleAlert;
  return (
    <div
      className={cn(
        "rounded-lg border px-3 py-2.5 text-[13px]",
        tone === "error"
          ? "border-red-100 bg-red-50 text-red-700"
          : "border-amber-100 bg-amber-50 text-amber-800",
      )}
    >
      <p className="mb-1.5 flex items-center gap-1.5 font-medium">
        <Icon className="size-4" aria-hidden />
        {title} ({issues.length})
      </p>
      <ul className="max-h-36 space-y-1 overflow-y-auto">
        {issues.map((issue, index) => (
          <li key={`${issue.row}-${index}`}>
            {issue.row ? <strong>Linha {issue.row}</strong> : null}
            {issue.numero_processo ? ` · Proc. ${issue.numero_processo}` : null}
            {issue.row || issue.numero_processo ? ": " : null}
            {issue.message}
          </li>
        ))}
      </ul>
    </div>
  );
}

function Field({ label, id, children }: { label: string; id: string; children: ReactNode }) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id} className="text-xs font-semibold text-[#373737]">
        {label}
      </Label>
      {children}
    </div>
  );
}
