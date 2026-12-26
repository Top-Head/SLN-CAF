"use client";

import { Calendar, ChevronRight, FileDown, Info, Pencil, Printer, Search } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";

import { formatDecimal } from "@/components/shared/assessments/labels";
import { FilterSelect } from "@/components/shared/filter-select";
import { ListPagination } from "@/components/shared/list-pagination";
import { ListTabs } from "@/components/shared/list-tabs";
import { currentAccessToken } from "@/components/shared/resource/resource-manager";
import { StatusBadge } from "@/components/shared/status-badge";
import type { Tone } from "@/components/shared/tone";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useMiniPauta } from "@/hooks/teacher-dashboard/use-mini-pauta";
import { useAllTrimesters } from "@/hooks/assessments/use-trimesters";
import { paginate } from "@/hooks/catalog/use-catalog-state";
import { notify } from "@/lib/notify";
import { cn } from "@/lib/utils";
import {
  downloadMiniPautaPdf,
  type MiniPautaResultFilter,
  type MiniPautaStudent,
} from "@/services/mini-pautas";
import { compareText } from "@/lib/utils/compare-text";

const PAGE_SIZE = 8;
const SEARCH_DELAY_MS = 400;
const TRIMESTERS = [1, 2, 3] as const;
const OPEN_TRIMESTER = "aberto";

const buttonClass =
  "flex h-10 items-center gap-2 rounded-md border bg-card pr-4 pl-3.5 text-[13px] transition-colors hover:bg-muted disabled:opacity-50";
const primaryButtonClass =
  "flex h-10 items-center gap-2 rounded-md bg-primary pr-4 pl-3.5 text-[13px] font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-50";
const headClass = "h-11 bg-table-head text-[11px] font-medium text-muted-foreground";

function toneOf(resultado: string): Tone | null {
  const value = resultado.trim().toLowerCase();
  if (value.startsWith("posit") || value.startsWith("aprov")) return "positive";
  if (value.startsWith("negat") || value.startsWith("reprov")) return "negative";
  if (value.startsWith("pend") || value === "") return "pending";
  return null;
}

function estadoTone(estado: string): Tone {
  const value = estado.toLowerCase();
  if (value.includes("conclu") || value.includes("fechad")) return "positive";
  if (value.includes("inici") || value.includes("aguard")) return "neutral";
  return "pending";
}

function GradeText({ value, strong = false }: { value: string | null; strong?: boolean }) {
  if (value === null || value === "") return <span className="text-muted-foreground">—</span>;
  return (
    <span className={cn(strong && "font-semibold", Number(value) < 10 ? "text-negative" : "text-foreground")}>
      {formatDecimal(value)}
    </span>
  );
}

