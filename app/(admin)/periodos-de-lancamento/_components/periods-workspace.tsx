"use client";

import { CalendarClock, CalendarPlus, CalendarRange, RefreshCw } from "lucide-react";
import { useEffect, useState } from "react";

import { distinctOptions } from "@/components/shared/assessments/distinct-options";
import { FilterSelect } from "@/components/shared/filter-select";
import { PageContext } from "@/components/shared/page-context";
import { currentAccessToken } from "@/components/shared/resource/resource-manager";
import {
  ResourceFormDialog,
  type DialogMode,
  type FieldDef,
  type FormValues,
} from "@/components/shared/resource/resource-form-dialog";
import { useAllTrimesters } from "@/hooks/assessments/use-trimesters";
import { errorMessage, notify } from "@/lib/notify";
import { cn } from "@/lib/utils";
import { addDays, daysBetween } from "@/lib/utils/format-date";
import { getAllAuditLogs, type AuditLog } from "@/services/audit-logs";
import {
  createLaunchPeriod,
  deleteLaunchPeriod,
  getLaunchOverview,
  getLaunchPeriods,
  patchLaunchPeriod,
  type LaunchOverview,
  type LaunchOverviewRow,
  type LaunchPeriod,
  type LaunchPeriodPayload,
} from "@/services/launch-periods";
import { patchTrimester } from "@/services/trimesters";
import { trimestersStore } from "@/stores/use-trimesters.store";

import { parseDay, scopeLabel, shortDate, toIsoDay } from "../_lib/period-status";
import { CoverageTable } from "./coverage-table";
import { HistoryAndRules } from "./history-and-rules";
import { PeriodsTable, type PeriodAction } from "./periods-table";
import { SystemStatusCard } from "./system-status-card";

const EXTENSION_DAYS = 3;
const REOPEN_DAYS = 7;

type Data = { overview: LaunchOverview; periods: LaunchPeriod[]; history: AuditLog[] };
type Loaded = { key: string; data: Data | null; error: string | null };
type PeriodDialog = { mode: DialogMode; item: LaunchPeriod | null; preset?: FormValues; n: number };

const EMPTY_PERIOD: FormValues = {
  subject: "",
  school_class: "",
  teacher: "",
  turma_disciplina: "",
  data_inicio: "",
  data_fim: "",
  notes: "",
};

async function loadData(trimester: string): Promise<Data> {
  const token = currentAccessToken();
  const [overview, periods, history] = await Promise.all([
    getLaunchOverview(trimester, token),
    getLaunchPeriods(trimester, token),
    // O histórico é um extra: sem ele a página continua a funcionar.
    Promise.all([
      getAllAuditLogs({ entity: "launch-period" }, token),
      getAllAuditLogs({ entity: "trimester" }, token),
    ])
      .then(([a, b]) =>
        [...a.results, ...b.results].sort((x, y) => y.created_at.localeCompare(x.created_at)),
      )
      .catch(() => [] as AuditLog[]),
  ]);
  return { overview, periods, history };
}

