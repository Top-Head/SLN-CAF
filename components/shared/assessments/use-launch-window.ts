"use client";

import { useEffect, useState } from "react";

import { currentAccessToken } from "@/components/shared/resource/resource-manager";
import { day, daysBetween, formatShortDate, plural } from "@/lib/utils/format-date";
import { getLaunchOverview, type LaunchOverview, type LaunchOverviewRow } from "@/services/launch-periods";

type Loaded = { trimester: string; overview: LaunchOverview | null };

const parse = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return day(y, m, d);
};

/**
 * Prazo de lançamento em vigor para uma turma-disciplina (período geral ou
 * prazo individual), da API. Sem ligação usa a última resposta guardada.
 */
export function useLaunchWindow(trimesterId: string | undefined, turmaDisciplinaId: string) {
  const [loaded, setLoaded] = useState<Loaded | null>(null);

  useEffect(() => {
    if (!trimesterId) return;
    let active = true;
    getLaunchOverview(trimesterId, currentAccessToken()).then(
      (overview) => active && setLoaded({ trimester: trimesterId, overview }),
      // Sem dados do prazo não bloqueamos: a API recusa na mesma se estiver fora do prazo.
      () => active && setLoaded({ trimester: trimesterId, overview: null }),
    );
    return () => {
      active = false;
    };
  }, [trimesterId]);

  const overview = loaded && loaded.trimester === trimesterId ? loaded.overview : null;
  const row: LaunchOverviewRow | undefined = overview?.rows.find(
    (r) => r.turma_disciplina_id === turmaDisciplinaId,
  );
  const locked = !!row && row.estado !== "ABERTO" && row.estado !== "SEM_PRAZO";
  return { row, locked, message: row && overview ? describe(row, parse(overview.hoje), overview) : null };
}

function describe(row: LaunchOverviewRow, today: Date, overview: LaunchOverview) {
  const individual = row.fonte === "INDIVIDUAL" ? " (prazo individual)" : "";
  switch (row.estado) {
    case "SEM_PRAZO":
      return null;
    case "BLOQUEADO":
      return overview.trimester.status === "FECHADO"
        ? null
        : "A direcção bloqueou o lançamento de notas neste trimestre.";
    case "AGENDADO":
      return `O lançamento abre a ${formatShortDate(parse(row.data_inicio!))}${individual}.`;
    case "ENCERRADO":
      return row.encerrado
        ? `A direcção encerrou o lançamento desta disciplina${individual}.`
        : `O prazo terminou a ${formatShortDate(parse(row.data_fim!))}${individual}. Peça à direcção para o prolongar.`;
    default: {
      if (!row.data_fim) return null;
      const left = daysBetween(today, parse(row.data_fim));
      const when = left === 0 ? "termina hoje" : left === 1 ? "termina amanhã" : `faltam ${plural(left, "dia", "dias")}`;
      return `Prazo de lançamento até ${formatShortDate(parse(row.data_fim))}${individual} · ${when}.`;
    }
  }
}