function saveFile(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export type MiniPautaOption = {
  id: string;
  turma: string;
  disciplina: string;
  classe: number;
  ano_letivo: string;
  professor?: string;
};

type MiniPautaViewProps = {
  options: MiniPautaOption[];
  optionsStatus: "idle" | "loading" | "success" | "error";
  optionsError?: string | null;
  launchHref: (turmaDisciplinaId?: string) => string;
  noOptionsMessage: string;
  toolbar?: ReactNode;
};

export function MiniPautaView({
  options: rawOptions,
  optionsStatus,
  optionsError,
  launchHref: launchHrefOf,
  noOptionsMessage,
  toolbar,
}: MiniPautaViewProps) {
  const searchParams = useSearchParams();
  const [selectedId, setSelectedId] = useState(searchParams.get("turmaDisciplina") ?? "");
  const [trimestre, setTrimestre] = useState<number | "">(() => {
    const value = Number(searchParams.get("trimestre"));
    return TRIMESTERS.includes(value as 1 | 2 | 3) ? value : "";
  });
  const [view, setView] = useState<MiniPautaResultFilter>("todos");
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setSearch(query.trim()), SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [query]);

  const options = [...rawOptions].sort(
    (a, b) =>
      a.classe - b.classe ||
      compareText(a.turma, b.turma, "pt", { numeric: true }) ||
      compareText(a.disciplina, b.disciplina, "pt"),
  );
  const turmaDisciplinaId =
    (options.some((o) => o.id === selectedId) ? selectedId : options[0]?.id) || "";
  const trimesters = useAllTrimesters();
  const anoLetivo = options.find((o) => o.id === turmaDisciplinaId)?.ano_letivo;
  const openTrimester = trimesters.items.find(
    (t) =>
      t.status !== "FECHADO" &&
      (!anoLetivo ||
        `${t.school_year_detail?.ano_inicio}/${t.school_year_detail?.ano_fim}` === anoLetivo),
  )?.numero;
  const waitingTrimester =
    !trimestre && (trimesters.status === "idle" || trimesters.status === "loading");
  const params = turmaDisciplinaId && !waitingTrimester
    ? {
        turma_disciplina_id: turmaDisciplinaId,
        trimestre: trimestre || openTrimester || undefined,
        resultado: view === "todos" ? undefined : view,
        search: search || undefined,
      }
    : null;
  const { miniPauta, status, error, fallback } = useMiniPauta(params);

  const students: MiniPautaStudent[] = miniPauta?.alunos ?? [];
  const totalPages = Math.max(1, Math.ceil(students.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const rows = paginate(students, currentPage, PAGE_SIZE);
  const launchHref = launchHrefOf(turmaDisciplinaId || undefined);

  const loading =
    optionsStatus === "loading" || optionsStatus === "idle" || status === "loading";

  const changeView = (next: MiniPautaResultFilter) => {
    setView(next);
    setPage(1);
  };

  async function downloadPdf() {
    if (!params) return;
    setDownloading(true);
    try {
      const { turma_disciplina_id, trimestre: t, resultado, search: s } = params;
      const blob = await downloadMiniPautaPdf(
        { turma_disciplina_id, trimestre: t, resultado, search: s },
        currentAccessToken(),
      );
      const name = (miniPauta?.titulo || "mini-pauta").replace(/[^\p{L}\p{N}]+/gu, "-");
      saveFile(blob, `${name}.pdf`);
      notify.success("PDF da mini-pauta descarregado.");
    } catch (cause) {
      notify.error(cause, "Não foi possível gerar o PDF da mini-pauta.");
    } finally {
      setDownloading(false);
    }
  }

  const metadata = miniPauta
    ? [
        { label: "Turma", value: miniPauta.turma },
        { label: "Curso", value: miniPauta.curso || "—" },
        { label: "Disciplina", value: miniPauta.disciplina },
        { label: "Período", value: miniPauta.periodo || "—" },
        {
          label: "Média da turma",
          value: <GradeText value={miniPauta.media_turma} />,
        },
      ]
    : [];

  return (
    <div className="flex flex-col gap-6">
      {toolbar && <div className="print:hidden">{toolbar}</div>}

      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
        <div className="flex flex-col gap-1">
          <h2 className="text-base font-medium tracking-[0.32px] text-foreground">
            {miniPauta ? miniPauta.titulo || `${miniPauta.disciplina} · ${miniPauta.turma}` : "Mini-pauta"}
          </h2>
          <p className="text-xs text-muted-foreground">
            {miniPauta
              ? `${miniPauta.periodo || "Trimestre aberto"} · ${miniPauta.total} alunos`
              : loading
                ? "A carregar a mini-pauta…"
                : "Sem mini-pauta disponível para esta seleção"}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:gap-3 print:hidden">
          <span className="flex h-10 items-center gap-2 rounded-md border bg-card px-3.5 text-[13px]">
            <Calendar className="size-4 text-muted-foreground" />
            {miniPauta?.ano_letivo || options[0]?.ano_letivo || "—"}
          </span>

          <FilterSelect
            label="Trimestre"
            value={trimestre ? String(trimestre) : OPEN_TRIMESTER}
            options={[
              { label: "Trimestre aberto", value: OPEN_TRIMESTER },
              ...TRIMESTERS.map((t) => ({ label: `${t}.º trimestre`, value: String(t) })),
            ]}
            onChange={(value) => {
              setTrimestre(value === OPEN_TRIMESTER ? "" : Number(value));
              setPage(1);
            }}
          />

          <FilterSelect
            label="Turma e disciplina"
            value={turmaDisciplinaId}
            placeholder="Sem turmas e disciplinas"
            disabled={options.length === 0}
            options={options.map((item) => ({
              value: item.id,
              label: `${item.classe ? `${item.classe}.ª ` : ""}${item.turma} · ${item.disciplina}${
                item.professor ? ` · ${item.professor}` : ""
              }`,
            }))}
            onChange={(value) => {
              setSelectedId(value);
              setPage(1);
            }}
          />

          <button data-tour="mini-pauta-imprimir" type="button" onClick={() => window.print()} disabled={!miniPauta} className={buttonClass}>
            <Printer className="size-4 text-muted-foreground" />
            Imprimir
          </button>

          <button
            data-tour="mini-pauta-pdf"
            type="button"
            onClick={() => void downloadPdf()}
            disabled={!miniPauta || downloading || fallback}
            title={fallback ? "O PDF depende da mini-pauta da API, que está indisponível" : undefined}
            className={primaryButtonClass}
          >
            <FileDown className="size-4" />
            {downloading ? "A gerar…" : "Exportar PDF"}
          </button>
        </div>
      </div>

      {fallback && (
        <p role="status" className="rounded-lg border bg-pending-soft px-4 py-3 text-[13px] text-pending">
          A mini-pauta da API está indisponível (erro no servidor). A lista abaixo vem das matrículas e das notas
          lançadas; a MT e o resultado aparecem quando a API voltar.
        </p>
      )}
      {(error || optionsError) && (
        <p role="alert" className="rounded-lg border bg-negative-soft px-4 py-3 text-[13px] text-negative">
          {error ?? optionsError}
        </p>
      )}

      {miniPauta ? (
        <dl data-tour="mini-pauta-dados" className="grid grid-cols-2 gap-x-5 gap-y-4 rounded-lg border bg-card px-4 py-[18px] sm:flex sm:flex-wrap sm:items-center sm:gap-x-0 sm:gap-y-3 sm:px-6">
          {metadata.map((item, i) => (
            <div
              key={item.label}
              className={cn("flex min-w-0 flex-col gap-1 sm:flex-1 sm:pl-5 sm:whitespace-nowrap", i > 0 && "sm:border-l", i === 0 && "sm:pl-0")}
            >
              <dt className="text-[11px] text-muted-foreground">{item.label}</dt>
              <dd className="truncate text-sm font-medium">{item.value}</dd>
            </div>
          ))}
          <div className="flex flex-col gap-1 sm:border-l sm:pl-5">
            <dt className="text-[11px] text-muted-foreground">Estado</dt>
            <dd>
              <StatusBadge tone={estadoTone(miniPauta.estado)}>{miniPauta.estado || "—"}</StatusBadge>
            </dd>
          </div>
        </dl>
      ) : (
        <p className="rounded-lg border bg-card px-6 py-[18px] text-[13px] text-muted-foreground">
          {loading
            ? "A carregar…"
            : options.length === 0
              ? noOptionsMessage
              : "Escolha outro trimestre ou turma para ver a mini-pauta."}
        </p>
      )}

      <section className="overflow-hidden rounded-lg border bg-card">
        <ListTabs<MiniPautaResultFilter>
          value={view}
          onChange={changeView}
          tabs={[
            { key: "todos", label: "Todos", count: miniPauta?.total ?? 0, tone: "primary" },
            { key: "positivas", label: "Positivos", count: miniPauta?.positivas ?? 0, tone: "positive" },
            { key: "negativas", label: "Negativos", count: miniPauta?.negativas ?? 0, tone: "negative" },
            { key: "pendentes", label: "Pendentes", count: miniPauta?.pendentes ?? 0, tone: "pending" },
          ]}
        >
          <label className="ml-auto flex h-9 w-full shrink-0 items-center gap-2 rounded-md border bg-card px-3 sm:w-56 print:hidden">
            <Search className="size-4 shrink-0 text-muted-foreground" />
            <input
              type="search"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setPage(1);
              }}
              placeholder="Pesquisar nome ou processo"
              className="w-full bg-transparent text-xs outline-none placeholder:text-muted-foreground"
            />
          </label>
        </ListTabs>

        <div className="overflow-x-auto px-4 pt-4 sm:px-6">
          <Table className="text-[13px]">
            <TableHeader className="[&_tr]:border-0">
              <TableRow className="hover:bg-transparent">
                <TableHead className={cn(headClass, "w-12 rounded-l-md pl-4")}>N.º</TableHead>
                <TableHead className={cn(headClass, "min-w-52 uppercase")}>Estudante</TableHead>
                <TableHead className={cn(headClass, "w-14 text-center")}>SEXO</TableHead>
                {[
                  ["MAC", "aval. contínua"],
                  ["PP", "prova professor"],
                  ["PT", "prova trimestre"],
                ].map(([label, description]) => (
                  <TableHead key={label} className={cn(headClass, "w-20 text-center")}>
                    <span className="flex flex-col items-center gap-px leading-tight">
                      <span className="font-semibold text-foreground">{label}</span>
                      <span className="text-[10px] font-normal">{description}</span>
                    </span>
                  </TableHead>
                ))}
                <TableHead className={cn(headClass, "w-16 text-center")}>MT</TableHead>
                <TableHead className={cn(headClass, "w-28 text-center")}>RESULTADO</TableHead>
                <TableHead className={cn(headClass, "w-12 rounded-r-md pr-4")}>
                  <span className="sr-only">Lançamento</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((student) => {
                const tone = toneOf(student.resultado);
                return (
                  <TableRow
                    key={student.enrollment_id}
                    className={cn("h-12", tone === "pending" && "bg-pending-soft/35")}
                  >
                    <TableCell className="pl-4 text-xs text-muted-foreground tabular-nums">
                      {String(student.numero).padStart(2, "0")}
                    </TableCell>
                    <TableCell>
                      <span className="flex flex-col gap-0.5">
                        <span className="font-medium">{student.aluno}</span>
                        <span className="text-[11px] text-muted-foreground">{student.numero_processo}</span>
                      </span>
                    </TableCell>
                    <TableCell className="text-center text-xs text-muted-foreground">{student.sexo || "—"}</TableCell>
                    <TableCell className="text-center">
                      <GradeText value={student.mac} />
                    </TableCell>
                    <TableCell className="text-center">
                      <GradeText value={student.pp} />
                    </TableCell>
                    <TableCell className="text-center">
                      <GradeText value={student.pt} />
                    </TableCell>
                    <TableCell className="text-center">
                      <GradeText value={student.mt} strong />
                    </TableCell>
                    <TableCell className="text-center">
                      {tone ? (
                        <StatusBadge tone={tone}>{student.resultado || "Pendente"}</StatusBadge>
                      ) : (
                        <span className="text-xs text-muted-foreground">{student.resultado}</span>
                      )}
                    </TableCell>
                    <TableCell className="pr-4 text-right">
                      <Link
                        href={launchHref}
                        className="inline-flex size-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                        aria-label={`Ver lançamento de ${student.aluno}`}
                      >
                        <ChevronRight className="size-4" />
                      </Link>
                    </TableCell>
                  </TableRow>
                );
              })}
              {rows.length === 0 && (
                <TableRow className="hover:bg-transparent">
                  <TableCell colSpan={9} className="h-24 text-center text-muted-foreground">
                    {loading ? "A carregar estudantes…" : "Nenhum estudante encontrado."}
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>

        <div className="mt-4">
          <ListPagination
            page={currentPage}
            pageSize={PAGE_SIZE}
            total={students.length}
            noun="estudantes"
            note="negativas (abaixo de 10) a vermelho · — nota em falta"
            onPageChange={setPage}
          />
        </div>
      </section>

      <section className="flex flex-wrap items-center gap-4 rounded-lg border bg-card px-6 py-4 print:hidden">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-info-soft">
          <Info className="size-[18px] text-info" />
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-[3px]">
          <p className="text-[13px] font-semibold">Mini-pauta só de leitura</p>
          <p className="text-xs text-muted-foreground">
            Para alterar notas, volte ao lançamento enquanto o período estiver aberto.
          </p>
        </div>
        <Link href={launchHref} className={primaryButtonClass}>
          <Pencil className="size-4" />
          Ir para lançamento
        </Link>
      </section>
    </div>
  );
}
