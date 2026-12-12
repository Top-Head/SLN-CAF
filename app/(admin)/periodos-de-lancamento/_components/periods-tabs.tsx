"use client";

import { TrimestersManager } from "@/components/shared/assessments/trimesters-manager";
import { PageTabs } from "@/components/shared/page-tabs";

import { PeriodsWorkspace } from "./periods-workspace";

/** Prazos de lançamento (geral e individuais) e gestão dos trimestres, tudo da API. */
export function PeriodsTabs() {
  return (
    <PageTabs
      label="Períodos de lançamento"
      tabs={[
        { key: "prazos", label: "Prazos de lançamento", render: () => <PeriodsWorkspace /> },
        { key: "trimestres", label: "Trimestres", render: () => <TrimestersManager /> },
      ]}
    />
  );
}
