"use client";

import { useSearchParams } from "next/navigation";
import { useState } from "react";

import { ExamsManager } from "@/components/shared/assessments/exams-manager";
import { GradesManager } from "@/components/shared/assessments/grades-manager";
import { PageTabs } from "@/components/shared/page-tabs";

import { MiniPautaView } from "../../mini-pautas/_components/mini-pauta-view";
import { TeacherGradeSheet } from "./teacher-grade-sheet";

/**
 * Folha por turma, notas e exames lançados, e a mini-pauta calculada pela API
 * (MAC, PP, PT, média e resultado). Da mini-pauta, "Ir para lançamento" volta
 * à folha da mesma turma-disciplina.
 */
export function TeacherGradesTabs() {
  const fromUrl = useSearchParams().get("turmaDisciplina") ?? undefined;
  const [tab, setTab] = useState("folha");
  const [turmaDisciplina, setTurmaDisciplina] = useState(fromUrl);

  return (
    <PageTabs
      label="Lançamento de notas"
      tab={tab}
      onTabChange={setTab}
      tabs={[
        {
          key: "folha",
          label: "Lançar por turma",
          render: () => (
            <TeacherGradeSheet
              initialTurmaDisciplina={turmaDisciplina}
              onTurmaDisciplinaChange={setTurmaDisciplina}
              onOpenMiniPauta={(id) => {
                setTurmaDisciplina(id);
                setTab("mini-pauta");
              }}
            />
          ),
        },
        { key: "notas", label: "Notas lançadas", render: () => <GradesManager /> },
        { key: "exames", label: "Exames", render: () => <ExamsManager /> },
        {
          key: "mini-pauta",
          label: "Mini-pauta",
          render: () => (
            <MiniPautaView
              initialTurmaDisciplina={turmaDisciplina}
              onTurmaDisciplinaChange={setTurmaDisciplina}
              onLaunch={(id) => {
                setTurmaDisciplina(id);
                setTab("folha");
              }}
            />
          ),
        },
      ]}
    />
  );
}