/** Prazos de lançamento: período geral do trimestre e prazos individuais. */
export function PeriodsWorkspace() {
  const trimesters = useAllTrimesters();
  const [chosen, setChosen] = useState<string>();
  const [reload, setReload] = useState(0);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [busy, setBusy] = useState(false);
  const [generalOpen, setGeneralOpen] = useState(false);
  const [periodDialog, setPeriodDialog] = useState<PeriodDialog | null>(null);
  const [dialogCount, setDialogCount] = useState(0);

  const sorted = [...trimesters.items].sort(
    (a, b) =>
      (b.school_year_detail?.ano_inicio ?? 0) - (a.school_year_detail?.ano_inicio ?? 0) || a.numero - b.numero,
  );
  const latestYear = sorted[0]?.school_year;
  const fallback =
    sorted.find((t) => t.school_year === latestYear && (t.status ?? "ABERTO") === "ABERTO") ?? sorted[0];
  const trimesterId = sorted.some((t) => t.id === chosen) ? chosen! : fallback?.id;

  const requestKey = trimesterId ? `${trimesterId}:${reload}` : null;
  useEffect(() => {
    if (!trimesterId || !requestKey) return;
    let active = true;
    loadData(trimesterId).then(
      (data) => active && setLoaded({ key: requestKey, data, error: null }),
      (cause) =>
        active &&
        setLoaded({ key: requestKey, data: null, error: errorMessage(cause, "Não foi possível carregar os prazos.") }),
    );
    return () => {
      active = false;
    };
  }, [trimesterId, requestKey]);

  // Mantém os dados anteriores visíveis enquanto recarrega (sem piscar).
  const data = loaded?.data ?? null;
  const fresh = loaded?.key === requestKey;
  const loading = requestKey !== null && !fresh;
  const overview = data && data.overview.trimester.id === trimesterId ? data.overview : null;
  const today = overview ? parseDay(overview.hoje) : null;

  async function run(action: () => Promise<unknown>, success: string) {
    setBusy(true);
    try {
      await action();
      notify.success(success);
      setReload((n) => n + 1);
    } catch (cause) {
      notify.error(cause, "Não foi possível guardar a alteração.");
      throw cause;
    } finally {
      setBusy(false);
    }
  }

  async function saveGeneral(values: FormValues) {
    if (!trimesterId) return;
    await run(async () => {
      await patchTrimester(
        trimesterId,
        { data_inicio: values.data_inicio || null, data_fim: values.data_fim || null },
        currentAccessToken(),
      );
      await trimestersStore.invalidate();
    }, values.data_inicio || values.data_fim ? "Período geral guardado." : "Datas do período geral retiradas.");
  }

  function toggleBlock() {
    if (!overview || !trimesterId) return;
    const block = !overview.trimester.lancamento_bloqueado;
    if (block && !window.confirm("Bloquear os lançamentos de todos os professores neste trimestre?")) return;
    void run(async () => {
      await patchTrimester(trimesterId, { lancamento_bloqueado: block }, currentAccessToken());
      await trimestersStore.invalidate();
    }, block ? "Lançamentos bloqueados." : "Lançamentos desbloqueados.").catch(() => undefined);
  }

  async function savePeriod(values: FormValues) {
    if (!trimesterId || !periodDialog) return;
    const payload: LaunchPeriodPayload = {
      trimester: trimesterId,
      subject: values.subject || null,
      school_class: values.school_class || null,
      teacher: values.teacher || null,
      turma_disciplina: values.turma_disciplina || null,
      data_inicio: values.data_inicio,
      data_fim: values.data_fim,
      notes: values.notes,
    };
    const token = currentAccessToken();
    const editing = periodDialog.item;
    await run(
      () => (editing ? patchLaunchPeriod(editing.id, payload, token) : createLaunchPeriod(payload, token)),
      editing ? "Prazo atualizado." : "Prazo individual criado.",
    );
  }

  function onPeriodAction(period: LaunchPeriod, action: PeriodAction) {
    if (!today) return;
    const token = currentAccessToken();
    const label = scopeLabel(period);
    if (action === "edit") {
      openPeriodDialog({ mode: "edit", item: period });
      return;
    }
    if (action === "delete") {
      if (!window.confirm(`Eliminar o prazo de ${label}? As turmas-disciplinas voltam ao período geral.`)) return;
      void run(() => deleteLaunchPeriod(period.id, token), "Prazo eliminado.").catch(() => undefined);
      return;
    }
    const end = parseDay(period.data_fim);
    let patch: Partial<LaunchPeriodPayload> = {};
    let message = "";
    if (action === "extend") {
      // Prolonga a partir do fim (ou de hoje, se o prazo já terminou).
      const base = daysBetween(today, end) < 0 ? today : end;
      patch = { data_fim: toIsoDay(addDays(base, EXTENSION_DAYS)), encerrado: false };
      message = `Prazo de ${label} prolongado até ${shortDate(patch.data_fim)}.`;
    } else if (action === "close") {
      patch = { encerrado: true };
      message = `${label}: lançamento encerrado.`;
    } else if (action === "reopen") {
      const newEnd = daysBetween(today, end) < 0 ? addDays(today, REOPEN_DAYS) : end;
      patch = { encerrado: false, data_fim: toIsoDay(newEnd) };
      message = `${label} reaberto até ${shortDate(patch.data_fim)}.`;
    } else if (action === "openNow") {
      patch = { data_inicio: toIsoDay(today) };
      message = `${label} aberto a partir de hoje.`;
    }
    void run(() => patchLaunchPeriod(period.id, patch, token), message).catch(() => undefined);
  }

  function openPeriodDialog(dialog: Omit<PeriodDialog, "n">) {
    setDialogCount((n) => n + 1);
    setPeriodDialog({ ...dialog, n: dialogCount + 1 });
  }

  function newPeriodFor(row?: LaunchOverviewRow) {
    if (!overview || !today) return;
    const start = overview.trimester.data_inicio ?? toIsoDay(today);
    const end = overview.trimester.data_fim ?? toIsoDay(addDays(today, 14));
    openPeriodDialog({
      mode: "create",
      item: null,
      preset: {
        ...EMPTY_PERIOD,
        turma_disciplina: row?.turma_disciplina_id ?? "",
        data_inicio: row?.data_inicio ?? start,
        // Por omissão, mais uns dias do que o prazo atual (o caso típico é prolongar).
        data_fim: row?.data_fim ? toIsoDay(addDays(parseDay(row.data_fim), EXTENSION_DAYS)) : end,
      },
    });
  }

  const rows = overview?.rows ?? [];
  const periodFields: FieldDef[] = [
    {
      name: "subject",
      label: "Disciplina",
      type: "select",
      noneLabel: "Todas as disciplinas",
      options: distinctOptions(rows, (r) => r.subject_id, (r) => r.subject_nome),
    },
    {
      name: "school_class",
      label: "Classe",
      type: "select",
      noneLabel: "Todas as classes",
      options: distinctOptions(rows, (r) => r.school_class_id, (r) => `${r.classe}.ª classe`),
    },
    {
      name: "teacher",
      label: "Professor",
      type: "select",
      noneLabel: "Todos os professores",
      options: distinctOptions(rows, (r) => r.teacher_id, (r) => r.teacher_nome),
    },
    {
      name: "turma_disciplina",
      label: "Turma-disciplina (só uma)",
      type: "select",
      noneLabel: "Todas as turmas",
      options: distinctOptions(rows, (r) => r.turma_disciplina_id, (r) => `${r.classe}.ª ${r.turma_nome} · ${r.subject_nome}`),
    },
    { name: "data_inicio", label: "Início", type: "date", required: true },
    { name: "data_fim", label: "Fim (inclusive)", type: "date", required: true },
    { name: "notes", label: "Motivo / observações", wide: true, maxLength: 300, placeholder: "Opcional" },
  ];

  const trimesterOptions = sorted.map((t) => ({
    value: t.id,
    label: `${t.numero}.º trimestre · ${t.school_year_detail ? `${t.school_year_detail.ano_inicio}/${t.school_year_detail.ano_fim}` : ""}${
      t.status === "FECHADO" ? " (fechado)" : ""
    }`,
  }));

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center gap-3">
        <PageContext
          title="Prazos de lançamento"
          subtitle="Depois do prazo, os professores deixam de poder lançar notas"
        />
        {trimesterOptions.length > 0 && trimesterId && (
          <FilterSelect
            label="Trimestre"
            icon={CalendarRange}
            value={trimesterId}
            options={trimesterOptions}
            onChange={setChosen}
          />
        )}
        <button
          type="button"
          onClick={() => setReload((n) => n + 1)}
          disabled={!trimesterId || loading}
          className="flex h-10 items-center gap-2 rounded-md border bg-card pr-4 pl-3.5 text-[13px] transition-colors hover:bg-muted disabled:opacity-50"
        >
          <RefreshCw className={cn("size-4 text-muted-foreground", loading && "animate-spin")} />
          Atualizar
        </button>
        <button
          type="button"
          onClick={() => newPeriodFor()}
          disabled={!overview || busy || overview.trimester.status === "FECHADO"}
          className="flex h-10 items-center gap-2 rounded-md bg-primary pr-4 pl-3.5 text-[13px] font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-50"
        >
          <CalendarPlus className="size-4" />
          Definir prazo individual
        </button>
      </div>

      {!trimesterId ? (
        <Message>
          {trimesters.status === "loading"
            ? "A carregar os trimestres…"
            : "Ainda não há trimestres. Crie-os na aba Trimestres."}
        </Message>
      ) : !overview || !today ? (
        loading ? (
          <Message>A carregar os prazos…</Message>
        ) : (
          <Message tone="error">{loaded?.error ?? "Não foi possível carregar os prazos."}</Message>
        )
      ) : (
        <>
          <SystemStatusCard
            overview={overview}
            today={today}
            busy={busy}
            onEditDates={() => {
              setDialogCount((n) => n + 1);
              setGeneralOpen(true);
            }}
            onToggleBlock={toggleBlock}
          />

          <section className="flex flex-col gap-3">
            <div className="flex flex-col gap-0.5">
              <h2 className="font-sans text-[15px] font-semibold">Prazos individuais</h2>
              <p className="text-xs text-muted-foreground">
                Substituem o período geral para uma disciplina, classe, professor ou turma-disciplina: para
                prolongar, antecipar ou encerrar só uma parte.
              </p>
            </div>
            <PeriodsTable
              periods={data?.periods ?? []}
              rows={rows}
              blocked={overview.trimester.lancamento_bloqueado || overview.trimester.status === "FECHADO"}
              today={today}
              busy={busy}
              extensionDays={EXTENSION_DAYS}
              onAction={onPeriodAction}
            />
          </section>

          <CoverageTable rows={rows} today={today} busy={busy} onSetPeriod={newPeriodFor} />

          <HistoryAndRules events={data?.history ?? []} loading={loading} />
        </>
      )}

      {overview && (
        <ResourceFormDialog<LaunchOverview["trimester"]>
          key={`general-${dialogCount}`}
          open={generalOpen}
          mode="edit"
          item={overview.trimester}
          icon={CalendarRange}
          titles={{ create: "Período geral", edit: "Período geral de lançamento", view: "Período geral" }}
          descriptions={{
            create: "",
            edit: `Datas em que os professores podem lançar notas do ${overview.trimester.numero}.º trimestre (${overview.trimester.ano_letivo}). Deixe as duas vazias para não haver prazo.`,
            view: "",
          }}
          submitLabel="Guardar período"
          fields={[
            { name: "data_inicio", label: "Abertura", type: "date" },
            { name: "data_fim", label: "Fecho (inclusive)", type: "date" },
          ]}
          emptyValues={{ data_inicio: "", data_fim: "" }}
          toValues={(t) => ({ data_inicio: t.data_inicio ?? "", data_fim: t.data_fim ?? "" })}
          validate={(v) =>
            !!v.data_inicio !== !!v.data_fim
              ? "Indique a abertura e o fecho, ou deixe as duas datas vazias."
              : v.data_inicio && v.data_fim < v.data_inicio
                ? "O fecho não pode ser antes da abertura."
                : null
          }
          onSubmit={saveGeneral}
          onOpenChange={setGeneralOpen}
        />
      )}

      {periodDialog && (
        <ResourceFormDialog<LaunchPeriod>
          key={`period-${periodDialog.n}`}
          open
          mode={periodDialog.mode}
          item={periodDialog.item}
          icon={CalendarClock}
          titles={{ create: "Novo prazo individual", edit: "Editar prazo individual", view: "Prazo individual" }}
          descriptions={{
            create:
              "Escolha a quem se aplica (pode combinar, ex.: Matemática da 10.ª classe) e as datas. Substitui o período geral nesse âmbito.",
            edit: "Altere o âmbito ou as datas. Para voltar ao período geral, elimine o prazo.",
            view: "",
          }}
          submitLabel={periodDialog.mode === "create" ? "Criar prazo" : "Guardar"}
          fields={periodFields}
          emptyValues={periodDialog.preset ?? EMPTY_PERIOD}
          toValues={(p) => ({
            subject: p.subject ?? "",
            school_class: p.school_class ?? "",
            teacher: p.teacher ?? "",
            turma_disciplina: p.turma_disciplina ?? "",
            data_inicio: p.data_inicio,
            data_fim: p.data_fim,
            notes: p.notes ?? "",
          })}
          validate={(v) =>
            !v.subject && !v.school_class && !v.teacher && !v.turma_disciplina
              ? "Escolha a disciplina, a classe, o professor ou a turma-disciplina. Para todos, use o período geral."
              : v.data_fim < v.data_inicio
                ? "O fim não pode ser antes do início."
                : null
          }
          onSubmit={savePeriod}
          onOpenChange={(open) => !open && setPeriodDialog(null)}
        />
      )}
    </div>
  );
}

function Message({ children, tone }: { children: React.ReactNode; tone?: "error" }) {
  return (
    <p
      className={cn(
        "rounded-lg border bg-card px-6 py-12 text-center text-sm",
        tone === "error" ? "text-negative" : "text-muted-foreground",
      )}
    >
      {children}
    </p>
  );
}
