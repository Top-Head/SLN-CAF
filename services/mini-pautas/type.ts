import type { Paginated } from "../data";

export type MiniPautaResultFilter = "todos" | "positivas" | "negativas" | "pendentes";

export type MiniPautaStudent = {
  enrollment_id: string;
  numero: number;
  aluno: string;
  numero_processo: string;
  sexo: string;
  mac: string | null;
  pp: string | null;
  pt: string | null;
  mt: string | null;
  resultado: string;
};

export type MiniPauta = {
  turma_disciplina_id: string;
  titulo: string;
  turma: string;
  curso: string;
  disciplina: string;
  periodo: string;
  ano_letivo: string;
  media_turma: string | null;
  estado: string;
  total: number;
  positivas: number;
  negativas: number;
  pendentes: number;
  alunos: MiniPautaStudent[];
};

export type MiniPautaParams = {
  turma_disciplina_id: string;
  trimestre?: number;
  resultado?: MiniPautaResultFilter;
  search?: string;
  page?: number;
};

export type PaginatedMiniPautas = Paginated<MiniPauta>;
