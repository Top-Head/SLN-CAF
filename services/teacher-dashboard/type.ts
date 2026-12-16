import type { Paginated } from "../data";

export type TeacherDashboardSummary = {
  turmas: number;
  mini_pautas: number;
  concluidas: string;
  por_completar: number;
  trimestre: number;
};

export type TeacherActivity = {
  id: string;
  aluno: string;
  turma: string;
  disciplina: string;
  componente: string;
  valor: string;
  data: string;
};

export type TeacherMiniPautaBoardItem = {
  id: string;
  turma: string;
  disciplina: string;
  classe: number;
  curso: string;
  ano_letivo: string;
  total_alunos: number;
  lancadas: number;
  esperado: number;
  progresso: number;
  estado: string;
};

export type TeacherClass = {
  id: string;
  turma: string;
  disciplina: string;
  classe: number;
  curso: string;
  ano_letivo: string;
  total_alunos: number;
  completos: number;
  progresso: number;
  estado: string;
  is_classe_exame: boolean;
};

export type TeacherPageParams = { page?: number };

export type PaginatedTeacherDashboard = Paginated<TeacherDashboardSummary>;
export type PaginatedTeacherActivity = Paginated<TeacherActivity>;
export type PaginatedTeacherMiniPautaBoard = Paginated<TeacherMiniPautaBoardItem>;
export type PaginatedTeacherClasses = Paginated<TeacherClass>;
