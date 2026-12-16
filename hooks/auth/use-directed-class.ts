"use client";

import { useEffect, useState, useSyncExternalStore } from "react";

import { currentAccessToken } from "@/components/shared/resource/resource-manager";
import { useCurrentProfile } from "@/hooks/auth/use-current-profile";
import { errorMessage } from "@/lib/notify";
import { getPauta, type Pauta } from "@/services/pautas";
import type { DirectedTurma } from "@/services/teachers";

type Choice = { turma?: string; trimestre?: number };
let choice: Choice = {};
const listeners = new Set<() => void>();
const choiceStore = {
  get: () => choice,
  set(next: Choice) {
    choice = { ...choice, ...next };
    listeners.forEach((listener) => listener());
  },
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
};

export function directedTurmaLabel(turma: DirectedTurma) {
  return `${turma.classe}.ª ${turma.nome} · ${turma.ano_letivo}`;
}

export function useClassDirection() {
  const { hydrated, user, teacher, loading, error } = useCurrentProfile();
  const turmas = teacher?.direcao_turmas ?? [];
  const unknown = !teacher && !loading && !error;
  return {
    turmas,
    isDirector: turmas.length > 0,
    loading: !hydrated || (!teacher && loading),
    error: teacher
      ? null
      : (error ??
        (unknown
          ? user
            ? "Não foi possível confirmar as turmas que dirige. Inicie sessão novamente."
            : "Inicie sessão como professor para ver a turma que dirige."
          : null)),
  };
}

type Loaded = { key: string; pauta: Pauta | null; error: string | null };

export function useDirectedClass() {
  const direction = useClassDirection();
  const current = useSyncExternalStore(choiceStore.subscribe, choiceStore.get, choiceStore.get);
  const [reload, setReload] = useState(0);
  const [loaded, setLoaded] = useState<Loaded | null>(null);

  const turma =
    direction.turmas.find((t) => t.id === current.turma) ?? direction.turmas[0] ?? null;
  const requestKey = turma ? `${turma.id}:${current.trimestre ?? ""}:${reload}` : null;

  useEffect(() => {
    if (!turma || !requestKey) return;
    let active = true;
    getPauta({ turma: turma.id, trimestre: current.trimestre }, currentAccessToken()).then(
      (pauta) => active && setLoaded({ key: requestKey, pauta, error: null }),
      (cause) =>
        active &&
        setLoaded({
          key: requestKey,
          pauta: null,
          error: errorMessage(cause, "Não foi possível carregar os dados da turma."),
        }),
    );
    return () => {
      active = false;
    };
  }, [turma, current.trimestre, requestKey]);

  const pending = requestKey !== null && loaded?.key !== requestKey;

  return {
    ...direction,
    turma,
    trimestre: current.trimestre,
    setTurma: (id: string) => choiceStore.set({ turma: id }),
    setTrimestre: (value?: number) => choiceStore.set({ trimestre: value }),
    refresh: () => setReload((n) => n + 1),
    pending,
    pauta: pending ? null : (loaded?.pauta ?? null),
    pautaError: pending ? null : (loaded?.error ?? null),
  };
}
