/** Prazo individual de lançamento: substitui o período geral do trimestre no seu âmbito. */
export type LaunchPeriod = {
  id: string;
  trimester: string;
  trimester_numero: number;
  subject: string | null;
  subject_nome: string | null;
  school_class: string | null;
  school_class_numero: number | null;
  teacher: string | null;
  teacher_nome: string | null;
  turma_disciplina: string | null;
  turma_disciplina_label: string | null;
  /** "AAAA-MM-DD" */
  data_inicio: string;
  /** Último dia do prazo, inclusive. */
  data_fim: string;
  /** Encerrado à mão antes do fim. */
  encerrado: boolean;
  notes: string;
  updated_at: string;
};

export type LaunchPeriodPayload = {
  trimester: string;
  subject?: string | null;
  school_class?: string | null;
  teacher?: string | null;
  turma_disciplina?: string | null;
  data_inicio: string;
  data_fim: string;
  encerrado?: boolean;
  notes?: string;
};

export type LaunchState = "ABERTO" | "AGENDADO" | "ENCERRADO" | "BLOQUEADO" | "SEM_PRAZO";

export type LaunchOverviewRow = {
  turma_disciplina_id: string;
  turma_id: string;
  turma_nome: string;
  classe: number;
  school_class_id: string;
  subject_id: string;
  subject_nome: string;
  teacher_id: string | null;
  teacher_nome: string | null;
  data_inicio: string | null;
  data_fim: string | null;
  encerrado: boolean;
  /** De onde vem o prazo em vigor. */
  fonte: "INDIVIDUAL" | "GERAL" | "NENHUM";
  period_id: string | null;
  estado: LaunchState;
  notas_lancadas: number;
  notas_esperadas: number;
};

export type LaunchOverview = {
  trimester: {
    id: string;
    numero: number;
    ano_letivo: string;
    status: "ABERTO" | "FECHADO";
    data_inicio: string | null;
    data_fim: string | null;
    lancamento_bloqueado: boolean;
    estado: LaunchState;
  };
  /** Data de hoje no servidor ("AAAA-MM-DD"). */
  hoje: string;
  resumo: {
    turma_disciplinas: number;
    abertas: number;
    notas_lancadas: number;
    notas_esperadas: number;
    professores: number;
    professores_com_pendentes: number;
    prazos_individuais: number;
  };
  rows: LaunchOverviewRow[];
};
