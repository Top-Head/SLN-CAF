import type { Paginated } from "../data";

export type TrimesterStatus = "ABERTO" | "FECHADO";

export type SchoolYearDetail = {
  id: string;
  ano_inicio: number;
  ano_fim: number;
};

export type Trimester = {
  id: string;
  school_year: string;
  school_year_detail: SchoolYearDetail;
  numero: number;
  status?: TrimesterStatus;
  /** Período geral de lançamento ("AAAA-MM-DD"); vazio = sem prazo. */
  data_inicio?: string | null;
  data_fim?: string | null;
  /** Bloqueia os lançamentos de todos os professores. */
  lancamento_bloqueado?: boolean;
};

export type TrimesterListParams = {
  page?: number;
};

export type TrimesterPayload = {
  school_year: string;
  numero: number;
  status?: TrimesterStatus;
  data_inicio?: string | null;
  data_fim?: string | null;
  lancamento_bloqueado?: boolean;
};

export type PaginatedTrimesters = Paginated<Trimester>;
