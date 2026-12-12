"use client";

import { useEffect, useState } from "react";

import { currentAccessToken } from "@/components/shared/resource/resource-manager";
import { useAllTrimesters } from "@/hooks/assessments/use-trimesters";
import { cn } from "@/lib/utils";
import { day, daysBetween, formatShortDate, plural } from "@/lib/utils/format-date";
import { getLaunchOverview, type LaunchOverview } from "@/services/launch-periods";

const parse = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return day(y, m, d);
};

/** Estado do período de lançamento do professor (as suas turmas-disciplinas), no fundo da navegação. */
export function LaunchStatusCard() {
  const trimesters = useAllTrimesters();
  const [loaded, setLoaded] = useState<{ id: string; overview: LaunchOverview | null } | null>(null);

  const latestYear = [...trimesters.items].sort(
    (a, b) => (b.school_year_detail?.ano_inicio ?? 0) - (a.school_year_detail?.ano_inicio ?? 0),
  )[0]?.school_year;
  const current = trimesters.items
    .filter((t) => t.school_year === latestYear && (t.status ?? "ABERTO") === "ABERTO")
    .sort((a, b) => a.numero - b.numero)[0];

  useEffect(() => {
    if (!current?.id) return;
    let active = true;
    const id = current.id;
    getLaunchOverview(id, currentAccessToken()).then(
      (overview) => active && setLoaded({ id, overview }),
      () => active && setLoaded({ id, overview: null }),
    );
    return () => {
      active = false;
    };
  }, [current?.id]);

  const overview = loaded && loaded.id === current?.id ? loaded.overview : null;
  // Sem turmas-disciplinas atribuídas não há prazo a mostrar.
  if (!current || !overview || overview.rows.length === 0) return null;

  const rows = overview.rows;
  const openRows = rows.filter((r) => r.estado === "ABERTO" || r.estado === "SEM_PRAZO");
  const open = openRows.length > 0;
  const launched = rows.reduce((n, r) => n + r.notas_lancadas, 0);
  const expected = rows.reduce((n, r) => n + r.notas_esperadas, 0);
  const launchedPercent = expected > 0 ? Math.round((launched / expected) * 100) : 0;
  const today = parse(overview.hoje);
  // Com vários prazos, mostra o que termina primeiro entre os abertos.
  const ends = (open ? openRows : rows)
    .map((r) => r.data_fim)
    .filter((d): d is string => !!d)
    .sort();
  const end = open ? ends[0] : ends[ends.length - 1];
  const daysLeft = end ? daysBetween(today, parse(end)) : null;

  return (
    <div className="flex w-full flex-col gap-2.5 rounded-lg border border-[#333] bg-[#262626] p-3.5">
      <p className="flex items-center gap-2 text-xs font-semibold text-white">
        <span className={cn("size-2 rounded-full", open ? "bg-[#22c55e]" : "bg-[#6b6b6b]")} />
        {open ? "Lançamento aberto" : overview.trimester.lancamento_bloqueado ? "Lançamento bloqueado" : "Lançamento encerrado"}
      </p>
      <p className="text-[10px] text-sidebar-foreground">
        {overview.trimester.numero}.º trimestre
        {end ? ` · ${open ? "fecha" : "fechou"} a ${formatShortDate(parse(end))}` : " · sem data limite"}
        {open && openRows.length < rows.length && ` · ${rows.length - openRows.length} fechada(s)`}
      </p>
      <div
        role="progressbar"
        aria-label="Notas lançadas"
        aria-valuenow={launchedPercent}
        aria-valuemin={0}
        aria-valuemax={100}
        className="h-1 overflow-hidden rounded-xs bg-[#3a3a3a]"
      >
        <div
          className={cn("h-full rounded-xs", open ? "bg-primary" : "bg-[#6b6b6b]")}
          style={{ width: `${launchedPercent}%` }}
        />
      </div>
      <p className="flex justify-between text-[10px] text-sidebar-foreground">
        <span className="font-medium">{launchedPercent}% das notas lançadas</span>
        <span className={cn("font-semibold", open && "text-primary")}>
          {!open ? "Bloqueado" : daysLeft === null ? "Sem prazo" : daysLeft <= 0 ? "Hoje" : plural(daysLeft, "dia", "dias")}
        </span>
      </p>
    </div>
  );
}
