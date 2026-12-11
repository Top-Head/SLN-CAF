import type { Paginated } from "../data";
import type {
  StatisticsClassPerformance,
  StatisticsSchoolYear,
  StatisticsTrimester,
  StatisticsTurma,
} from "../statistics/type";

export type AdminDashboardQuery = {
  school_year?: string;
  trimester?: string;
};

export type LaunchStatus = "PENDENTE" | "EM_CURSO" | "CONCLUIDO" | "SEM_ALUNOS";

export type LaunchStatusQuery = AdminDashboardQuery & {
  turma?: string;
  teacher?: string;
  status?: LaunchStatus;
  search?: string;
  page?: number;
  page_size?: number;
};

export type AdminDashboardFilters = {
  school_year: StatisticsSchoolYear;
  trimester: StatisticsTrimester | null;
  trimesters: StatisticsTrimester[];
  turma: StatisticsTurma | null;
  teacher: { id: string; nome: string } | null;
};

export type AdminDashboardSummary = {
  teachers: number;
  students: number;
  students_enrolled: number;
  turmas: number;
  subjects: number;
  launch: {
    grades_launched: number;
    grades_expected: number;
    progress: string;
    pending: number;
    in_progress: number;
    completed: number;
    total: number;
  };
};

export type AdminDashboard = {
  filters: AdminDashboardFilters;
  passing_value: string | null;
  summary: AdminDashboardSummary;
  class_performance: StatisticsClassPerformance[];
};

export type LaunchStatusSubject = {
  turma_disciplina: string;
  subject: string;
  subject_nome: string;
  grades_launched: number;
  grades_expected: number;
  completed: boolean;
};

export type LaunchStatusRow = {
  id: string;
  teacher: string;
  teacher_nome: string;
  turma: string;
  turma_nome: string;
  turma_label: string;
  course_nome: string;
  school_class_numero: number;
  students: number;
  subjects: LaunchStatusSubject[];
  subjects_total: number;
  subjects_launched: number;
  grades_launched: number;
  grades_expected: number;
  progress: string;
  status: LaunchStatus;
  last_launch_at: string | null;
};

export type LaunchStatusCounts = {
  all: number;
  pendente: number;
  em_curso: number;
  concluido: number;
  sem_alunos: number;
};

export type LaunchStatusPage = Paginated<LaunchStatusRow> & {
  filters: AdminDashboardFilters;
  status_counts: LaunchStatusCounts;
};
